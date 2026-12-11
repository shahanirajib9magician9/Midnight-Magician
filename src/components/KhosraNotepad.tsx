import React, { useState, useEffect, useRef } from 'react';
import {
  collection,
  onSnapshot,
  setDoc,
  deleteDoc,
  doc,
  query,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatImageUrl } from '../utils/urlHelper';

const KhosraBillView = React.lazy(() =>
  import('./KhosraBillReceipt').then((m) => ({ default: m.KhosraBillView }))
);
const KhosraMoneyReceiptView = React.lazy(() =>
  import('./KhosraBillReceipt').then((m) => ({ default: m.KhosraMoneyReceiptView }))
);

export interface KhosraImageItem {
  id: string;
  url: string;
  sizePercent: number; // 10% to 100%
  alignment: 'in-front' | 'behind'; // 'in-front' (লেখার সামনে), 'behind' (লেখার পেছনে)
  posX?: number; // percentage from left (e.g. 20)
  posY?: number; // pixels from top (e.g. 150)
  pageIndex?: number; // which page this image belongs to (defaults to 0)
}

export interface KhosraDraft {
  id: string;
  title: string;
  contentHtml: string;
  pages?: string[]; // Array of pages for multi-page documents (28 lines/page)
  images: KhosraImageItem[];
  dateStr: string;
  updatedAt: string;
  lineSpacing?: number;
  backgroundColor?: string;
}

const LINES_PER_PAGE = 28;

// Function to estimate line count of an HTML string or text block
const countLinesInHtml = (html: string): number => {
  if (!html || !html.trim()) return 0;
  const temp = document.createElement('div');
  temp.innerHTML = html;

  const children = Array.from(temp.childNodes);
  if (children.length === 0) {
    const text = temp.innerText || '';
    const raw = text.split('\n');
    let sum = 0;
    raw.forEach((r) => {
      sum += Math.max(1, Math.ceil((r.length || 1) / 60));
    });
    return Math.max(1, sum);
  }

  let totalLines = 0;
  children.forEach((node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const text = el.innerText || '';
      const brCount = el.querySelectorAll('br').length;
      const wrapped = Math.max(1, Math.ceil((text.length || 1) / 60));
      totalLines += Math.max(wrapped, brCount + 1);
    } else if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent || '';
      if (text.trim()) {
        totalLines += Math.max(1, Math.ceil(text.length / 60));
      }
    }
  });

  return Math.max(1, totalLines);
};

// Function to paginate HTML content when it exceeds 28 lines
const splitHtmlIntoPages = (fullHtml: string, maxLines: number = LINES_PER_PAGE): string[] => {
  if (!fullHtml || !fullHtml.trim()) return ['<p>এখানে আপনার খসড়া লিখুন...</p>'];

  const temp = document.createElement('div');
  temp.innerHTML = fullHtml;
  const children = Array.from(temp.childNodes);

  if (children.length === 0) return [fullHtml];

  const resultPages: string[] = [];
  let currentAccumulator: Node[] = [];
  let currentLines = 0;

  children.forEach((node) => {
    let nodeLines = 1;
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const text = el.innerText || '';
      const brCount = el.querySelectorAll('br').length;
      const wrapped = Math.max(1, Math.ceil((text.length || 1) / 60));
      nodeLines = Math.max(wrapped, brCount + 1);
    } else if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent || '';
      nodeLines = Math.max(1, Math.ceil((text.length || 1) / 60));
    }

    if (currentLines + nodeLines > maxLines && currentAccumulator.length > 0) {
      const pageDiv = document.createElement('div');
      currentAccumulator.forEach((n) => pageDiv.appendChild(n.cloneNode(true)));
      resultPages.push(pageDiv.innerHTML);
      currentAccumulator = [node];
      currentLines = nodeLines;
    } else {
      currentAccumulator.push(node);
      currentLines += nodeLines;
    }
  });

  if (currentAccumulator.length > 0) {
    const pageDiv = document.createElement('div');
    currentAccumulator.forEach((n) => pageDiv.appendChild(n.cloneNode(true)));
    resultPages.push(pageDiv.innerHTML);
  }

  return resultPages.length > 0 ? resultPages : [fullHtml];
};

const DEFAULT_DRAFTS: KhosraDraft[] = [
  {
    id: 'sample-draft-1',
    title: 'আমার সৃষ্টিশীল খসড়া',
    contentHtml: `<p>আজকের নির্জন সন্ধ্যায় এক টুকরো ভাবনা মনে এলো...</p><p>শব্দ আর সুরের মেলবন্ধনে যখন কোনো অনুভূতির সৃষ্টি হয়, তখন সেটিই হয়ে ওঠে অমর সাহিত্য। প্রতিটি কবিতার পেছনে লুকিয়ে থাকে এক নীরব আর্তনাদ অথবা অনন্ত আনন্দের গান।</p><p>এখানে লিখে রাখা প্রতিটি ভাবনা একদিন পূর্ণাঙ্গ গল্প অথবা জাদুকরী কোনো উপস্থাপনায় রূপ নেবে।</p>`,
    pages: [
      `<p>আজকের নির্জন সন্ধ্যায় এক টুকরো ভাবনা মনে এলো...</p><p>শব্দ আর সুরের মেলবন্ধনে যখন কোনো অনুভূতির সৃষ্টি হয়, তখন সেটিই হয়ে ওঠে অমর সাহিত্য। প্রতিটি কবিতার পেছনে লুকিয়ে থাকে এক নীরব আর্তনাদ অথবা অনন্ত আনন্দের গান।</p><p>এখানে লিখে রাখা প্রতিটি ভাবনা একদিন পূর্ণাঙ্গ গল্প অথবা জাদুকরী কোনো উপস্থাপনায় রূপ নেবে।</p>`,
    ],
    images: [],
    dateStr: '১০ নভেম্বর ২০২৬, রাত ১১:৩০',
    updatedAt: new Date().toISOString(),
    lineSpacing: 1.6,
    backgroundColor: '#faf9f6',
  },
];

const FONT_COLOR_PALETTE = [
  { name: 'কালো', value: '#1a1a1a', bg: 'bg-[#1a1a1a]' },
  { name: 'গাঢ় নীল', value: '#1d4ed8', bg: 'bg-blue-700' },
  { name: 'লাল', value: '#b91c1c', bg: 'bg-red-700' },
  { name: 'সবুজ', value: '#047857', bg: 'bg-emerald-700' },
  { name: 'বেগুনী', value: '#7e22ce', bg: 'bg-purple-700' },
  { name: 'সোনালী', value: '#b45309', bg: 'bg-amber-700' },
  { name: 'সাদা', value: '#f8fafc', bg: 'bg-slate-100' },
];

const BG_COLOR_PALETTE = [
  { name: 'অফ-হোয়াইট', value: '#faf9f6', border: 'border-amber-300' },
  { name: 'শুভ্র সাদা', value: '#ffffff', border: 'border-zinc-300' },
  { name: 'ভিন্টেজ পার্চমেন্ট', value: '#fef3c7', border: 'border-amber-400' },
  { name: 'মিন্ট সেজ', value: '#f0fdf4', border: 'border-emerald-300' },
  { name: 'হালকা গোলাপী', value: '#fff1f2', border: 'border-rose-300' },
  { name: 'নাইট মোড', value: '#1e293b', border: 'border-slate-600' },
];

const normalizeImagePercent = (item: any): number => {
  if (typeof item?.sizePercent === 'number' && !isNaN(item.sizePercent)) {
    return Math.max(10, Math.min(100, Math.round(item.sizePercent)));
  }
  const s = String(item?.size || '');
  if (s === '25') return 25;
  if (s === '75') return 75;
  if (s === '100') return 100;
  return 50;
};

const normalizeAlignment = (a: any): 'in-front' | 'behind' => {
  if (a === 'behind') return 'behind';
  return 'in-front';
};

interface KhosraNotepadProps {
  standaloneMode?: boolean;
}

export const KhosraNotepad: React.FC<KhosraNotepadProps> = ({ standaloneMode = false }) => {
  // Check URL query parameters for shared draft
  const getInitialDraftId = (availableDrafts: KhosraDraft[]) => {
    try {
      const params = new URLSearchParams(window.location.search);
      const sharedDraft = params.get('draft');
      if (sharedDraft && availableDrafts.some((d) => d.id === sharedDraft)) {
        return sharedDraft;
      }
    } catch {
      // ignore
    }
    return availableDrafts[0]?.id || 'sample-draft-1';
  };

  // Drafts state
  const [drafts, setDrafts] = useState<KhosraDraft[]>(() => {
    try {
      const saved = localStorage.getItem('raj_khosra_drafts_v6');
      if (saved) return JSON.parse(saved);
      const savedV5 = localStorage.getItem('raj_khosra_drafts_v5');
      if (savedV5) {
        const parsed = JSON.parse(savedV5);
        return parsed.map((d: any) => ({
          ...d,
          pages: d.pages && d.pages.length > 0 ? d.pages : splitHtmlIntoPages(d.contentHtml || ''),
        }));
      }
    } catch {
      // ignore
    }
    return DEFAULT_DRAFTS;
  });

  const [activeDraftId, setActiveDraftId] = useState<string>(() => {
    return getInitialDraftId(drafts);
  });

  const activeDraft = drafts.find((d) => d.id === activeDraftId) || drafts[0] || DEFAULT_DRAFTS[0];

  // Editable fields
  const [title, setTitle] = useState(activeDraft?.title || 'শিরোনামহীন খসড়া');
  const [lineSpacing, setLineSpacing] = useState<number>(activeDraft?.lineSpacing || 1.6);
  const [sheetBgColor, setSheetBgColor] = useState<string>(activeDraft?.backgroundColor || '#faf9f6');
  
  // Requirement 2: Multi-Page support (28 lines per page)
  const [pages, setPages] = useState<string[]>(() => {
    if (activeDraft?.pages && activeDraft.pages.length > 0) {
      return activeDraft.pages;
    }
    return splitHtmlIntoPages(activeDraft?.contentHtml || '');
  });
  const [activePageIndex, setActivePageIndex] = useState<number>(0);

  const [noteImages, setNoteImages] = useState<KhosraImageItem[]>(() => {
    return (activeDraft?.images || []).map((img, idx) => ({
      ...img,
      sizePercent: normalizeImagePercent(img),
      alignment: normalizeAlignment(img.alignment),
      posX: img.posX ?? 15 + (idx % 3) * 20,
      posY: img.posY ?? 90 + idx * 80,
      pageIndex: img.pageIndex ?? 0,
    }));
  });
  const [dateStr, setDateStr] = useState(activeDraft?.dateStr || '');

  // UI states
  const [activeSubTab, setActiveSubTab] = useState<'notes' | 'bill' | 'receipt'>('notes');
  const [isSavedToastVisible, setIsSavedToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [showDraftsList, setShowDraftsList] = useState(false);
  const [showAddImageModal, setShowAddImageModal] = useState(false);
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteTextDraft, setPasteTextDraft] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [selectedTextColor, setSelectedTextColor] = useState('#1a1a1a');
  const [confirmAction, setConfirmAction] = useState<{
    message: string;
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  // Font size state
  const [fontSizeInput, setFontSizeInput] = useState<number>(100);

  // Selected image state
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);

  // Free Dragging state
  const [isDraggingFreeId, setIsDraggingFreeId] = useState<string | null>(null);
  const dragOffsetRef = useRef<{ offsetX: number; offsetY: number }>({ offsetX: 0, offsetY: 0 });

  // Corner Resizing state
  const [resizingCorner, setResizingCorner] = useState<{
    imgId: string;
    corner: 'se' | 'sw' | 'ne' | 'nw';
    startX: number;
    startY: number;
    startWidthPct: number;
  } | null>(null);

  // Context Menu State
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | null>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);

  // DOM Refs per page editor
  const editorRefs = useRef<{ [pageIndex: number]: HTMLDivElement | null }>({});
  const sheetContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const savedRangeRef = useRef<Range | null>(null);

  const saveCurrentSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      savedRangeRef.current = range.cloneRange();
    }
  };

  // Sync active draft
  useEffect(() => {
    const target = drafts.find((d) => d.id === activeDraftId);
    if (target) {
      setTitle(target.title);
      const targetSpacing = target.lineSpacing || 1.6;
      setLineSpacing(targetSpacing);
      setSheetBgColor(target.backgroundColor || '#faf9f6');

      const initialPages =
        target.pages && target.pages.length > 0
          ? target.pages
          : splitHtmlIntoPages(target.contentHtml || '');
      setPages(initialPages);
      setActivePageIndex(0);

      setNoteImages(
        (target.images || []).map((img, idx) => ({
          ...img,
          sizePercent: normalizeImagePercent(img),
          alignment: normalizeAlignment(img.alignment),
          posX: img.posX ?? 15 + (idx % 3) * 20,
          posY: img.posY ?? 90 + idx * 80,
          pageIndex: img.pageIndex ?? 0,
        }))
      );
      setDateStr(target.dateStr);

      // Populate content into editorRefs
      setTimeout(() => {
        initialPages.forEach((pContent, pIdx) => {
          if (editorRefs.current[pIdx]) {
            editorRefs.current[pIdx]!.innerHTML = pContent || '';
            editorRefs.current[pIdx]!.style.lineHeight = String(targetSpacing);
          }
        });
      }, 50);

      setSelectedImageId(null);
    }
  }, [activeDraftId]);

  // Initial load
  useEffect(() => {
    pages.forEach((pContent, pIdx) => {
      if (editorRefs.current[pIdx]) {
        editorRefs.current[pIdx]!.innerHTML = pContent || '';
        editorRefs.current[pIdx]!.style.lineHeight = String(lineSpacing);
      }
    });
  }, []);

  // Listen to custom window event to create a new draft from top header action bar
  useEffect(() => {
    const handleNewDraftEvent = () => {
      setActiveSubTab('notes');
      handleCreateNewDraft();
    };
    window.addEventListener('raj_create_new_draft', handleNewDraftEvent);
    return () => window.removeEventListener('raj_create_new_draft', handleNewDraftEvent);
  }, [drafts]);

  // Set today's date
  useEffect(() => {
    if (!dateStr) {
      const now = new Date();
      const options: Intl.DateTimeFormatOptions = {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      };
      setDateStr(now.toLocaleDateString('bn-BD', options));
    }
  }, [dateStr]);

  // Listen to Firestore 'drafts'
  useEffect(() => {
    const dRef = collection(db, 'drafts');
    const q = query(dRef);
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!snapshot.empty) {
          const list: KhosraDraft[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (docSnap.id.startsWith('gimmick_') || data.backgroundStyle === '__gimmick__') {
              return;
            }
            const draftPages: string[] =
              Array.isArray(data.pages) && data.pages.length > 0
                ? data.pages
                : splitHtmlIntoPages(data.content || '');

            list.push({
              id: docSnap.id,
              title: data.title || 'খসড়া',
              contentHtml: data.content || '',
              pages: draftPages,
              images: (data.images || []).map((img: any) => ({
                id: img.id || 'img_' + Math.random(),
                url: img.url,
                sizePercent: normalizeImagePercent(img),
                alignment: normalizeAlignment(img.alignment),
                posX: img.posX,
                posY: img.posY,
                pageIndex: img.pageIndex ?? 0,
              })),
              dateStr: data.dateStr || '',
              updatedAt: data.updatedAt || '',
              lineSpacing: data.lineSpacing || 1.6,
              backgroundColor: data.backgroundColor || '#faf9f6',
            });
          });

          setDrafts((prev) => {
            const map = new Map<string, KhosraDraft>();
            prev.forEach((d) => map.set(d.id, d));
            list.forEach((d) => map.set(d.id, d));
            const merged = Array.from(map.values());
            try {
              localStorage.setItem('raj_khosra_drafts_v6', JSON.stringify(merged));
            } catch {
              // ignore
            }
            return merged;
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'drafts');
      }
    );
    return () => unsubscribe();
  }, []);

  // Save changes
  const saveCurrentDraft = async (
    customTitle?: string,
    customLineSpacing?: number,
    customImages?: KhosraImageItem[],
    customBgColor?: string,
    customPages?: string[]
  ) => {
    const curTitle = customTitle !== undefined ? customTitle : title;
    const curSpacing = customLineSpacing !== undefined ? customLineSpacing : lineSpacing;
    const curImages = customImages !== undefined ? customImages : noteImages;
    const curBg = customBgColor !== undefined ? customBgColor : sheetBgColor;
    const curPages = customPages !== undefined ? customPages : pages;
    const curContent = curPages.join('<hr class="page-break"/>');

    const updatedDraft: KhosraDraft = {
      id: activeDraftId,
      title: curTitle.trim() || 'শিরোনামহীন খসড়া',
      contentHtml: curContent,
      pages: curPages,
      images: curImages,
      dateStr: dateStr || new Date().toLocaleDateString('bn-BD'),
      updatedAt: new Date().toISOString(),
      lineSpacing: curSpacing,
      backgroundColor: curBg,
    };

    setDrafts((prev) => {
      const updated = prev.map((d) => (d.id === activeDraftId ? updatedDraft : d));
      try {
        localStorage.setItem('raj_khosra_drafts_v6', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });

    try {
      await setDoc(doc(db, 'drafts', activeDraftId), {
        title: updatedDraft.title,
        content: updatedDraft.contentHtml,
        pages: updatedDraft.pages,
        images: updatedDraft.images,
        dateStr: updatedDraft.dateStr,
        updatedAt: updatedDraft.updatedAt,
        lineSpacing: updatedDraft.lineSpacing,
        backgroundColor: updatedDraft.backgroundColor,
      });
    } catch {
      // Local save preserved
    }

    triggerToast('খসড়া সংরক্ষিত হয়েছে!');
  };

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setIsSavedToastVisible(true);
    setTimeout(() => setIsSavedToastVisible(false), 2400);
  };

  // Create new draft
  const handleCreateNewDraft = () => {
    const newId = 'draft_' + Date.now();
    const now = new Date();
    const formattedDate = now.toLocaleDateString('bn-BD', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const newDraft: KhosraDraft = {
      id: newId,
      title: 'নতুন খসড়া ' + (drafts.length + 1),
      contentHtml: '<p>এখানে আপনার ভাবনাসমূহ, কবিতা, নোট বা চিত্রনাট্য লিখুন...</p>',
      pages: ['<p>এখানে আপনার ভাবনাসমূহ, কবিতা, নোট বা চিত্রনাট্য লিখুন...</p>'],
      images: [],
      dateStr: formattedDate,
      updatedAt: new Date().toISOString(),
      lineSpacing: 1.6,
      backgroundColor: '#faf9f6',
    };

    setDrafts((prev) => [newDraft, ...prev]);
    setActiveDraftId(newId);
    setTitle(newDraft.title);
    setLineSpacing(1.6);
    setSheetBgColor('#faf9f6');
    setPages(newDraft.pages!);
    setActivePageIndex(0);
    setNoteImages([]);
    setDateStr(formattedDate);

    setTimeout(() => {
      if (editorRefs.current[0]) {
        editorRefs.current[0]!.innerHTML = newDraft.pages![0];
        editorRefs.current[0]!.style.lineHeight = '1.6';
      }
    }, 50);

    setShowDraftsList(false);
    setSelectedImageId(null);
    triggerToast('নতুন খসড়া তৈরি হয়েছে!');
  };

  // Delete draft
  const handleDeleteDraft = (idToDelete: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (drafts.length <= 1) {
      triggerToast('কমপক্ষে একটি খসড়া সংরক্ষণ থাকতে হবে!');
      return;
    }
    setConfirmAction({
      message: 'আপনি কি নিশ্চিত যে এই খসড়াটি মুছে ফেলতে চান?',
      onConfirm: async () => {
        const remaining = drafts.filter((d) => d.id !== idToDelete);
        setDrafts(remaining);
        try {
          localStorage.setItem('raj_khosra_drafts_v6', JSON.stringify(remaining));
          await deleteDoc(doc(db, 'drafts', idToDelete));
        } catch {
          // ignore
        }

        if (activeDraftId === idToDelete && remaining[0]) {
          setActiveDraftId(remaining[0].id);
        }
        triggerToast('খসড়া মুছে ফেলা হয়েছে!');
      },
    });
  };

  // Background color change
  const handleSheetBgColorChange = (color: string) => {
    setSheetBgColor(color);
    saveCurrentDraft(undefined, undefined, undefined, color);
    triggerToast('ব্যাকগ্রাউন্ড কালার পরিবর্তন হয়েছে!');
  };

  // ======================== MULTI-PAGE MANAGEMENT ========================
  const handlePageInput = (pageIdx: number) => {
    const el = editorRefs.current[pageIdx];
    if (!el) return;

    const currentHtml = el.innerHTML;
    setPages((prev) => {
      const nextPages = [...prev];
      nextPages[pageIdx] = currentHtml;
      saveCurrentDraft(undefined, undefined, undefined, undefined, nextPages);
      return nextPages;
    });
  };

  // Manually add page
  const handleAddNewPage = () => {
    setPages((prev) => {
      const nextPages = [...prev, '<p><br></p>'];
      setActivePageIndex(nextPages.length - 1);
      saveCurrentDraft(undefined, undefined, undefined, undefined, nextPages);
      return nextPages;
    });
    triggerToast(`নতুন পৃষ্ঠা ${pages.length + 1} যোগ করা হয়েছে!`);
  };

  // Delete empty extra page
  const handleDeletePage = (pageIdx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (pages.length <= 1) return;
    setConfirmAction({
      message: `পৃষ্ঠা ${pageIdx + 1} মুছে ফেলতে চান?`,
      onConfirm: () => {
        setPages((prev) => {
          const nextPages = prev.filter((_, idx) => idx !== pageIdx);
          const newActive = Math.min(activePageIndex, nextPages.length - 1);
          setActivePageIndex(newActive);
          saveCurrentDraft(undefined, undefined, undefined, undefined, nextPages);
          return nextPages;
        });
        triggerToast(`পৃষ্ঠা ${pageIdx + 1} মুছে ফেলা হয়েছে!`);
      },
    });
  };

  // Formatting commands
  const executeFormat = (command: string, value: string | undefined = undefined) => {
    const activeEditor = editorRefs.current[activePageIndex] || editorRefs.current[0];
    if (!activeEditor) return;
    activeEditor.focus();
    document.execCommand(command, false, value);
    handlePageInput(activePageIndex);
  };

  // Line spacing
  const handleLineSpacingChange = (val: number) => {
    const safeVal = Math.max(1.0, Math.min(3.0, parseFloat(val.toFixed(2))));
    setLineSpacing(safeVal);
    Object.values(editorRefs.current).forEach((el) => {
      if (el) el.style.lineHeight = String(safeVal);
    });
    saveCurrentDraft(undefined, safeVal);
    triggerToast(`লাইন স্পেস: ${safeVal}`);
  };

  const handleStepLineSpacing = (delta: number) => {
    const nextVal = Math.max(1.0, Math.min(3.0, Math.round((lineSpacing + delta) * 10) / 10));
    handleLineSpacingChange(nextVal);
  };

  // Font size percentage
  const applyFontSizePercent = (percent: number) => {
    const clamped = Math.max(25, Math.min(500, percent));
    setFontSizeInput(clamped);
    const activeEditor = editorRefs.current[activePageIndex] || editorRefs.current[0];
    if (!activeEditor) return;
    activeEditor.focus();

    document.execCommand('fontSize', false, '7');
    const fontEls = activeEditor.querySelectorAll('font[size="7"]');
    fontEls.forEach((el) => {
      el.removeAttribute('size');
      (el as HTMLElement).style.fontSize = `${clamped}%`;
    });
    handlePageInput(activePageIndex);
  };

  const handleStepFontSize = (delta: number) => {
    const nextVal = Math.max(25, Math.min(500, (Number(fontSizeInput) || 100) + delta));
    applyFontSizePercent(nextVal);
  };

  const handleTypeFontSize = (val: string) => {
    const num = parseInt(val, 10);
    if (isNaN(num)) {
      setFontSizeInput(100);
    } else {
      setFontSizeInput(num);
      applyFontSizePercent(num);
    }
  };

  // Color change
  const handleColorChange = (hex: string) => {
    setSelectedTextColor(hex);
    const activeEditor = editorRefs.current[activePageIndex] || editorRefs.current[0];
    if (!activeEditor) return;
    activeEditor.focus();
    document.execCommand('foreColor', false, hex);
    handlePageInput(activePageIndex);
  };

  // ======================== IMAGE HANDLERS ========================
  const handleAddImage = (imageUrl: string) => {
    if (!imageUrl.trim()) return;
    const formattedUrl = formatImageUrl(imageUrl.trim());
    const count = noteImages.length;
    const newImage: KhosraImageItem = {
      id: 'img_' + Date.now(),
      url: formattedUrl,
      sizePercent: 50,
      alignment: 'in-front',
      posX: 15 + (count % 3) * 15,
      posY: 90 + count * 70,
      pageIndex: activePageIndex,
    };

    const updatedImages = [...noteImages, newImage];
    setNoteImages(updatedImages);
    setSelectedImageId(newImage.id);
    saveCurrentDraft(undefined, undefined, updatedImages);
    setShowAddImageModal(false);
    setNewImageUrl('');
    setContextMenuPos(null);
    triggerToast('ছবি যুক্ত হয়েছে! (লেখার সামনে)');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      triggerToast('ছবির আকার ৮ মেগাবাইটের কম হতে হবে!');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handleAddImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImageAlignChange = (imgId: string, alignment: 'in-front' | 'behind') => {
    const updated = noteImages.map((img) => (img.id === imgId ? { ...img, alignment } : img));
    setNoteImages(updated);
    saveCurrentDraft(undefined, undefined, updated);
    if (alignment === 'in-front') {
      triggerToast('ইমেজ লেখার সামনে রাখা হয়েছে');
    } else {
      triggerToast('ইমেজ লেখার পেছনে রাখা হয়েছে');
    }
  };

  const handleStepImagePercent = (imgId: string, delta: number) => {
    setNoteImages((prev) => {
      const updated = prev.map((img) => {
        if (img.id === imgId) {
          const cur = img.sizePercent ?? 50;
          const next = Math.max(10, Math.min(100, cur + delta));
          return { ...img, sizePercent: next };
        }
        return img;
      });
      saveCurrentDraft(undefined, undefined, updated);
      return updated;
    });
  };

  const handleTypeImagePercent = (imgId: string, val: string) => {
    const num = parseInt(val, 10);
    setNoteImages((prev) => {
      const updated = prev.map((img) => {
        if (img.id === imgId) {
          const next = isNaN(num) ? 50 : Math.max(10, Math.min(100, num));
          return { ...img, sizePercent: next };
        }
        return img;
      });
      saveCurrentDraft(undefined, undefined, updated);
      return updated;
    });
  };

  const handleRemoveImage = (imgId: string) => {
    const updated = noteImages.filter((img) => img.id !== imgId);
    setNoteImages(updated);
    if (selectedImageId === imgId) setSelectedImageId(null);
    saveCurrentDraft(undefined, undefined, updated);
    triggerToast('ছবি মুছে ফেলা হয়েছে!');
  };

  // Free Dragging
  const startFreeDrag = (
    img: KhosraImageItem,
    clientX: number,
    clientY: number,
    el: HTMLElement
  ) => {
    setIsDraggingFreeId(img.id);
    setSelectedImageId(img.id);
    const rect = el.getBoundingClientRect();
    dragOffsetRef.current = {
      offsetX: clientX - rect.left,
      offsetY: clientY - rect.top,
    };
  };

  // Corner Resizing
  const startCornerResize = (
    e: React.MouseEvent | React.TouchEvent,
    imgId: string,
    corner: 'se' | 'sw' | 'ne' | 'nw',
    currentWidthPct: number
  ) => {
    e.stopPropagation();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    setResizingCorner({
      imgId,
      corner,
      startX: clientX,
      startY: clientY,
      startWidthPct: currentWidthPct,
    });
  };

  const handleSheetMouseMove = (e: React.MouseEvent<HTMLDivElement>, pageIdx: number) => {
    const sheetEl = document.getElementById(`khosra-a4-sheet-${pageIdx}`);
    if (resizingCorner && sheetEl) {
      const sheet = sheetEl.getBoundingClientRect();
      const deltaX = e.clientX - resizingCorner.startX;
      let newPct = resizingCorner.startWidthPct;
      if (resizingCorner.corner === 'se' || resizingCorner.corner === 'ne') {
        newPct = resizingCorner.startWidthPct + (deltaX / sheet.width) * 100;
      } else {
        newPct = resizingCorner.startWidthPct - (deltaX / sheet.width) * 100;
      }
      const clamped = Math.max(10, Math.min(100, Math.round(newPct)));
      setNoteImages((prev) =>
        prev.map((item) => (item.id === resizingCorner.imgId ? { ...item, sizePercent: clamped } : item))
      );
      return;
    }

    if (isDraggingFreeId && sheetEl) {
      const sheet = sheetEl.getBoundingClientRect();
      const newLeftPx = e.clientX - sheet.left - dragOffsetRef.current.offsetX;
      const newTopPx = e.clientY - sheet.top - dragOffsetRef.current.offsetY;

      const leftPct = Math.max(1, Math.min(88, Math.round((newLeftPx / sheet.width) * 100)));
      const topPx = Math.max(10, Math.min(sheet.height - 60, Math.round(newTopPx)));

      setNoteImages((prev) =>
        prev.map((item) =>
          item.id === isDraggingFreeId
            ? { ...item, posX: leftPct, posY: topPx, pageIndex: pageIdx }
            : item
        )
      );
    }
  };

  const handleSheetTouchMove = (e: React.TouchEvent<HTMLDivElement>, pageIdx: number) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    const sheetEl = document.getElementById(`khosra-a4-sheet-${pageIdx}`);
    if (!sheetEl) return;

    if (resizingCorner) {
      const sheet = sheetEl.getBoundingClientRect();
      const deltaX = touch.clientX - resizingCorner.startX;
      let newPct = resizingCorner.startWidthPct;
      if (resizingCorner.corner === 'se' || resizingCorner.corner === 'ne') {
        newPct = resizingCorner.startWidthPct + (deltaX / sheet.width) * 100;
      } else {
        newPct = resizingCorner.startWidthPct - (deltaX / sheet.width) * 100;
      }
      const clamped = Math.max(10, Math.min(100, Math.round(newPct)));
      setNoteImages((prev) =>
        prev.map((item) => (item.id === resizingCorner.imgId ? { ...item, sizePercent: clamped } : item))
      );
      return;
    }

    if (isDraggingFreeId) {
      const sheet = sheetEl.getBoundingClientRect();
      const newLeftPx = touch.clientX - sheet.left - dragOffsetRef.current.offsetX;
      const newTopPx = touch.clientY - sheet.top - dragOffsetRef.current.offsetY;

      const leftPct = Math.max(1, Math.min(88, Math.round((newLeftPx / sheet.width) * 100)));
      const topPx = Math.max(10, Math.min(sheet.height - 60, Math.round(newTopPx)));

      setNoteImages((prev) =>
        prev.map((item) =>
          item.id === isDraggingFreeId
            ? { ...item, posX: leftPct, posY: topPx, pageIndex: pageIdx }
            : item
        )
      );
    }
  };

  // Selection detection
  const handleSheetMouseDown = (e: React.MouseEvent<HTMLDivElement>, pageIdx: number) => {
    if (resizingCorner || isDraggingFreeId) return;
    const target = e.target as HTMLElement;

    if (target.closest('.image-side-menu')) return;

    const clientX = e.clientX;
    const clientY = e.clientY;

    const pageImages = noteImages.filter((img) => (img.pageIndex ?? 0) === pageIdx);
    for (let i = pageImages.length - 1; i >= 0; i--) {
      const img = pageImages[i];
      const el = document.getElementById(`khosra-img-${img.id}`);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        ) {
          setSelectedImageId(img.id);
          setActivePageIndex(pageIdx);
          return;
        }
      }
    }

    if (!target.closest('.image-item-wrapper')) {
      setSelectedImageId(null);
    }
  };

  const handleGlobalMouseUp = () => {
    if (isDraggingFreeId) {
      setIsDraggingFreeId(null);
      saveCurrentDraft();
    }
    if (resizingCorner) {
      setResizingCorner(null);
      saveCurrentDraft();
    }
  };

  useEffect(() => {
    window.addEventListener('mouseup', handleGlobalMouseUp);
    window.addEventListener('touchend', handleGlobalMouseUp);
    return () => {
      window.removeEventListener('mouseup', handleGlobalMouseUp);
      window.removeEventListener('touchend', handleGlobalMouseUp);
    };
  }, [isDraggingFreeId, resizingCorner]);

  // Copy note
  const handleCopyNote = () => {
    const allText = pages
      .map((p, idx) => {
        const temp = document.createElement('div');
        temp.innerHTML = p;
        return `[পৃষ্ঠা ${idx + 1}]\n${temp.innerText}`;
      })
      .join('\n\n');

    const text = `${title}\nতারিখ: ${dateStr}\n\n${allText}`;
    navigator.clipboard.writeText(text);
    triggerToast('সব পৃষ্ঠার লেখা সফলভাবে কপি হয়েছে!');
  };

  // Insert text cleanly into active page editor at saved caret position
  const insertTextAtSavedCursor = (text: string) => {
    if (!text) return;
    const activeEditor = editorRefs.current[activePageIndex] || editorRefs.current[0];
    if (!activeEditor) return;

    activeEditor.focus();
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      if (savedRangeRef.current && activeEditor.contains(savedRangeRef.current.commonAncestorContainer)) {
        sel.addRange(savedRangeRef.current);
      } else {
        const range = document.createRange();
        range.selectNodeContents(activeEditor);
        range.collapse(false);
        sel.addRange(range);
      }
    }

    const inserted = document.execCommand('insertText', false, text);
    if (!inserted && sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const textNode = document.createTextNode(text);
      range.insertNode(textNode);
      range.setStartAfter(textNode);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    }

    handlePageInput(activePageIndex);
    triggerToast('লেখা সফলভাবে পেস্ট করা হয়েছে!');
  };

  const handlePasteFromMenu = async () => {
    setContextMenuPos(null);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const clipText = await navigator.clipboard.readText();
        if (clipText && clipText.length > 0) {
          insertTextAtSavedCursor(clipText);
          return;
        }
        triggerToast('ক্লিপবোর্ডে কোনো লেখা পাওয়া যায়নি।');
        return;
      }
    } catch {
      // Clipboard read permission may be restricted inside iframe; open clean inline paste modal
    }

    setPasteTextDraft('');
    setShowPasteModal(true);
  };

  // PDF Download (prints all pages cleanly)
  const handleDownloadPDF = async () => {
    setSelectedImageId(null);
    setContextMenuPos(null);
    triggerToast('সকল পৃষ্ঠার PDF প্রস্তুত হচ্ছে, অপেক্ষা করুন...');

    try {
      const element = document.getElementById('khosra-a4-print-container');
      if (!element) {
        window.print();
        return;
      }
      const { saveElementAsA4Pdf } = await import('../utils/pdfExport');
      await saveElementAsA4Pdf(element, {
        filename: `${(title.trim() || 'khosra_note').replace(/[^\w\u0980-\u09FF-]/g, '_')}.pdf`,
        marginMm: 10,
        scale: 2,
      });
      triggerToast('PDF ডাউনলোড সম্পন্ন হয়েছে!');
    } catch (err) {
      console.warn('html2pdf fallback to window.print', err);
      setTimeout(() => {
        window.print();
      }, 100);
    }
  };

  // Share Option
  const handleShareNote = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?tab=khosra&draft=${activeDraftId}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: title || 'খসড়া নোট',
          text: `শাহানী রাজীব এর খসড়া: ${title}`,
          url: shareUrl,
        });
        triggerToast('খসড়া শেয়ার সম্পন্ন হয়েছে!');
        return;
      } catch {
        // cancelled
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      triggerToast('খসড়া লিংক কপি হয়েছে! বন্ধুদের সাথে শেয়ার করুন।');
    } catch {
      triggerToast('লিংক: ' + shareUrl);
    }
  };

  // Right-click Context Menu
  const handleContextMenu = (e: React.MouseEvent, pageIdx: number) => {
    e.preventDefault();
    setActivePageIndex(pageIdx);
    saveCurrentSelection();
    setContextMenuPos({ x: e.clientX, y: e.clientY });
  };

  // Mobile Long Press Handler
  const handleTouchStart = (e: React.TouchEvent, pageIdx: number) => {
    if (e.touches.length === 1 && !isDraggingFreeId && !resizingCorner) {
      const touch = e.touches[0];
      const clientX = touch.clientX;
      const clientY = touch.clientY;
      setActivePageIndex(pageIdx);
      longPressTimerRef.current = setTimeout(() => {
        saveCurrentSelection();
        setContextMenuPos({ x: clientX, y: clientY });
      }, 550);
    }
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleClickOutside = () => {
      if (contextMenuPos) setContextMenuPos(null);
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, [contextMenuPos]);

  const isDarkBg = sheetBgColor === '#1e293b';

  return (
    <div className="w-full space-y-3 font-['Aikya','Hind_Siliguri',sans-serif]">
      {/* Hidden File Input for Image Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* ======================== TOAST NOTIFICATION ======================== */}
      {isSavedToastVisible && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 animate-bounce">
          <i className="fa-solid fa-circle-check text-sm"></i>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ============================================================== */}
      {/* ================ KHOSRA SUB-TABS (NOTE / BILL / RECEIPT) ===== */}
      {/* ============================================================== */}
      {!standaloneMode && (
      <div className="bg-[#18182b] border border-white/10 rounded-2xl p-1.5 sm:p-2 shadow-lg flex items-center gap-1.5 sm:gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setActiveSubTab('notes')}
          className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer border ${
            activeSubTab === 'notes'
              ? 'bg-gradient-to-r from-amber-500/25 to-orange-500/20 border-amber-400/70 text-amber-200 shadow-md'
              : 'bg-[#202036]/70 hover:bg-[#282846] border-transparent text-zinc-300'
          }`}
        >
          <img
            src="/assets/aistudio/Khosra_68959f4b.png"
            alt="খসড়া নোট"
            className="w-10 h-10 sm:w-12 sm:h-12 object-contain shrink-0 drop-shadow"
          />
          <span className="truncate">খসড়া নোট</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('bill')}
          className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer border ${
            activeSubTab === 'bill'
              ? 'bg-gradient-to-r from-emerald-500/25 to-cyan-500/20 border-emerald-400/70 text-emerald-200 shadow-md'
              : 'bg-[#202036]/70 hover:bg-[#282846] border-transparent text-zinc-300'
          }`}
        >
          <img
            src="/assets/aistudio/Bill_Logo_831f8727.png"
            alt="বিল"
            className="w-10 h-10 sm:w-12 sm:h-12 object-contain shrink-0 drop-shadow"
          />
          <span className="truncate">বিল</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('receipt')}
          className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer border ${
            activeSubTab === 'receipt'
              ? 'bg-gradient-to-r from-fuchsia-500/25 to-pink-500/20 border-pink-400/70 text-pink-200 shadow-md'
              : 'bg-[#202036]/70 hover:bg-[#282846] border-transparent text-zinc-300'
          }`}
        >
          <img
            src="/assets/aistudio/Money_Logo_2ba717ea.png"
            alt="মানি রিসিট"
            className="w-10 h-10 sm:w-12 sm:h-12 object-contain shrink-0 drop-shadow"
          />
          <span className="truncate">মানি রিসিট</span>
        </button>
      </div>
      )}

      {/* Keep existing Khosra Notes workspace mounted so contentEditable & refs remain preserved */}
      <div className={activeSubTab === 'notes' ? 'space-y-3' : 'hidden'}>
      {/* ============================================================== */}
      {/* ================== COMPACT TOP BAR & CONTROLS ================ */}
      {/* ============================================================== */}
      <div className="bg-[#18182b] border border-amber-500/30 rounded-2xl p-2 sm:p-3 shadow-xl flex flex-row items-center justify-between gap-2 print:hidden">
        {/* Left: Drafts Selector */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {/* Drafts List Toggle */}
          <div className="relative max-w-full">
            <button
              type="button"
              onClick={() => setShowDraftsList(!showDraftsList)}
              className="bg-[#202036] hover:bg-[#282846] text-zinc-200 border border-white/10 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer max-w-full"
            >
              <i className="fa-solid fa-folder-open text-amber-400 shrink-0"></i>
              <span className="max-w-[110px] sm:max-w-[200px] truncate">{title}</span>
              <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded-full font-bold shrink-0">
                {drafts.length}
              </span>
              <i className="fa-solid fa-chevron-down text-[10px] text-zinc-400 shrink-0"></i>
            </button>

            {/* Dropdown Menu of Drafts */}
            {showDraftsList && (
              <div className="absolute left-0 top-full mt-2 w-72 bg-[#1a1a2e] border border-amber-500/30 rounded-2xl p-2 shadow-2xl z-40 max-h-80 overflow-y-auto">
                <div className="text-[11px] font-bold text-amber-400 px-2 py-1 border-b border-white/10 mb-1 flex items-center justify-between">
                  <span>সংরক্ষিত খসড়া তালিকা ({drafts.length})</span>
                  <button
                    onClick={() => setShowDraftsList(false)}
                    className="text-zinc-400 hover:text-white"
                  >
                    &times;
                  </button>
                </div>
                {drafts.map((d) => (
                  <div
                    key={d.id}
                    onClick={() => {
                      setActiveDraftId(d.id);
                      setShowDraftsList(false);
                    }}
                    className={`p-2 rounded-xl text-xs flex items-center justify-between gap-2 cursor-pointer transition-all ${
                      d.id === activeDraftId
                        ? 'bg-amber-500 text-black font-bold'
                        : 'text-zinc-300 hover:bg-white/5'
                    }`}
                  >
                    <div className="truncate flex-1">
                      <div className="truncate">{d.title}</div>
                      <div className={`text-[10px] truncate ${d.id === activeDraftId ? 'text-black/80' : 'text-zinc-500'}`}>
                        {d.dateStr || 'খসড়া নোট'}
                      </div>
                    </div>
                    {drafts.length > 1 && (
                      <button
                        onClick={(e) => handleDeleteDraft(d.id, e)}
                        className={`p-1 rounded hover:bg-red-500/20 text-red-400 transition-colors ${
                          d.id === activeDraftId ? 'text-black hover:text-red-900' : ''
                        }`}
                        title="মুছুন"
                      >
                        <i className="fa-solid fa-trash-can text-[11px]"></i>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: ONLY 3 ICON ACTION BUTTONS (Save, PDF, Share) */}
        <div className="flex items-center gap-1.5 justify-end shrink-0">
          <button
            type="button"
            onClick={() => saveCurrentDraft()}
            className="w-8 h-8 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center transition-all cursor-pointer shadow-md"
            title="সংরক্ষণ করুন (Save)"
          >
            <i className="fa-solid fa-floppy-disk text-xs"></i>
          </button>

          <button
            type="button"
            onClick={handleDownloadPDF}
            className="w-8 h-8 rounded-xl bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center transition-all cursor-pointer shadow-md"
            title="A4 PDF ডাউনলোড করুন (PDF)"
          >
            <i className="fa-solid fa-file-pdf text-xs"></i>
          </button>

          <button
            type="button"
            onClick={handleShareNote}
            className="w-8 h-8 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white flex items-center justify-center transition-all cursor-pointer shadow-md"
            title="খসড়া লিংক শেয়ার করুন (Share)"
          >
            <i className="fa-solid fa-share-nodes text-xs"></i>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* ================= PAGE NAVIGATOR / QUICK BAR ================== */}
      {/* ============================================================== */}
      <div className="flex items-center justify-between bg-[#141424] px-3 py-1.5 rounded-xl border border-white/10 text-xs text-zinc-300 print:hidden flex-wrap gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-amber-400 font-bold text-[11px] flex items-center gap-1">
            <i className="fa-solid fa-file-lines"></i>
            পৃষ্ঠা তালিকা:
          </span>
          {pages.map((_, pIdx) => (
            <button
              key={pIdx}
              type="button"
              onClick={() => {
                setActivePageIndex(pIdx);
                const el = document.getElementById(`khosra-a4-sheet-${pIdx}`);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                activePageIndex === pIdx
                  ? 'bg-amber-500 text-black shadow-md'
                  : 'bg-[#202035] text-zinc-300 hover:text-white hover:bg-white/10'
              }`}
              title={`পৃষ্ঠা ${pIdx + 1}`}
            >
              <span>পৃষ্ঠা {pIdx + 1}</span>
              {pages.length > 1 && (
                <span
                  onClick={(e) => handleDeletePage(pIdx, e)}
                  className="ml-1 text-red-400 hover:text-red-700 font-bold cursor-pointer"
                  title="এই পৃষ্ঠা মুছুন"
                >
                  &times;
                </span>
              )}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleAddNewPage}
          className="bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-black border border-amber-500/40 px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
          title="নতুন পৃষ্ঠা যোগ করুন"
        >
          <i className="fa-solid fa-plus text-[10px]"></i>
          <span>নতুন পৃষ্ঠা</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* =========== MULTI-PAGE A4 NOTEPAD CANVAS CONTAINER =========== */}
      {/* ============================================================== */}
      {/* Requirement 2: 28 lines per page -> next text goes to Page 2   */}
      {/* Requirement 3: Below footer NOTHING exists inside sheet!       */}
      <div
        id="khosra-a4-print-container"
        ref={sheetContainerRef}
        className="w-full flex flex-col items-center gap-6 py-1 sm:py-2"
      >
        {pages.map((pageContent, pageIdx) => {
          const pageImages = noteImages.filter((img) => (img.pageIndex ?? 0) === pageIdx);

          return (
            <div
              key={pageIdx}
              id={`khosra-a4-sheet-${pageIdx}`}
              onMouseDown={(e) => handleSheetMouseDown(e, pageIdx)}
              onContextMenu={(e) => handleContextMenu(e, pageIdx)}
              onTouchStart={(e) => handleTouchStart(e, pageIdx)}
              onTouchEnd={handleTouchEnd}
              onMouseMove={(e) => handleSheetMouseMove(e, pageIdx)}
              onTouchMove={(e) => handleSheetTouchMove(e, pageIdx)}
              className="relative w-full max-w-[794px] min-h-[650px] sm:min-h-[1050px] rounded-2xl sm:rounded-3xl shadow-2xl transition-colors duration-300 border border-zinc-200/80 overflow-visible select-text"
              style={{
                backgroundColor: sheetBgColor,
                color: isDarkBg ? '#f1f5f9' : '#1e293b',
                boxShadow: '0 20px 45px -10px rgba(0, 0, 0, 0.12), inset 0 0 40px rgba(0, 0, 0, 0.02)',
                fontFamily: "'Aikya', 'Hind Siliguri', serif",
                paddingTop: '32px',
                paddingBottom: '36px',
                paddingRight: '32px',
                paddingLeft: '32px',
                pageBreakAfter: 'always',
              }}
            >
              {/* HEADLINE / TITLE INPUT (On Page 1 only) */}
              {pageIdx === 0 ? (
                <div className="mb-4 pb-2 border-b-2 border-zinc-300/80 relative z-30">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      saveCurrentDraft(e.target.value);
                    }}
                    placeholder="খসড়া শিরোনাম লিখুন..."
                    className={`w-full text-xl sm:text-2xl md:text-3xl font-bold bg-transparent border-0 focus:outline-none transition-colors pb-1 ${
                      isDarkBg ? 'text-white placeholder-zinc-500' : 'text-zinc-900 placeholder-zinc-400'
                    }`}
                    style={{ fontFamily: "'Aikya', 'Hind Siliguri', sans-serif" }}
                  />
                </div>
              ) : (
                <div className="mb-3 pb-1 border-b border-zinc-300/50 flex items-center justify-between text-xs text-zinc-400 font-mono">
                  <span className="truncate font-semibold">{title} (চলমান)</span>
                  <span className="text-[10px] bg-zinc-200/50 px-2 py-0.5 rounded text-zinc-600">
                    পৃষ্ঠা {pageIdx + 1}
                  </span>
                </div>
              )}

              {/* DRAGGABLE & RESIZABLE IMAGES ON THIS PAGE */}
              {pageImages.map((img, index) => {
                const isSelected = selectedImageId === img.id;
                const isInFront = img.alignment === 'in-front';
                const widthPct = img.sizePercent || 50;

                return (
                  <div
                    key={img.id}
                    id={`khosra-img-${img.id}`}
                    onMouseDown={(e) => {
                      startFreeDrag(img, e.clientX, e.clientY, e.currentTarget);
                    }}
                    onTouchStart={(e) => {
                      if (e.touches.length === 1) {
                        startFreeDrag(img, e.touches[0].clientX, e.touches[0].clientY, e.currentTarget);
                      }
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedImageId(img.id);
                      setActivePageIndex(pageIdx);
                    }}
                    className={`image-item-wrapper group rounded-xl transition-shadow duration-150 absolute cursor-move ${
                      isSelected
                        ? 'ring-2 ring-amber-400 shadow-2xl p-1 bg-white/95'
                        : 'border border-zinc-400/50 shadow-md p-1 bg-white/80 hover:border-amber-400'
                    }`}
                    style={{
                      position: 'absolute',
                      left: `${img.posX ?? (15 + (index % 3) * 20)}%`,
                      top: `${img.posY ?? (110 + index * 90)}px`,
                      width: `${widthPct}%`,
                      zIndex: isSelected ? 50 : isInFront ? 35 : 5,
                      touchAction: 'none',
                    }}
                  >
                    {/* Side Context Options Card */}
                    {isSelected && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="image-side-menu absolute z-50 bg-[#161629] text-white p-2.5 rounded-2xl shadow-2xl border border-amber-400/90 flex flex-col gap-2 whitespace-nowrap text-xs animate-fadeIn"
                        style={{
                          top: 0,
                          ...(img.posX && img.posX > 55
                            ? { right: 'calc(100% + 10px)' }
                            : { left: 'calc(100% + 10px)' }),
                          minWidth: '165px',
                        }}
                      >
                        <div className="text-[10px] font-bold text-amber-400 border-b border-white/10 pb-1 flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            <i className="fa-solid fa-sparkles"></i>
                            ইমেজ অপশন
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedImageId(null)}
                            className="text-zinc-400 hover:text-white text-xs cursor-pointer"
                            title="মেনু বন্ধ করুন"
                          >
                            &times;
                          </button>
                        </div>

                        {/* অপশন ১: লেখার সামনে */}
                        <button
                          type="button"
                          onClick={() => handleImageAlignChange(img.id, 'in-front')}
                          className={`w-full text-left px-2.5 py-1.5 rounded-xl font-bold cursor-pointer transition-colors text-xs flex items-center gap-2 ${
                            isInFront
                              ? 'bg-amber-500 text-black shadow'
                              : 'bg-[#222238] text-zinc-300 hover:text-white'
                          }`}
                          title="ইমেজ লেখার সামনে থাকবে"
                        >
                          <i className="fa-regular fa-clone text-xs"></i>
                          <span>লেখার সামনে</span>
                        </button>

                        {/* অপশন ২: লেখার পেছনে */}
                        <button
                          type="button"
                          onClick={() => handleImageAlignChange(img.id, 'behind')}
                          className={`w-full text-left px-2.5 py-1.5 rounded-xl font-bold cursor-pointer transition-colors text-xs flex items-center gap-2 ${
                            !isInFront
                              ? 'bg-amber-500 text-black shadow'
                              : 'bg-[#222238] text-zinc-300 hover:text-white'
                          }`}
                          title="ইমেজ লেখার পেছনে থাকবে"
                        >
                          <i className="fa-solid fa-layer-group text-xs"></i>
                          <span>লেখার পেছনে</span>
                        </button>

                        {/* অপশন ৩: ইমেজ % */}
                        <div className="bg-[#101020] p-1.5 rounded-xl border border-white/10">
                          <div className="text-[10px] text-amber-400 font-bold mb-1">ইমেজ %:</div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStepImagePercent(img.id, -5)}
                              className="w-6 h-6 rounded-md bg-[#222238] hover:bg-amber-500 hover:text-black text-zinc-200 flex items-center justify-center font-bold text-xs cursor-pointer"
                              title="৫% কমান"
                            >
                              <i className="fa-solid fa-minus text-[8px]"></i>
                            </button>
                            <input
                              type="number"
                              min={10}
                              max={100}
                              step={5}
                              value={widthPct}
                              onChange={(e) => handleTypeImagePercent(img.id, e.target.value)}
                              className="w-14 bg-[#18182b] border border-white/20 rounded-md px-1 py-0.5 text-center text-xs font-mono font-bold text-white focus:outline-none focus:border-amber-400"
                              title="ইমেজ সাইজ % সরাসরি লিখুন"
                            />
                            <span className="text-[10px] font-mono text-amber-400 font-bold">%</span>
                            <button
                              type="button"
                              onClick={() => handleStepImagePercent(img.id, 5)}
                              className="w-6 h-6 rounded-md bg-[#222238] hover:bg-amber-500 hover:text-black text-zinc-200 flex items-center justify-center font-bold text-xs cursor-pointer"
                              title="৫% বাড়ান"
                            >
                              <i className="fa-solid fa-plus text-[8px]"></i>
                            </button>
                          </div>
                        </div>

                        {/* অপশন ৪: ডিলিট */}
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(img.id)}
                          className="w-full text-left px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold cursor-pointer transition-colors text-xs flex items-center justify-between"
                          title="ছবি ডিলিট করুন"
                        >
                          <span className="flex items-center gap-1.5">
                            <i className="fa-solid fa-trash-can text-xs"></i>
                            <span>ডিলিট</span>
                          </span>
                          <i className="fa-solid fa-xmark text-sm font-bold"></i>
                        </button>
                      </div>
                    )}

                    {/* Corner Resize Handles */}
                    {isSelected && (
                      <>
                        <div
                          onMouseDown={(e) => startCornerResize(e, img.id, 'nw', widthPct)}
                          onTouchStart={(e) => startCornerResize(e, img.id, 'nw', widthPct)}
                          className="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 bg-amber-400 rounded-full border-2 border-white shadow-md cursor-nwse-resize z-50 hover:scale-125 transition-transform"
                          title="টেনে সাইজ পরিবর্তন করুন"
                        />
                        <div
                          onMouseDown={(e) => startCornerResize(e, img.id, 'ne', widthPct)}
                          onTouchStart={(e) => startCornerResize(e, img.id, 'ne', widthPct)}
                          className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-amber-400 rounded-full border-2 border-white shadow-md cursor-nesw-resize z-50 hover:scale-125 transition-transform"
                          title="টেনে সাইজ পরিবর্তন করুন"
                        />
                        <div
                          onMouseDown={(e) => startCornerResize(e, img.id, 'sw', widthPct)}
                          onTouchStart={(e) => startCornerResize(e, img.id, 'sw', widthPct)}
                          className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 bg-amber-400 rounded-full border-2 border-white shadow-md cursor-nesw-resize z-50 hover:scale-125 transition-transform"
                          title="টেনে সাইজ পরিবর্তন করুন"
                        />
                        <div
                          onMouseDown={(e) => startCornerResize(e, img.id, 'se', widthPct)}
                          onTouchStart={(e) => startCornerResize(e, img.id, 'se', widthPct)}
                          className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-amber-400 rounded-full border-2 border-white shadow-md cursor-nwse-resize z-50 hover:scale-125 transition-transform"
                          title="টেনে সাইজ পরিবর্তন করুন"
                        />
                      </>
                    )}

                    {/* The Pure Image Element */}
                    <div className="rounded-lg overflow-hidden bg-transparent flex items-center justify-center">
                      <img
                        src={img.url}
                        alt="খসড়া ছবি"
                        className="w-full h-auto object-cover rounded pointer-events-none select-none"
                      />
                    </div>
                  </div>
                );
              })}

              {/* RICH TEXT WRITABLE AREA FOR THIS PAGE */}
              <div
                ref={(el) => (editorRefs.current[pageIdx] = el)}
                contentEditable
                suppressContentEditableWarning
                onFocus={() => setActivePageIndex(pageIdx)}
                onInput={() => handlePageInput(pageIdx)}
                onBlur={() => handlePageInput(pageIdx)}
                onMouseUp={saveCurrentSelection}
                onKeyUp={saveCurrentSelection}
                className={`relative w-full min-h-[580px] text-base focus:outline-none cursor-text z-20 bg-transparent ${
                  isDarkBg ? 'selection:bg-amber-400 selection:text-black' : 'selection:bg-amber-300 selection:text-black'
                }`}
                style={{
                  lineHeight: lineSpacing,
                  wordBreak: 'break-word',
                  fontFamily: "'Aikya', 'Hind Siliguri', serif",
                }}
              />

              <div className="clear-both"></div>

              {/* ============================================================== */}
              {/* Requirement 1 & 3: Clean Footer                                */}
              {/* Left: [খসড়া শিরোনাম]                                          */}
              {/* Right: পৃষ্ঠা: [pageIndex + 1]                                 */}
              {/* NOTHING BELOW THIS FOOTER INSIDE THE SHEET                    */}
              {/* ============================================================== */}
              <div className="mt-8 pt-3 border-t border-zinc-300/80 flex items-center justify-between text-xs font-medium relative z-30">
                <div className="flex items-center gap-1.5 truncate max-w-[70%]">
                  <span className={`truncate font-bold text-xs ${isDarkBg ? 'text-zinc-200' : 'text-zinc-800'}`}>
                    {title.trim() || 'শিরোনামহীন খসড়া'}
                  </span>
                </div>
                <div className={`flex items-center gap-1.5 font-mono text-xs flex-shrink-0 px-2.5 py-0.5 rounded-md border font-bold ${
                  isDarkBg ? 'bg-slate-800 border-slate-700 text-zinc-300' : 'bg-zinc-200/60 border-zinc-300/60 text-zinc-600'
                }`}>
                  <span>পৃষ্ঠা: {pageIdx + 1}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ============================================================== */}
      {/* ======= RIGHT-CLICK & MOBILE LONG-PRESS CONTEXT MENU ========= */}
      {/* ============================================================== */}
      {/* Requirement 1: Center Text & Text Justify (Icons only, no text) */}
      {contextMenuPos && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 bg-[#161628] border border-amber-500/50 rounded-2xl p-2.5 shadow-2xl text-xs text-white min-w-[240px] animate-fadeIn space-y-2"
          style={{
            top: Math.max(12, Math.min(contextMenuPos.y, window.innerHeight - 430)),
            left: Math.max(12, Math.min(contextMenuPos.x, window.innerWidth - 260)),
          }}
        >
          <div className="text-[10px] font-bold text-amber-400 pb-1 border-b border-white/10 flex items-center justify-between">
            <span className="flex items-center gap-1">
              <i className="fa-solid fa-pen-nib"></i>
              টেক্সট ও ফরম্যাট অপশন
            </span>
            <button
              onClick={() => setContextMenuPos(null)}
              className="text-zinc-400 hover:text-white"
            >
              &times;
            </button>
          </div>

          {/* 1. Font Size % Control */}
          <div className="bg-[#101020] p-1.5 rounded-xl border border-white/10">
            <div className="text-[10px] text-amber-400 font-bold mb-1 flex items-center gap-1">
              <i className="fa-solid fa-text-height"></i>
              ফন্ট সাইজ (%):
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleStepFontSize(-5)}
                className="w-6 h-6 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-zinc-200 flex items-center justify-center font-bold text-xs cursor-pointer"
                title="৫% কমান"
              >
                <i className="fa-solid fa-minus text-[9px]"></i>
              </button>
              <input
                type="number"
                min={25}
                max={500}
                step={5}
                value={fontSizeInput}
                onChange={(e) => handleTypeFontSize(e.target.value)}
                className="w-16 bg-[#18182b] border border-white/20 rounded-lg px-1.5 py-0.5 text-center text-xs font-mono font-bold text-white focus:outline-none focus:border-amber-400"
                placeholder="100"
              />
              <span className="text-[10px] font-mono text-amber-400 font-bold">%</span>
              <button
                type="button"
                onClick={() => handleStepFontSize(5)}
                className="w-6 h-6 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-zinc-200 flex items-center justify-center font-bold text-xs cursor-pointer"
                title="৫% বাড়ান"
              >
                <i className="fa-solid fa-plus text-[9px]"></i>
              </button>
            </div>
          </div>

          {/* 2. Line Spacing Control */}
          <div className="bg-[#101020] p-1.5 rounded-xl border border-white/10">
            <div className="text-[10px] text-amber-400 font-bold mb-1 flex items-center gap-1">
              <i className="fa-solid fa-arrows-up-down"></i>
              লাইন স্পেস (ফন্ট স্পেস):
            </div>
            <div className="flex items-center gap-1">
              <select
                value={lineSpacing}
                onChange={(e) => handleLineSpacingChange(parseFloat(e.target.value))}
                className="bg-[#18182b] text-white text-xs border border-white/20 rounded-lg px-2 py-1 focus:outline-none focus:border-amber-400 cursor-pointer font-bold font-mono flex-1"
              >
                <option value={1.0}>1.0 (একক)</option>
                <option value={1.2}>1.2</option>
                <option value={1.4}>1.4</option>
                <option value={1.6}>1.6 (স্বাভাবিক)</option>
                <option value={1.8}>1.8</option>
                <option value={2.0}>2.0 (দ্বিগুণ)</option>
              </select>
              <button
                type="button"
                onClick={() => handleStepLineSpacing(-0.1)}
                className="w-6 h-6 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-zinc-200 flex items-center justify-center font-bold text-xs cursor-pointer"
              >
                <i className="fa-solid fa-minus text-[8px]"></i>
              </button>
              <button
                type="button"
                onClick={() => handleStepLineSpacing(0.1)}
                className="w-6 h-6 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-zinc-200 flex items-center justify-center font-bold text-xs cursor-pointer"
              >
                <i className="fa-solid fa-plus text-[8px]"></i>
              </button>
            </div>
          </div>

          {/* Requirement 1: TEXT ALIGNMENT ROW (Center Text, Justify, Left, Right) - ICONS ONLY */}
          <div className="bg-[#101020] p-1.5 rounded-xl border border-white/10">
            <div className="text-[10px] text-amber-400 font-bold mb-1 flex items-center gap-1">
              <i className="fa-solid fa-align-left"></i>
              অ্যালাইনমেন্ট:
            </div>
            <div className="flex items-center justify-between gap-1">
              {/* Left */}
              <button
                type="button"
                onClick={() => {
                  executeFormat('justifyLeft');
                  setContextMenuPos(null);
                }}
                className="flex-1 py-1.5 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-zinc-300 flex items-center justify-center cursor-pointer transition-colors"
                title="Align Left"
              >
                <i className="fa-solid fa-align-left text-xs"></i>
              </button>

              {/* Requirement 1: Center Text - Icon only */}
              <button
                type="button"
                onClick={() => {
                  executeFormat('justifyCenter');
                  setContextMenuPos(null);
                }}
                className="flex-1 py-1.5 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-zinc-300 flex items-center justify-center cursor-pointer transition-colors"
                title="Center Text"
              >
                <i className="fa-solid fa-align-center text-xs"></i>
              </button>

              {/* Right */}
              <button
                type="button"
                onClick={() => {
                  executeFormat('justifyRight');
                  setContextMenuPos(null);
                }}
                className="flex-1 py-1.5 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-zinc-300 flex items-center justify-center cursor-pointer transition-colors"
                title="Align Right"
              >
                <i className="fa-solid fa-align-right text-xs"></i>
              </button>

              {/* Requirement 1: Text Justify - Icon only */}
              <button
                type="button"
                onClick={() => {
                  executeFormat('justifyFull');
                  setContextMenuPos(null);
                }}
                className="flex-1 py-1.5 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-zinc-300 flex items-center justify-center cursor-pointer transition-colors"
                title="Text Justify"
              >
                <i className="fa-solid fa-align-justify text-xs"></i>
              </button>
            </div>
          </div>

          {/* 3. Font Color Palette */}
          <div className="bg-[#101020] p-1.5 rounded-xl border border-white/10">
            <div className="text-[10px] text-amber-400 font-bold mb-1 flex items-center gap-1">
              <i className="fa-solid fa-brush"></i>
              ফন্ট কালার:
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {FONT_COLOR_PALETTE.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => {
                    handleColorChange(c.value);
                  }}
                  className={`w-5 h-5 rounded-full ${c.bg} border-2 ${
                    selectedTextColor === c.value ? 'border-amber-400 scale-125' : 'border-white/20'
                  } hover:scale-125 transition-transform cursor-pointer`}
                  title={`${c.name} টেক্সট কালার`}
                />
              ))}
              <input
                type="color"
                value={selectedTextColor}
                onChange={(e) => handleColorChange(e.target.value)}
                className="w-5 h-5 rounded-full cursor-pointer bg-transparent border-0 p-0"
                title="পছন্দমতো রঙ বেছে নিন"
              />
            </div>
          </div>

          {/* 4. Bold and Quick Formatting */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                executeFormat('bold');
                setContextMenuPos(null);
              }}
              className="flex-1 px-2 py-1.5 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              <i className="fa-solid fa-bold text-xs"></i>
              <span>বোল্ড (Bold)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                executeFormat('underline');
                setContextMenuPos(null);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black underline flex items-center justify-center cursor-pointer transition-colors"
              title="আন্ডারলাইন"
            >
              <i className="fa-solid fa-underline text-xs"></i>
            </button>
            <button
              type="button"
              onClick={() => {
                executeFormat('removeFormat');
                setContextMenuPos(null);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#222238] hover:bg-red-500 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              title="ফরম্যাট মুছে স্বাভাবিক করুন"
            >
              <i className="fa-solid fa-eraser text-xs"></i>
            </button>
          </div>

          {/* Background Color Palette Option inside Context Menu */}
          <div className="bg-[#101020] p-1.5 rounded-xl border border-white/10">
            <div className="text-[10px] text-amber-400 font-bold mb-1 flex items-center gap-1">
              <i className="fa-solid fa-palette"></i>
              <span>নোটপ্যাড ব্যাকগ্রাউন্ড কালার:</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap justify-center">
              {BG_COLOR_PALETTE.map((bg) => (
                <button
                  key={bg.value}
                  type="button"
                  onClick={() => handleSheetBgColorChange(bg.value)}
                  className={`w-5 h-5 rounded-full border-2 ${bg.border} ${
                    sheetBgColor === bg.value ? 'scale-125 ring-2 ring-amber-400 shadow-md' : 'opacity-70 hover:opacity-100'
                  } transition-all cursor-pointer`}
                  style={{ backgroundColor: bg.value }}
                  title={`${bg.name} ব্যাকগ্রাউন্ড`}
                />
              ))}
              <input
                type="color"
                value={sheetBgColor}
                onChange={(e) => handleSheetBgColorChange(e.target.value)}
                className="w-5 h-5 rounded-full cursor-pointer bg-transparent border-0 p-0"
                title="পছন্দমতো ব্যাকগ্রাউন্ড কালার নির্বাচন করুন"
              />
            </div>
          </div>

          <div className="h-px bg-white/10 my-1"></div>

          {/* Paste Text Option inside Context Menu */}
          <button
            type="button"
            onClick={handlePasteFromMenu}
            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-emerald-500 hover:text-black flex items-center gap-2 cursor-pointer transition-colors font-bold text-emerald-300"
          >
            <i className="fa-solid fa-paste text-emerald-400"></i>
            <span>লেখা পেস্ট করুন</span>
          </button>

          {/* Copy All Text Option inside Context Menu */}
          <button
            type="button"
            onClick={() => {
              handleCopyNote();
              setContextMenuPos(null);
            }}
            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-amber-500 hover:text-black flex items-center gap-2 cursor-pointer transition-colors font-bold text-amber-300"
          >
            <i className="fa-solid fa-copy text-amber-400"></i>
            <span>সব টেক্সট কপি করুন</span>
          </button>

          {/* Add Image Options */}
          <button
            type="button"
            onClick={() => {
              fileInputRef.current?.click();
              setContextMenuPos(null);
            }}
            className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-amber-500 hover:text-black flex items-center gap-2 cursor-pointer transition-colors"
          >
            <i className="fa-solid fa-cloud-arrow-up text-amber-400"></i>
            <span>ডিভাইস থেকে ছবি আপলোড</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowAddImageModal(true);
              setContextMenuPos(null);
            }}
            className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-amber-500 hover:text-black flex items-center gap-2 cursor-pointer transition-colors"
          >
            <i className="fa-solid fa-link text-cyan-400"></i>
            <span>লিংক দিয়ে ছবি যোগ</span>
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* ===================== ADD IMAGE MODAL ======================== */}
      {/* ============================================================== */}
      {showAddImageModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn"
          onClick={() => setShowAddImageModal(false)}
        >
          <div
            className="bg-[#1b1b2d] border border-amber-500/40 rounded-3xl p-5 max-w-md w-full shadow-2xl relative space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-image text-amber-400"></i>
                <span>নোটপ্যাডে ছবি যোগ করুন</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddImageModal(false)}
                className="text-zinc-400 hover:text-white text-lg cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Option A: Upload from Device */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-amber-300">
                ১. ডিভাইস থেকে ছবি আপলোড করুন:
              </label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-white/20 hover:border-amber-400 rounded-2xl p-4 bg-[#141424] cursor-pointer transition-colors text-center">
                <i className="fa-solid fa-cloud-arrow-up text-2xl text-amber-400 mb-1"></i>
                <span className="text-xs font-medium text-zinc-200">ছবি নির্বাচন করুন (JPG / PNG)</span>
                <span className="text-[10px] text-zinc-500 mt-0.5">সর্বোচ্চ ৮ মেগাবাইট</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center gap-2 text-zinc-500 text-xs">
              <div className="flex-1 h-px bg-white/10"></div>
              <span>অথবা</span>
              <div className="flex-1 h-px bg-white/10"></div>
            </div>

            {/* Option B: Enter Image Link */}
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-amber-300 block mb-1">
                  ২. ছবির ইন্টারনেট বা গুগল ড্রাইভ লিংক:
                </label>
                <input
                  type="text"
                  placeholder="https://... বা গুগল ড্রাইভ ইমেজ লিংক"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  className="w-full bg-[#141424] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddImageModal(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-zinc-300 hover:bg-white/5 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={() => handleAddImage(newImageUrl)}
                  disabled={!newImageUrl.trim()}
                  className="bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md"
                >
                  ছবি যুক্ত করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ============== PASTE TEXT FALLBACK MODAL ===================== */}
      {/* ============================================================== */}
      {showPasteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn"
          onClick={() => setShowPasteModal(false)}
        >
          <div
            className="bg-[#1b1b2d] border border-emerald-500/40 rounded-3xl p-5 max-w-md w-full shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-paste text-emerald-400"></i>
                <span>এখানে লেখা পেস্ট করুন</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="text-zinc-400 hover:text-white text-lg cursor-pointer"
              >
                &times;
              </button>
            </div>
            <textarea
              autoFocus
              rows={5}
              value={pasteTextDraft}
              onChange={(e) => setPasteTextDraft(e.target.value)}
              placeholder="আপনার কপি করা লেখাটি এখানে পেস্ট করুন (Ctrl+V / চেপে ধরে Paste)..."
              className="w-full bg-[#121222] border border-white/15 rounded-xl p-3 text-xs text-white focus:border-emerald-400 outline-none resize-y"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-zinc-300 hover:bg-white/5 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={!pasteTextDraft}
                onClick={() => {
                  const textToInsert = pasteTextDraft;
                  setShowPasteModal(false);
                  setPasteTextDraft('');
                  setTimeout(() => insertTextAtSavedCursor(textToInsert), 20);
                }}
                className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md"
              >
                পেস্ট করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Dialog Modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setConfirmAction(null)}
        >
          <div
            className="bg-[#1b1b2d] border border-red-500/40 rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-2xl text-amber-400">
              <i className="fa-solid fa-circle-question"></i>
            </div>
            <p className="text-xs sm:text-sm text-white font-semibold leading-relaxed">
              {confirmAction.message}
            </p>
            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-300 bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  void fn();
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-500 cursor-pointer"
              >
                নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      )}
      </div>

      {(activeSubTab === 'bill' || activeSubTab === 'receipt') && (
        <React.Suspense
          fallback={
            <div className="py-10 text-center text-xs text-zinc-400">লোড হচ্ছে...</div>
          }
        >
          {activeSubTab === 'bill' && <KhosraBillView onNotify={triggerToast} />}
          {activeSubTab === 'receipt' && <KhosraMoneyReceiptView />}
        </React.Suspense>
      )}
    </div>
  );
};
