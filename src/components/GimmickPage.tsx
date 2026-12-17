import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  getDocs,
} from 'firebase/firestore';
import {
  db,
  legacyDb,
  adminAuth,
  handleFirestoreError,
  OperationType,
  clearWorkspaceAccessToken,
} from '../firebase';
import { SafeImage } from './SafeImage';
import { getVideoEmbedData } from '../utils/urlHelper';
import {
  uploadImageToDriveFolder,
  SHAHANI_DRIVE_FOLDER_ID,
} from '../utils/googleWorkspace';

export interface GimmickProduct {
  id: string;
  name: string;
  price: string;
  videoUrl: string;
  imageUrl: string;
  whatsappNumber: string;
  description?: string;
  createdAt?: string;
}

interface GimmickPageProps {
  hasAdminPrivilege: boolean;
  isMainAdmin: boolean;
  showToast: (msg: string) => void;
  workspaceToken: string | null;
  workspaceUserEmail: string;
  isConnectingWorkspace: boolean;
  ensureWorkspaceToken: (forceRefresh?: boolean) => Promise<string | null>;
  onWorkspaceTokenInvalidated?: () => void;
  getCachedToken: () => string | null;
  openAddSignal?: number;
  onCountChange?: (count: number) => void;
  serverGimmicks?: GimmickProduct[] | null;
  onSyncGimmicks?: (items: GimmickProduct[]) => Promise<void>;
}

function formatPriceLabel(price: string): string {
  const trimmed = price.trim();
  if (!trimmed) return '৳ ০';
  if (/[৳$€£₹]|টাকা|tk|bdt|usd/i.test(trimmed)) return trimmed;
  return `৳ ${trimmed}`;
}

function buildWhatsAppOrderUrl(product: GimmickProduct): string {
  const digitsOnly = (product.whatsappNumber || '').replace(/[^0-9]/g, '');
  const normalizedPhone = digitsOnly.startsWith('01') ? `88${digitsOnly}` : digitsOnly;
  const priceText = formatPriceLabel(product.price);
  const message = `হ্যালো, আমি "${product.name}" (দাম: ${priceText}) গিমিকটি অর্ডার করতে চাই।`;
  if (!normalizedPhone) {
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

export const GimmickPage: React.FC<GimmickPageProps> = ({
  hasAdminPrivilege,
  isMainAdmin,
  showToast,
  workspaceToken,
  workspaceUserEmail,
  isConnectingWorkspace,
  ensureWorkspaceToken,
  onWorkspaceTokenInvalidated,
  getCachedToken,
  openAddSignal = 0,
  onCountChange,
  serverGimmicks = null,
  onSyncGimmicks,
}) => {
  const [gimmicks, setGimmicks] = useState<GimmickProduct[]>(() => {
    try {
      const saved = localStorage.getItem('raj_tutorial_gimmicks_v1');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });
  const serverLockedRef = useRef(false);

  useEffect(() => {
    if (Array.isArray(serverGimmicks)) {
      serverLockedRef.current = true;
      setGimmicks(serverGimmicks);
      try {
        localStorage.setItem('raj_tutorial_gimmicks_v1', JSON.stringify(serverGimmicks));
      } catch {
        // ignore
      }
    }
  }, [serverGimmicks]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGimmick, setSelectedGimmick] = useState<GimmickProduct | null>(null);

  // Add / Edit Modal State
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingGimmickId, setEditingGimmickId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formVideoUrl, setFormVideoUrl] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formWhatsapp, setFormWhatsapp] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Delete Confirmation Modal State
  const [gimmickToDelete, setGimmickToDelete] = useState<GimmickProduct | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Google Drive Image Upload State
  const [isUploadingDriveImage, setIsUploadingDriveImage] = useState(false);
  const [pendingDriveFile, setPendingDriveFile] = useState<File | null>(null);
  const [driveUploadError, setDriveUploadError] = useState<string | null>(null);
  const driveImageInputRef = useRef<HTMLInputElement | null>(null);

  // Notify parent of product count
  useEffect(() => {
    onCountChange?.(gimmicks.length);
  }, [gimmicks.length, onCountChange]);

  // Listen to Firestore 'drafts' filtered for gimmick products (with 'gimmicks' & legacy fallback)
  useEffect(() => {
    const q = query(collection(db, 'drafts'));
    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        if (serverLockedRef.current) return;
        const list: GimmickProduct[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (!docSnap.id.startsWith('gimmick_') && d.backgroundStyle !== '__gimmick__') {
            return;
          }
          list.push({
            id: docSnap.id,
            name: d.name || d.title || '',
            price: d.price || '',
            videoUrl: d.videoUrl || '',
            imageUrl: d.imageUrl || '',
            whatsappNumber: d.whatsappNumber || '',
            description: d.description ?? d.content ?? '',
            createdAt: d.createdAt || d.updatedAt || '',
          });
        });

        if (list.length === 0) {
          try {
            const gSnap = await getDocs(collection(db, 'gimmicks'));
            gSnap.forEach((docSnap) => {
              const d = docSnap.data();
              list.push({
                id: docSnap.id,
                name: d.name || '',
                price: d.price || '',
                videoUrl: d.videoUrl || '',
                imageUrl: d.imageUrl || '',
                whatsappNumber: d.whatsappNumber || '',
                description: d.description || '',
                createdAt: d.createdAt || '',
              });
            });
          } catch {
            // ignore
          }
        }

        if (list.length === 0 && legacyDb) {
          try {
            const legacySnap = await getDocs(collection(legacyDb, 'drafts'));
            legacySnap.forEach((docSnap) => {
              const d = docSnap.data();
              if (!docSnap.id.startsWith('gimmick_') && d.backgroundStyle !== '__gimmick__') {
                return;
              }
              list.push({
                id: docSnap.id,
                name: d.name || d.title || '',
                price: d.price || '',
                videoUrl: d.videoUrl || '',
                imageUrl: d.imageUrl || '',
                whatsappNumber: d.whatsappNumber || '',
                description: d.description ?? d.content ?? '',
                createdAt: d.createdAt || d.updatedAt || '',
              });
            });
          } catch {
            // ignore
          }
        }

        if (serverLockedRef.current) return;
        list.sort((a, b) => (b.id > a.id ? 1 : -1));
        setGimmicks(list);
        try {
          localStorage.setItem('raj_tutorial_gimmicks_v1', JSON.stringify(list));
        } catch {
          // ignore
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'drafts');
      }
    );
    return () => unsubscribe();
  }, []);

  // Open Add Modal when triggered from header button
  const prevSignalRef = useRef(openAddSignal);
  useEffect(() => {
    if (openAddSignal > 0 && openAddSignal !== prevSignalRef.current) {
      prevSignalRef.current = openAddSignal;
      openAddModal();
    }
  }, [openAddSignal]);

  const filteredGimmicks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return gimmicks;
    return gimmicks.filter((item) => {
      return (
        item.name.toLowerCase().includes(q) ||
        item.price.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q)
      );
    });
  }, [gimmicks, searchQuery]);

  const openAddModal = () => {
    if (!hasAdminPrivilege) {
      showToast('শুধুমাত্র অ্যাডমিন ও কো-এডমিন নতুন পণ্য যোগ করতে পারবেন।');
      return;
    }
    setEditingGimmickId(null);
    setFormName('');
    setFormPrice('');
    setFormVideoUrl('');
    setFormImageUrl('');
    setFormWhatsapp('');
    setFormDescription('');
    setPendingDriveFile(null);
    setDriveUploadError(null);
    setIsFormModalOpen(true);
  };

  const openEditModal = (item: GimmickProduct) => {
    if (!hasAdminPrivilege) {
      showToast('শুধুমাত্র অ্যাডমিন ও কো-এডমিন পণ্য এডিট করতে পারবেন।');
      return;
    }
    setEditingGimmickId(item.id);
    setFormName(item.name);
    setFormPrice(item.price);
    setFormVideoUrl(item.videoUrl || '');
    setFormImageUrl(item.imageUrl || '');
    setFormWhatsapp(item.whatsappNumber || '');
    setFormDescription(item.description || '');
    setPendingDriveFile(null);
    setDriveUploadError(null);
    setIsFormModalOpen(true);
  };

  const performDriveUpload = async (file: File, token: string) => {
    setIsUploadingDriveImage(true);
    setDriveUploadError(null);
    try {
      const { shareUrl } = await uploadImageToDriveFolder(file, token, SHAHANI_DRIVE_FOLDER_ID);
      setFormImageUrl(shareUrl);
      setPendingDriveFile(null);
      showToast('ছবি ড্রাইভে আপলোড হয়েছে এবং ইমেজ লিংক অটোমেটিক যুক্ত হয়েছে!');
    } catch (error) {
      console.error('Drive upload failed:', error);
      const errWithStatus = error as Error & { status?: number };
      if (errWithStatus?.status === 401) {
        clearWorkspaceAccessToken();
        onWorkspaceTokenInvalidated?.();
        setPendingDriveFile(file);
        setDriveUploadError('Google সেশন মেয়াদ শেষ হয়েছে। নিচের "Google দিয়ে আপলোড সম্পন্ন করুন" বাটনে ক্লিক করে পুনরায় অনুমোদন দিন।');
      } else if (errWithStatus?.status === 403) {
        setPendingDriveFile(file);
        setDriveUploadError('Google Drive অনুমতি পাওয়া যায়নি (403)। অনুগ্রহ করে Google সাইন-ইনে Drive অনুমতি টিক দিয়ে আবার চেষ্টা করুন।');
      } else {
        setPendingDriveFile(file);
        setDriveUploadError('ড্রাইভে ছবি আপলোড ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
      showToast('ড্রাইভে ছবি আপলোড করতে সমস্যা হয়েছে।');
    } finally {
      setIsUploadingDriveImage(false);
    }
  };

  const handleConnectAndUploadDrive = async () => {
    setDriveUploadError(null);
    const shouldForceRefresh = !workspaceToken && !getCachedToken() ? true : false;
    const token = await ensureWorkspaceToken(shouldForceRefresh);
    if (!token) {
      setDriveUploadError('Google অ্যাকাউন্ট সংযুক্ত হয়নি। পপআপ ব্লক থাকলে Allow করুন অথবা আবার চেষ্টা করুন।');
      return;
    }
    if (pendingDriveFile) {
      await performDriveUpload(pendingDriveFile, token);
    }
  };

  const handleDriveImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDriveUploadError(null);

    const existingToken = workspaceToken || getCachedToken();
    if (existingToken) {
      await performDriveUpload(file, existingToken);
      return;
    }

    // Do NOT invoke signInWithPopup inside <input type="file"> onChange — browsers block popups after OS file dialog closes.
    setPendingDriveFile(file);
    setDriveUploadError(`"${file.name}" নির্বাচিত হয়েছে — আপলোড সম্পন্ন করতে পাশের "Google দিয়ে আপলোড সম্পন্ন করুন" বাটনে ক্লিক করুন।`);
    showToast('ছবি নির্বাচিত হয়েছে! আপলোড করতে Google বাটনে ক্লিক করুন।');
  };

  const handleSaveGimmick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAdminPrivilege) {
      showToast('শুধুমাত্র অ্যাডমিন ও কো-এডমিন পণ্য সংরক্ষণ করতে পারবেন।');
      return;
    }
    const name = formName.trim();
    const price = formPrice.trim();
    const whatsappNumber = formWhatsapp.trim();
    if (!name || !price || !whatsappNumber) {
      showToast('অনুগ্রহ করে গিমিকের নাম, দাম এবং কন্টাক্ট নম্বর দিন।');
      return;
    }

    setIsSaving(true);
    const docId =
      editingGimmickId ||
      'gimmick_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);

    const createdAt = editingGimmickId
      ? gimmicks.find((g) => g.id === editingGimmickId)?.createdAt || new Date().toLocaleDateString('bn-BD')
      : new Date().toLocaleDateString('bn-BD');

    const payload: Omit<GimmickProduct, 'id'> = {
      name,
      price,
      videoUrl: formVideoUrl.trim(),
      imageUrl: formImageUrl.trim(),
      whatsappNumber,
      description: formDescription.trim(),
      createdAt,
    };

    try {
      const savedItem: GimmickProduct = { id: docId, ...payload };
      const exists = gimmicks.some((g) => g.id === docId);
      const next = exists
        ? gimmicks.map((g) => (g.id === docId ? savedItem : g))
        : [savedItem, ...gimmicks];

      if (onSyncGimmicks) {
        await onSyncGimmicks(next);
      }

      if (adminAuth.currentUser) {
        await setDoc(
          doc(db, 'drafts', docId),
          {
            title: name.slice(0, 200),
            content: formDescription.trim().slice(0, 4000),
            backgroundStyle: '__gimmick__',
            updatedAt: createdAt.slice(0, 100),
            ...payload,
          },
          { merge: true }
        ).catch(() => {});
        await setDoc(
          doc(db, 'gimmicks', docId),
          {
            name: name.slice(0, 200),
            price: price.slice(0, 100),
            whatsappNumber: whatsappNumber.slice(0, 100),
            videoUrl: payload.videoUrl.slice(0, 2000),
            imageUrl: payload.imageUrl.slice(0, 2000),
            description: (payload.description || '').slice(0, 4000),
            createdAt: createdAt.slice(0, 100),
          },
          { merge: true }
        ).catch(() => {});
      }

      setGimmicks(next);
      try {
        localStorage.setItem('raj_tutorial_gimmicks_v1', JSON.stringify(next));
      } catch {
        // ignore
      }

      if (selectedGimmick?.id === docId) {
        setSelectedGimmick(savedItem);
      }

      setIsFormModalOpen(false);
      showToast(editingGimmickId ? 'গিমিক তথ্য আপডেট হয়েছে!' : `"${name}" বিক্রয়ের জন্য যুক্ত হয়েছে!`);
    } catch {
      showToast('পণ্য সংরক্ষণ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDeleteGimmick = async () => {
    if (!gimmickToDelete || !hasAdminPrivilege) return;
    setIsDeleting(true);
    const target = gimmickToDelete;
    try {
      const next = gimmicks.filter((g) => g.id !== target.id);
      if (onSyncGimmicks) {
        await onSyncGimmicks(next);
      }
      if (adminAuth.currentUser) {
        await deleteDoc(doc(db, 'drafts', target.id)).catch(() => {});
        await deleteDoc(doc(db, 'gimmicks', target.id)).catch(() => {});
      }
      setGimmicks(next);
      try {
        localStorage.setItem('raj_tutorial_gimmicks_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      if (selectedGimmick?.id === target.id) {
        setSelectedGimmick(null);
      }
      setGimmickToDelete(null);
      showToast('গিমিক পণ্যটি সফলভাবে মুছে ফেলা হয়েছে।');
    } catch {
      showToast('গিমিক মুছে ফেলতে সমস্যা হয়েছে।');
    } finally {
      setIsDeleting(false);
    }
  };

  const activeDetailEmbed =
    selectedGimmick && selectedGimmick.videoUrl
      ? getVideoEmbedData(selectedGimmick.videoUrl, false)
      : null;

  return (
    <div className="space-y-4">
      {selectedGimmick ? (
        <div className="space-y-4 py-1 animate-fadeIn">
          {/* Top Back Navigation Bar */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <button
              type="button"
              onClick={() => setSelectedGimmick(null)}
              className="flex items-center gap-1.5 bg-[#1e1e36] hover:bg-[#00d2ff] text-[#00d2ff] hover:text-[#12121e] border border-[#00d2ff]/40 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              <i className="fa-solid fa-arrow-left text-xs"></i>
              <span>সব গিমিকে ফিরুন</span>
            </button>

            {hasAdminPrivilege && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEditModal(selectedGimmick)}
                  className="bg-cyan-500/20 hover:bg-cyan-500 text-cyan-300 hover:text-black border border-cyan-500/30 px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
                >
                  <i className="fa-solid fa-pen text-[11px]"></i>
                  <span>এডিট</span>
                </button>
                {isMainAdmin && (
                  <button
                    type="button"
                    onClick={() => setGimmickToDelete(selectedGimmick)}
                    className="bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white border border-red-500/30 px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
                  >
                    <i className="fa-solid fa-trash text-[11px]"></i>
                    <span>ডিলিট</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Product Overview Card */}
          <div className="bg-[#18182b] border border-[#00d2ff]/30 rounded-2xl p-4 shadow-2xl space-y-4">
            <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
              {/* Product Image */}
              <div className="w-40 sm:w-48 aspect-square rounded-xl overflow-hidden border border-amber-500/40 shadow-xl bg-[#10101c] flex-shrink-0">
                <SafeImage
                  src={selectedGimmick.imageUrl}
                  alt={selectedGimmick.name}
                  className="w-full h-full object-cover"
                  fallbackIcon="fa-wand-magic-sparkles"
                />
              </div>

              {/* Name, Price, Contact Info */}
              <div className="flex-1 text-center sm:text-left space-y-2.5 min-w-0">
                <div className="inline-flex items-center gap-1.5 bg-amber-500/15 text-amber-300 border border-amber-500/35 px-2.5 py-0.5 rounded-full text-[10px] font-bold">
                  <i className="fa-solid fa-wand-magic-sparkles"></i>
                  <span>Magic Gimmick</span>
                </div>

                <h2 className="text-lg sm:text-xl font-extrabold text-white leading-snug">
                  {selectedGimmick.name}
                </h2>

                <div className="inline-flex items-center gap-1.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 px-3 py-1 rounded-xl text-sm font-extrabold">
                  <span>দাম:</span>
                  <span>{formatPriceLabel(selectedGimmick.price)}</span>
                </div>

                {selectedGimmick.whatsappNumber && (
                  <div className="text-xs text-zinc-300 flex items-center justify-center sm:justify-start gap-1.5 pt-1">
                    <i className="fa-brands fa-whatsapp text-[#25d366] text-sm"></i>
                    <span>হোয়াটসআপ নম্বর: {selectedGimmick.whatsappNumber}</span>
                  </div>
                )}

                {/* Product Description */}
                <div className="bg-[#111120] border border-white/10 rounded-xl p-3 text-left mt-2">
                  <div className="text-[11px] font-bold text-[#00d2ff] mb-1 flex items-center gap-1.5">
                    <i className="fa-solid fa-circle-info"></i>
                    <span>পণ্যের বিষয়ে বিস্তারিত:</span>
                  </div>
                  <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap">
                    {selectedGimmick.description?.trim()
                      ? selectedGimmick.description
                      : `"${selectedGimmick.name}" একটি আকর্ষণীয় ম্যাজিক গিমিক। বিস্তারিত জানতে বা অর্ডার করতে নিচের Order Now বাটনে ক্লিক করে সরাসরি হোয়াটসআপে যোগাযোগ করুন।`}
                  </p>
                </div>
              </div>
            </div>

            {/* Product Demo Video Player (YouTube / Facebook / Google Drive) */}
            {activeDetailEmbed && activeDetailEmbed.embedUrl && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                    <i className={`${activeDetailEmbed.icon} text-sm`} style={{ color: activeDetailEmbed.color }}></i>
                    <span>ডেমো ভিডিও ({activeDetailEmbed.platformName})</span>
                  </div>
                  {activeDetailEmbed.directUrl && (
                    <a
                      href={activeDetailEmbed.directUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-[#00d2ff] hover:underline flex items-center gap-1"
                    >
                      <i className="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
                      <span>সরাসরি ভিডিও খুলুন</span>
                    </a>
                  )}
                </div>

                <div className="w-full aspect-video rounded-xl overflow-hidden bg-black border border-white/15 shadow-lg">
                  {activeDetailEmbed.platform === 'direct' ? (
                    <video
                      src={activeDetailEmbed.embedUrl}
                      controls
                      playsInline
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : (
                    <iframe
                      src={activeDetailEmbed.embedUrl}
                      title={selectedGimmick.name}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                      allowFullScreen
                    />
                  )}
                </div>
              </div>
            )}

            {/* Order Now WhatsApp Button */}
            <div className="pt-2 border-t border-white/10">
              <a
                href={buildWhatsAppOrderUrl(selectedGimmick)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-[#25d366] hover:bg-[#1ebe5d] text-[#071f10] font-extrabold py-3 px-5 rounded-2xl shadow-lg shadow-[#25d366]/25 flex items-center justify-center gap-2.5 text-sm transition-all hover:scale-[1.01] cursor-pointer"
              >
                <i className="fa-brands fa-whatsapp text-xl"></i>
                <span>Order Now</span>
              </a>
              <p className="text-[10px] text-zinc-400 text-center mt-1.5">
                বাটনে ক্লিক করলে পণ্যের নামসহ সরাসরি বিক্রেতার হোয়াটসআপে মেসেজ চলে যাবে।
              </p>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Top Search Box Only */}
          <div className="search-box w-full">
            <i className="fa-solid fa-magnifying-glass text-[#00d2ff]"></i>
            <input
              type="text"
              className="search-input w-full"
              placeholder="গিমিকের নাম বা দাম লিখে খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 text-zinc-400 hover:text-white text-xs cursor-pointer"
                title="সার্চ মুছুন"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            )}
          </div>

          {/* Product Grid (Books-style Cover Cards, Zero Scrollbar) */}
          <div className="overflow-visible">
            <div className="category-heading flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <i className="fa-solid fa-wand-magic-sparkles text-[#00d2ff]"></i>
                <span>ম্যাজিক গিমিক সমূহ (Gimmick Store)</span>
              </span>
              <span className="text-[10px] text-zinc-400">{filteredGimmicks.length} টি পণ্য</span>
            </div>

            {filteredGimmicks.length === 0 ? (
              <div className="bg-[#18182b] border border-white/10 rounded-2xl p-6 text-center space-y-2 my-2">
                <i className="fa-solid fa-hat-wizard text-3xl text-[#00d2ff]/60"></i>
                <p className="text-xs text-zinc-300 font-semibold">
                  {searchQuery
                    ? `"${searchQuery}" নামে কোনো গিমিক পাওয়া যায়নি।`
                    : hasAdminPrivilege
                    ? 'এখনো কোনো গিমিক পণ্য যোগ করা হয়নি। উপরের + বাটন থেকে নতুন পণ্য যোগ করুন।'
                    : 'বর্তমানে কোনো গিমিক পণ্য পাওয়া যায়নি।'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-3 my-2 overflow-visible">
                {filteredGimmicks.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedGimmick(item)}
                    className="bg-[#18182b] hover:bg-[#202038] border border-white/10 hover:border-[#00d2ff]/60 rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 flex flex-col items-center text-center cursor-pointer transition-all hover:-translate-y-0.5 relative group shadow-lg"
                  >
                    {/* Product Image (1:1 Square) */}
                    <div className="w-full aspect-square rounded-lg sm:rounded-xl overflow-hidden flex-shrink-0 shadow-lg border border-amber-500/40 bg-[#161626] relative mb-1.5 sm:mb-2">
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        fallbackIcon="fa-wand-magic-sparkles"
                      />

                      {item.videoUrl && (
                        <span
                          className="absolute top-1.5 left-1.5 bg-black/75 backdrop-blur-sm text-[#00d2ff] border border-[#00d2ff]/40 rounded-md px-1.5 py-0.5 text-[9px] font-bold flex items-center gap-1"
                          title="ভিডিও যুক্ত আছে"
                        >
                          <i className="fa-solid fa-play text-[8px]"></i>
                          <span className="hidden sm:inline">ভিডিও</span>
                        </span>
                      )}

                      {hasAdminPrivilege && (
                        <div
                          className="absolute top-1.5 right-1.5 flex items-center gap-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="w-6 h-6 rounded-md bg-black/80 hover:bg-cyan-500 text-cyan-300 hover:text-black flex items-center justify-center text-[10px] border border-white/15 cursor-pointer"
                            title="এডিট"
                          >
                            <i className="fa-solid fa-pen"></i>
                          </button>
                          {isMainAdmin && (
                            <button
                              type="button"
                              onClick={() => setGimmickToDelete(item)}
                              className="w-6 h-6 rounded-md bg-black/80 hover:bg-red-500 text-red-300 hover:text-white flex items-center justify-center text-[10px] border border-white/15 cursor-pointer"
                              title="ডিলিট"
                            >
                              <i className="fa-solid fa-trash"></i>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Product Name & Price */}
                    <div className="w-full min-w-0 space-y-0.5">
                      <div className="font-bold text-[10.5px] sm:text-xs text-white leading-tight line-clamp-2">
                        {item.name}
                      </div>
                      <div className="text-[11px] sm:text-xs font-extrabold text-amber-300 truncate">
                        {formatPriceLabel(item.price)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* ==================== ADD / EDIT GIMMICK MODAL ==================== */}
      {hasAdminPrivilege && isFormModalOpen && (
        <div className="modal-overlay" onClick={() => !isSaving && setIsFormModalOpen(false)}>
          <div className="modal-card max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="text-[#00d2ff] flex items-center gap-2">
                <i className="fa-solid fa-wand-magic-sparkles text-base"></i>
                <span>{editingGimmickId ? 'গিমিক এডিট করুন' : 'নতুন গিমিক পণ্য যোগ করুন'}</span>
              </h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => !isSaving && setIsFormModalOpen(false)}
              >
                &times;
              </button>
            </div>

            {/* Native File Input inside modal for Drive Upload */}
            <input
              id="gimmick-drive-image-input"
              ref={driveImageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleDriveImageFileChange}
            />

            {/* Google Drive Auto-Upload & Share Link Banner */}
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 my-1 text-[11px] text-amber-200 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="flex items-center gap-1.5">
                  <i className="fa-brands fa-google-drive text-amber-400 text-sm"></i>
                  <span>স্টোরেজ মুক্ত রাখতে ফাইল/ছবি <strong>shahanirajib9</strong> ড্রাইভে আপলোড করুন:</span>
                </span>
                <a
                  href={`https://drive.google.com/drive/folders/${SHAHANI_DRIVE_FOLDER_ID}?usp=sharing`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-300 hover:text-amber-200 underline font-semibold text-[10px] shrink-0"
                >
                  ড্রাইভ খুলুন
                </a>
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <label
                    htmlFor={isUploadingDriveImage ? undefined : 'gimmick-drive-image-input'}
                    className={`bg-amber-500 hover:bg-amber-400 text-black px-3 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1.5 transition-all shadow ${
                      isUploadingDriveImage ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                    }`}
                  >
                    {isUploadingDriveImage ? (
                      <>
                        <i className="fa-solid fa-spinner fa-spin"></i>
                        <span>আপলোড হচ্ছে...</span>
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-cloud-arrow-up"></i>
                        <span>ইমেজ আপলোড করুন (অটো লিংক)</span>
                      </>
                    )}
                  </label>

                  {(!workspaceToken && !getCachedToken()) || pendingDriveFile ? (
                    <button
                      type="button"
                      disabled={isConnectingWorkspace || isUploadingDriveImage}
                      onClick={handleConnectAndUploadDrive}
                      className="bg-white hover:bg-zinc-100 disabled:opacity-60 text-[#1f1f1f] px-2.5 py-1.5 rounded-lg font-semibold text-[11px] inline-flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 48 48">
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      </svg>
                      <span>
                        {isConnectingWorkspace
                          ? 'সংযুক্ত হচ্ছে...'
                          : pendingDriveFile
                            ? 'Google দিয়ে আপলোড সম্পন্ন করুন'
                            : 'Sign in with Google'}
                      </span>
                    </button>
                  ) : null}
                </div>

                {workspaceUserEmail && (workspaceToken || getCachedToken()) && (
                  <span className="text-[10px] text-emerald-300 flex items-center gap-1 truncate max-w-[180px]">
                    <i className="fa-solid fa-circle-check"></i>
                    <span className="truncate">{workspaceUserEmail}</span>
                  </span>
                )}
              </div>

              {driveUploadError && (
                <div className="text-[10px] text-amber-300 bg-black/30 border border-amber-500/40 rounded-lg px-2 py-1">
                  {driveUploadError}
                </div>
              )}
            </div>

            <form onSubmit={handleSaveGimmick} className="modal-body space-y-3 text-xs">
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">গিমিকের নাম: *</label>
                <input
                  type="text"
                  required
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="যেমন: Invisible Deck / Thumb Tip..."
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-zinc-300 font-semibold mb-1">দাম: *</label>
                <input
                  type="text"
                  required
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="যেমন: ৫০০ টাকা বা ৳ 500"
                  value={formPrice}
                  onChange={(e) => setFormPrice(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-zinc-300 font-semibold mb-1">
                  ভিডিও লিংক: <span className="text-zinc-400 font-normal">(YouTube / Facebook / Google Drive)</span>
                </label>
                <input
                  type="text"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="https://youtu.be/... বা Facebook / Google Drive ভিডিও লিংক"
                  value={formVideoUrl}
                  onChange={(e) => setFormVideoUrl(e.target.value)}
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-zinc-300 font-semibold">ইমেজ লিংক:</label>
                  <label
                    htmlFor={isUploadingDriveImage ? undefined : 'gimmick-drive-image-input'}
                    className="text-[10px] text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
                  >
                    <i className="fa-solid fa-upload"></i>
                    <span>ড্রাইভে ছবি আপলোড</span>
                  </label>
                </div>
                <input
                  type="text"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="ড্রাইভে ইমেজ আপলোড করলে অটোমেটিক লিংক আসবে বা পেস্ট করুন..."
                  value={formImageUrl}
                  onChange={(e) => setFormImageUrl(e.target.value)}
                />
                {formImageUrl.trim() && (
                  <div className="mt-1.5 flex items-center gap-2 bg-[#161628] p-1.5 rounded-lg border border-white/10">
                    <SafeImage
                      src={formImageUrl}
                      alt="Preview"
                      className="w-12 h-12 aspect-square rounded-lg object-cover shrink-0"
                      fallbackIcon="fa-wand-magic-sparkles"
                    />
                    <span className="text-[10px] text-emerald-300 truncate">ছবির লিংক যুক্ত হয়েছে</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-zinc-300 font-semibold mb-1">
                  কন্টাক্ট নম্বর: * <span className="text-[10px] text-[#25d366] font-normal">(হোয়াটসআপ নম্বর)</span>
                </label>
                <input
                  type="tel"
                  required
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="+8801..."
                  value={formWhatsapp}
                  onChange={(e) => setFormWhatsapp(e.target.value)}
                />
                <p className="text-[10px] text-zinc-400 mt-1">
                  Order Now বাটনে ক্লিক করলে এই হোয়াটসআপ নম্বরে অর্ডার মেসেজ যাবে।
                </p>
              </div>

              <div>
                <label className="block text-zinc-300 font-semibold mb-1">পণ্যের বিস্তারিত (ঐচ্ছিক):</label>
                <textarea
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none resize-none h-20"
                  placeholder="গিমিকের ব্যবহার, কোয়ালিটি বা ডেলিভারি সম্পর্কে বিস্তারিত লিখুন..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                />
              </div>

              <div className="modal-footer pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  className="btn-small bg-zinc-700 text-white"
                  onClick={() => setIsFormModalOpen(false)}
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="btn-submit bg-gradient-to-r from-[#00d2ff] to-cyan-500 text-black font-bold flex items-center gap-1.5 px-4 py-2 rounded-xl shadow-lg hover:brightness-110 transition-all cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin text-xs"></i>
                      <span>সংরক্ষণ হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-check text-xs"></i>
                      <span>{editingGimmickId ? 'আপডেট করুন' : 'সংরক্ষণ করুন'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== DELETE GIMMICK CONFIRMATION MODAL ==================== */}
      {hasAdminPrivilege && gimmickToDelete && (
        <div className="modal-overlay" onClick={() => !isDeleting && setGimmickToDelete(null)}>
          <div className="modal-card max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="text-red-400 flex items-center gap-2">
                <i className="fa-solid fa-trash-can"></i> গিমিক মুছে ফেলুন
              </h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => !isDeleting && setGimmickToDelete(null)}
              >
                &times;
              </button>
            </div>
            <div className="modal-body text-xs text-zinc-200 space-y-2 py-2">
              <p className="leading-relaxed">
                আপনি কি নিশ্চিতভাবে <strong className="text-[#00d2ff]">"{gimmickToDelete.name}"</strong> গিমিক পণ্যটি মুছে ফেলতে চান?
              </p>
              <p className="text-[11px] text-zinc-400">
                মুছে ফেললে এটি তালিকা ও ডাটাবেস থেকে স্থায়ীভাবে সরে যাবে।
              </p>
            </div>
            <div className="modal-footer flex items-center justify-end gap-2">
              <button
                type="button"
                className="btn-cancel"
                disabled={isDeleting}
                onClick={() => setGimmickToDelete(null)}
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeleteGimmick}
                className="bg-red-500 hover:bg-red-600 disabled:opacity-60 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i>
                    <span>মুছে ফেলা হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-trash"></i>
                    <span>হ্যাঁ, মুছে ফেলুন</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
