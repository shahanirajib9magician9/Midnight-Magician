import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  compressReceiptImageFile,
  getReceiptImageCandidates,
  inlineImageFromCandidates,
  toAppAssetUrl,
  toBanglaDigits,
} from '../utils/moneyReceiptUtils';

interface PortfolioProject {
  id: string;
  title: string;
  category: string;
  venue: string;
  year: string;
  description: string;
  imageUrl: string;
}

interface PortfolioState {
  artistName: string;
  headline: string;
  bio: string;
  avatarUrl: string;
  experienceYears: string;
  totalShows: string;
  corporateClients: string;
  phone: string;
  email: string;
  website: string;
  skills: string[];
  projects: PortfolioProject[];
}

const PORTFOLIO_STORAGE_KEY = 'raj_midnight_portfolio_v1';
const SHEET_WIDTH = 794;

function createDefaultPortfolio(): PortfolioState {
  return {
    artistName: 'শাহানী রাজীব (Shahani Rajib)',
    headline: 'ম্যাজিশিয়ান, মেন্টালিস্ট ও স্টেজ ইলিউশনিস্ট — Midnight Magician',
    bio: 'দীর্ঘ এক দশকেরও বেশি সময় ধরে স্টেজ ম্যাজিক, ক্লোজ-আপ ম্যাজিক, কর্পোরেট ইভেন্ট এবং সাইকোলজিক্যাল মেন্টালিজম পারফরম্যান্সের মাধ্যমে দেশ-বিদেশের হাজারো দর্শককে মুগ্ধ করে আসছেন। প্রতিটি শো-তে আধুনিক উপস্থাপনা, দর্শকদের সরাসরি অংশগ্রহণ এবং চমকপ্রদ ইলিউশনের সমন্বয় ঘটানো হয়।',
    avatarUrl: toAppAssetUrl('/assets/aistudio/Raj.T_eaa2791c.png'),
    experienceYears: '১২+ বছর',
    totalShows: '৮৫০+ শো',
    corporateClients: '১২০+ কর্পোরেট',
    phone: '+৮৮০১৯২৩-৮৬৬২৮৩',
    email: 'rajibshahani9@gmail.com',
    website: 'shahani-rajib.vercel.app',
    skills: [
      'স্টেজ ইলিউশন শো',
      'মেন্টালিজম ও মাইন্ড রিডিং',
      'ক্লোজ-আপ ও টেবিল ম্যাজিক',
      'কর্পোরেট ও ব্র্যান্ড লঞ্চ',
      'জন্মদিন ও পারিবারিক উৎসব',
      'টেলিভিশন ও কালচারাল প্রোগ্রাম',
    ],
    projects: [
      {
        id: 'pf-1',
        title: 'গ্র্যান্ড স্টেজ ইলিউশন ও মেন্টালিজম নাইট',
        category: 'কর্পোরেট শো',
        venue: 'বসুন্ধরা কনভেনশন সিটি, ঢাকা',
        year: '২০২৫',
        description:
          'কর্পোরেট বার্ষিক সম্মেলনে ৫০০+ অতিথির সামনে ৪৫ মিনিটের বিশেষ মেন্টালিজম ও লেভিটেশন ইলিউশন পারফরম্যান্স।',
        imageUrl: toAppAssetUrl('/assets/aistudio/Front_Side_dccf32d6.png'),
      },
      {
        id: 'pf-2',
        title: 'টেলিপ্যাথিক স্কেচবুক ও মাইন্ড রিডিং সেশন',
        category: 'মেন্টালিজম',
        venue: 'ঢাকা ক্লাব ও আর্মি গলফ গার্ডেন',
        year: '২০২৫',
        description:
          'দর্শকদের চিন্তা ও আঁকা ছবির লাইভ প্রেডিকশন এবং ইন্টারঅ্যাক্টিভ কার্ড মেন্টালিজম পরিবেশনা।',
        imageUrl: toAppAssetUrl('/assets/aistudio/Telepathic_Front_Cover_7f6d59ac.jpg'),
      },
      {
        id: 'pf-3',
        title: 'মিডনাইট ম্যাজিশিয়ান সিগনেচার ওয়ার্কশপ ও শো',
        category: 'স্টেজ ম্যাজিক',
        venue: 'বাংলাদেশ শিল্পকলা একাডেমি',
        year: '২০২৪',
        description:
          'যাদুশিল্পের ইতিহাস, আধুনিক কার্ড ম্যানিপুলেশন এবং লাইভ স্টেজ ম্যাজিক প্রদর্শনী।',
        imageUrl: toAppAssetUrl('/assets/aistudio/Headline_Logo_41f367d1.png'),
      },
    ],
  };
}

function loadPortfolioFromStorage(): PortfolioState {
  const defaults = createDefaultPortfolio();
  try {
    const raw = localStorage.getItem(PORTFOLIO_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PortfolioState>;
    return {
      ...defaults,
      ...parsed,
      skills: Array.isArray(parsed.skills) && parsed.skills.length ? parsed.skills : defaults.skills,
      projects:
        Array.isArray(parsed.projects) && parsed.projects.length ? parsed.projects : defaults.projects,
    };
  } catch {
    return defaults;
  }
}

export const PortfolioView: React.FC = () => {
  const [state, setState] = useState<PortfolioState>(loadPortfolioFromStorage);
  const [activeCategory, setActiveCategory] = useState<string>('সকল');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isAddingProject, setIsAddingProject] = useState(false);
  const [statusMessage, setStatusMessage] = useState('অটো-সেভ চালু আছে');
  const [isExporting, setIsExporting] = useState<'png' | 'pdf' | null>(null);

  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjCategory, setNewProjCategory] = useState('কর্পোরেট শো');
  const [newProjVenue, setNewProjVenue] = useState('');
  const [newProjYear, setNewProjYear] = useState('২০২৬');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [newProjImage, setNewProjImage] = useState('');
  const [newSkillInput, setNewSkillInput] = useState('');

  const [avatarAttempt, setAvatarAttempt] = useState(0);
  const [projImgAttempts, setProjImgAttempts] = useState<Record<string, number>>({});
  const [inlinePrintMap, setInlinePrintMap] = useState<Record<string, string> | null>(null);

  const avatarFileRef = useRef<HTMLInputElement | null>(null);
  const projectFileRef = useRef<HTMLInputElement | null>(null);
  const exportSheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(PORTFOLIO_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded
    }
  }, [state]);

  useEffect(() => {
    setAvatarAttempt(0);
  }, [state.avatarUrl]);

  const avatarCandidates = useMemo(
    () => getReceiptImageCandidates(state.avatarUrl),
    [state.avatarUrl]
  );
  const resolvedAvatar = avatarCandidates[avatarAttempt] || '';

  const categories = useMemo(() => {
    const unique = Array.from(new Set(state.projects.map((p) => p.category).filter(Boolean)));
    return ['সকল', ...unique];
  }, [state.projects]);

  const filteredProjects = useMemo(() => {
    if (activeCategory === 'সকল') return state.projects;
    return state.projects.filter((p) => p.category === activeCategory);
  }, [state.projects, activeCategory]);

  const handleUploadAvatar = async (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const dataUrl = await compressReceiptImageFile(file, 640);
      setState((prev) => ({ ...prev, avatarUrl: dataUrl }));
      setStatusMessage('প্রোফাইল ছবি আপডেট হয়েছে');
    } catch {
      setStatusMessage('ছবি প্রসেস করা যায়নি');
    }
  };

  const handleUploadProjectImage = async (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const dataUrl = await compressReceiptImageFile(file, 900);
      setNewProjImage(dataUrl);
      setStatusMessage('প্রজেক্টের ছবি যুক্ত হয়েছে');
    } catch {
      setStatusMessage('ছবি প্রসেস করা যায়নি');
    }
  };

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjTitle.trim()) return;
    const newItem: PortfolioProject = {
      id: `pf-${Date.now()}`,
      title: newProjTitle.trim(),
      category: newProjCategory.trim() || 'স্টেজ ম্যাজিক',
      venue: newProjVenue.trim() || 'ঢাকা, বাংলাদেশ',
      year: toBanglaDigits(newProjYear.trim() || '২০২৬'),
      description: newProjDesc.trim(),
      imageUrl: newProjImage.trim(),
    };
    setState((prev) => ({ ...prev, projects: [newItem, ...prev.projects] }));
    setNewProjTitle('');
    setNewProjVenue('');
    setNewProjDesc('');
    setNewProjImage('');
    setIsAddingProject(false);
    setStatusMessage('নতুন শো/প্রজেক্ট পোর্টফোলিওতে যুক্ত হয়েছে');
  };

  const handleDeleteProject = (id: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
    }));
    setStatusMessage('প্রজেক্ট মুছে ফেলা হয়েছে');
  };

  const handleAddSkill = () => {
    const clean = newSkillInput.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      skills: prev.skills.includes(clean) ? prev.skills : [...prev.skills, clean],
    }));
    setNewSkillInput('');
  };

  const capturePortfolioPng = async (): Promise<{ dataUrl: string; height: number }> => {
    const map: Record<string, string> = {};
    if (state.avatarUrl.trim()) {
      map.avatar = await inlineImageFromCandidates(state.avatarUrl).catch(() => '');
    }
    await Promise.all(
      state.projects.slice(0, 6).map(async (proj) => {
        if (proj.imageUrl.trim()) {
          map[proj.id] = await inlineImageFromCandidates(proj.imageUrl).catch(() => '');
        }
      })
    );
    setInlinePrintMap(map);

    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if ('fonts' in document) {
      await document.fonts.ready.catch(() => undefined);
    }

    const node = exportSheetRef.current;
    if (!node) throw new Error('প্রিন্ট ক্যানভাস পাওয়া যায়নি');
    const actualHeight = Math.max(900, node.scrollHeight || 1100);

    try {
      const dataUrl = await toPng(node, {
        pixelRatio: 2.5,
        width: SHEET_WIDTH,
        height: actualHeight,
        cacheBust: true,
      }).catch(() =>
        toPng(node, {
          pixelRatio: 2.5,
          width: SHEET_WIDTH,
          height: actualHeight,
          skipFonts: true,
        })
      );
      return { dataUrl, height: actualHeight };
    } finally {
      setInlinePrintMap(null);
    }
  };

  const handleDownload = async (mode: 'png' | 'pdf') => {
    setIsExporting(mode);
    setStatusMessage(mode === 'png' ? 'পোর্টফোলিও PNG তৈরি হচ্ছে...' : 'পোর্টফোলিও A4 PDF তৈরি হচ্ছে...');
    try {
      const { dataUrl, height } = await capturePortfolioPng();
      if (mode === 'png') {
        const a = document.createElement('a');
        a.download = 'Midnight-Magician-Portfolio.png';
        a.href = dataUrl;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageW = 210;
        const pageH = 297;
        const margin = 8;
        const maxW = pageW - margin * 2;
        const maxH = pageH - margin * 2;
        const ratio = Math.min(maxW / SHEET_WIDTH, maxH / height);
        const wMm = SHEET_WIDTH * ratio;
        const hMm = height * ratio;
        pdf.addImage(dataUrl, 'PNG', (pageW - wMm) / 2, margin, wMm, hMm, undefined, 'FAST');
        pdf.save('Midnight-Magician-Portfolio.pdf');
      }
      setStatusMessage('ডাউনলোড সম্পন্ন হয়েছে');
    } catch {
      setStatusMessage('এক্সপোর্ট করতে সমস্যা হয়েছে');
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div
      className="space-y-4 text-zinc-100"
      style={{ fontFamily: "'Aikya', 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif" }}
    >
      <input
        ref={avatarFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUploadAvatar(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={projectFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUploadProjectImage(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Offscreen A4 Printable Portfolio Sheet */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-10000px',
          top: '0px',
          width: `${SHEET_WIDTH}px`,
          pointerEvents: 'none',
          zIndex: -1,
        }}
      >
        <div
          ref={exportSheetRef}
          style={{
            width: `${SHEET_WIDTH}px`,
            backgroundColor: '#0f172a',
            color: '#f8fafc',
            padding: '28px',
            boxSizing: 'border-box',
            fontFamily: "'Aikya', 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif",
            border: '2px solid #38bdf8',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', borderBottom: '1px solid rgba(255,255,255,0.15)', paddingBottom: '18px' }}>
            {(inlinePrintMap ? inlinePrintMap.avatar : resolvedAvatar) && (
              <img
                src={inlinePrintMap ? inlinePrintMap.avatar : resolvedAvatar}
                alt={state.artistName}
                style={{ width: '96px', height: '96px', borderRadius: '14px', objectFit: 'cover', border: '2px solid #38bdf8' }}
              />
            )}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#38bdf8' }}>{state.artistName}</div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#fde047', marginTop: '3px' }}>{state.headline}</div>
              <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '6px', lineHeight: 1.5 }}>{state.bio}</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', margin: '16px 0' }}>
            <div style={{ backgroundColor: '#1e293b', padding: '10px 14px', borderRadius: '10px' }}>
              <div style={{ fontSize: '11px', color: '#94a3b8' }}>অভিজ্ঞতা</div>
              <div style={{ fontSize: '17px', fontWeight: 800, color: '#ffffff' }}>{toBanglaDigits(state.experienceYears)}</div>
            </div>
            <div style={{ backgroundColor: '#1e293b', padding: '10px 14px', borderRadius: '10px' }}>
              <div style={{ fontSize: '11px', color: '#94a3b8' }}>মোট লাইভ শো</div>
              <div style={{ fontSize: '17px', fontWeight: 800, color: '#ffffff' }}>{toBanglaDigits(state.totalShows)}</div>
            </div>
            <div style={{ backgroundColor: '#1e293b', padding: '10px 14px', borderRadius: '10px' }}>
              <div style={{ fontSize: '11px', color: '#94a3b8' }}>কর্পোরেট ইভেন্ট</div>
              <div style={{ fontSize: '17px', fontWeight: 800, color: '#ffffff' }}>{toBanglaDigits(state.corporateClients)}</div>
            </div>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#38bdf8', marginBottom: '8px' }}>পারফরম্যান্স দক্ষতা</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '12px', color: '#e2e8f0' }}>
              {state.skills.map((s, idx) => (
                <span key={idx}>• {s}</span>
              ))}
            </div>
          </div>

          <div style={{ fontSize: '14px', fontWeight: 800, color: '#38bdf8', marginBottom: '10px' }}>উল্লেখযোগ্য শো ও প্রজেক্টসমূহ</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            {state.projects.slice(0, 6).map((proj) => {
              const pSrc = inlinePrintMap
                ? inlinePrintMap[proj.id]
                : getReceiptImageCandidates(proj.imageUrl)[0] || '';
              return (
                <div key={proj.id} style={{ backgroundColor: '#1e293b', borderRadius: '10px', padding: '12px', border: '1px solid rgba(255,255,255,0.1)' }}>
                  {pSrc && (
                    <img
                      src={pSrc}
                      alt={proj.title}
                      style={{ width: '100%', height: '120px', objectFit: 'cover', borderRadius: '8px', marginBottom: '8px' }}
                    />
                  )}
                  <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#ffffff' }}>{proj.title}</div>
                  <div style={{ fontSize: '11px', color: '#38bdf8', marginTop: '2px' }}>
                    {proj.category} · {proj.venue} · {toBanglaDigits(proj.year)}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#cbd5e1', marginTop: '5px', lineHeight: 1.45 }}>{proj.description}</div>
                </div>
              );
            })}
          </div>

          <div style={{ marginTop: '18px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.15)', fontSize: '12px', color: '#cbd5e1', display: 'flex', justifyContent: 'space-between' }}>
            <span>ফোন: {toBanglaDigits(state.phone)}</span>
            <span>ইমেইল: {state.email}</span>
            <span>ওয়েব: {state.website}</span>
          </div>
        </div>
      </div>

      {/* Top Action Header */}
      <div className="bg-[#121222] border border-sky-400/25 rounded-2xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={toAppAssetUrl('/assets/aistudio/Portf_c24ea21d.png')}
            alt="পোর্টফোলিও"
            className="w-11 h-11 object-contain shrink-0 rounded-xl bg-white/5 p-1 border border-white/10"
          />
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-sky-300 truncate">
              পোর্টফোলিও (Portfolio)
            </h2>
            <p className="text-[11px] sm:text-xs text-zinc-400">{statusMessage}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsEditingProfile((v) => !v)}
            className="px-3 py-2 rounded-xl bg-[#1b1b32] hover:bg-[#252546] border border-white/10 text-xs font-bold text-zinc-200 cursor-pointer"
          >
            <i className="fa-solid fa-pen-to-square mr-1.5 text-sky-300"></i>
            {isEditingProfile ? 'এডিট বন্ধ করুন' : 'প্রোফাইল এডিট'}
          </button>
          <button
            type="button"
            onClick={() => setIsAddingProject((v) => !v)}
            className="px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#041a29] text-xs font-extrabold cursor-pointer"
          >
            <i className="fa-solid fa-plus mr-1.5"></i>নতুন শো যোগ
          </button>
          <button
            type="button"
            disabled={isExporting !== null}
            onClick={() => handleDownload('png')}
            className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-300 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <i className={`fa-solid ${isExporting === 'png' ? 'fa-spinner fa-spin' : 'fa-image'} mr-1.5`}></i>PNG
          </button>
          <button
            type="button"
            disabled={isExporting !== null}
            onClick={() => handleDownload('pdf')}
            className="px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <i className={`fa-solid ${isExporting === 'pdf' ? 'fa-spinner fa-spin' : 'fa-file-pdf'} mr-1.5`}></i>PDF
          </button>
        </div>
      </div>

      {/* Profile Edit Drawer */}
      {isEditingProfile && (
        <div className="bg-[#121222] border border-sky-400/30 rounded-2xl p-4 space-y-3 text-xs">
          <div className="font-extrabold text-sky-300 border-b border-white/10 pb-2">
            শিল্পী ও প্রোফাইল তথ্য সম্পাদনা
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-zinc-400 mb-1 font-semibold">নাম:</label>
              <input
                type="text"
                value={state.artistName}
                onChange={(e) => setState((p) => ({ ...p, artistName: e.target.value }))}
                className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1 font-semibold">টাইটেল / পদবি:</label>
              <input
                type="text"
                value={state.headline}
                onChange={(e) => setState((p) => ({ ...p, headline: e.target.value }))}
                className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-sky-400"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-zinc-400 mb-1 font-semibold">পরিচিতি (Bio):</label>
              <textarea
                rows={3}
                value={state.bio}
                onChange={(e) => setState((p) => ({ ...p, bio: e.target.value }))}
                className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1 font-semibold">প্রোফাইল ছবি URL বা আপলোড:</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={state.avatarUrl.startsWith('data:') ? 'আপলোডকৃত ছবি' : state.avatarUrl}
                  readOnly={state.avatarUrl.startsWith('data:')}
                  onChange={(e) => setState((p) => ({ ...p, avatarUrl: e.target.value }))}
                  className="flex-1 bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => avatarFileRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-400/30 font-bold cursor-pointer"
                >
                  আপলোড
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">অভিজ্ঞতা:</label>
                <input
                  type="text"
                  value={state.experienceYears}
                  onChange={(e) => setState((p) => ({ ...p, experienceYears: e.target.value }))}
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">মোট শো:</label>
                <input
                  type="text"
                  value={state.totalShows}
                  onChange={(e) => setState((p) => ({ ...p, totalShows: e.target.value }))}
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">ক্লায়েন্ট:</label>
                <input
                  type="text"
                  value={state.corporateClients}
                  onChange={(e) => setState((p) => ({ ...p, corporateClients: e.target.value }))}
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1 font-semibold">ফোন ও ইমেইল:</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={state.phone}
                  onChange={(e) => setState((p) => ({ ...p, phone: e.target.value }))}
                  className="bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white outline-none"
                />
                <input
                  type="text"
                  value={state.email}
                  onChange={(e) => setState((p) => ({ ...p, email: e.target.value }))}
                  className="bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1 font-semibold">নতুন দক্ষতা যোগ করুন:</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSkillInput}
                  onChange={(e) => setNewSkillInput(e.target.value)}
                  placeholder="যেমন: হিপনোটিক শো..."
                  className="flex-1 bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddSkill}
                  className="px-3 py-2 rounded-xl bg-emerald-500 text-[#041f18] font-bold cursor-pointer"
                >
                  যোগ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Project Modal/Panel */}
      {isAddingProject && (
        <form
          onSubmit={handleAddProject}
          className="bg-[#121222] border border-emerald-400/30 rounded-2xl p-4 space-y-3 text-xs"
        >
          <div className="font-extrabold text-emerald-300 border-b border-white/10 pb-2">
            নতুন শো বা প্রজেক্ট পোর্টফোলিওতে যোগ করুন
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={newProjTitle}
              onChange={(e) => setNewProjTitle(e.target.value)}
              placeholder="শো বা ইভেন্টের শিরোনাম..."
              className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-emerald-400"
            />
            <input
              type="text"
              value={newProjCategory}
              onChange={(e) => setNewProjCategory(e.target.value)}
              placeholder="ক্যাটাগরি (যেমন: কর্পোরেট শো / মেন্টালিজম)"
              className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-emerald-400"
            />
            <input
              type="text"
              value={newProjVenue}
              onChange={(e) => setNewProjVenue(e.target.value)}
              placeholder="ভেন্যু বা ক্লায়েন্টের নাম..."
              className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
            />
            <input
              type="text"
              value={newProjYear}
              onChange={(e) => setNewProjYear(e.target.value)}
              placeholder="সাল (যেমন: ২০২৬)"
              className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
            />
            <div className="sm:col-span-2 flex gap-2">
              <input
                type="text"
                value={newProjImage.startsWith('data:') ? 'আপলোডকৃত ছবি' : newProjImage}
                readOnly={newProjImage.startsWith('data:')}
                onChange={(e) => setNewProjImage(e.target.value)}
                placeholder="ছবির URL / Google Drive লিংক অথবা আপলোড করুন..."
                className="flex-1 bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
              />
              <button
                type="button"
                onClick={() => projectFileRef.current?.click()}
                className="px-3 py-2 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-400/30 font-bold cursor-pointer"
              >
                ছবি আপলোড
              </button>
            </div>
            <textarea
              rows={2}
              value={newProjDesc}
              onChange={(e) => setNewProjDesc(e.target.value)}
              placeholder="শোয়ের সংক্ষিপ্ত বিবরণ..."
              className="sm:col-span-2 bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddingProject(false)}
              className="px-3 py-2 rounded-xl bg-white/5 text-zinc-300 font-bold cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-500 text-[#041f18] font-extrabold cursor-pointer"
            >
              যুক্ত করুন
            </button>
          </div>
        </form>
      )}

      {/* Split Hero Artist Profile Card + Full-Width Metrics Row */}
      <div className="bg-[#121222] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row items-stretch gap-5">
          <div className="flex-1 space-y-2.5 flex flex-col justify-center">
            <div className="text-xs font-bold text-amber-300">{state.headline}</div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              {state.artistName}
            </h3>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">{state.bio}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400 pt-1 tabular-nums">
              <span>ফোন: {toBanglaDigits(state.phone)}</span>
              <span aria-hidden="true">·</span>
              <span>ইমেইল: {state.email}</span>
              <span aria-hidden="true">·</span>
              <span>{state.website}</span>
            </div>
          </div>

          {resolvedAvatar && (
            <div className="w-full md:w-52 shrink-0 flex items-center justify-center bg-[#0d0d1a] border border-white/10 rounded-xl overflow-hidden p-2">
              <img
                src={resolvedAvatar}
                alt={state.artistName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarAttempt((a) => a + 1)}
                className="w-40 h-44 md:w-full md:h-48 object-cover rounded-lg"
              />
            </div>
          )}
        </div>

        {/* Full-Width Key Metrics & Skills Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-white/10">
          <div className="bg-[#17172b] border border-white/10 rounded-xl p-3">
            <div className="text-[11px] text-zinc-400">অভিজ্ঞতা</div>
            <div className="text-lg font-extrabold text-sky-300 tabular-nums mt-0.5">
              {toBanglaDigits(state.experienceYears)}
            </div>
          </div>
          <div className="bg-[#17172b] border border-white/10 rounded-xl p-3">
            <div className="text-[11px] text-zinc-400">মোট লাইভ পারফরম্যান্স</div>
            <div className="text-lg font-extrabold text-amber-300 tabular-nums mt-0.5">
              {toBanglaDigits(state.totalShows)}
            </div>
          </div>
          <div className="bg-[#17172b] border border-white/10 rounded-xl p-3">
            <div className="text-[11px] text-zinc-400">কর্পোরেট ও ভিআইপি ইভেন্ট</div>
            <div className="text-lg font-extrabold text-emerald-300 tabular-nums mt-0.5">
              {toBanglaDigits(state.corporateClients)}
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-300">
          <span className="font-bold text-sky-300">বিশেষত্ব:</span>
          {state.skills.map((skill, idx) => (
            <span key={idx} className="inline-flex items-center gap-1.5">
              <span>{skill}</span>
              {isEditingProfile && (
                <button
                  type="button"
                  onClick={() =>
                    setState((p) => ({ ...p, skills: p.skills.filter((_, i) => i !== idx) }))
                  }
                  className="text-red-400 hover:text-red-300 cursor-pointer"
                  aria-label="দক্ষতা মুছুন"
                >
                  ×
                </button>
              )}
              {idx < state.skills.length - 1 && !isEditingProfile && (
                <span className="text-zinc-600 ml-2" aria-hidden="true">/</span>
              )}
            </span>
          ))}
        </div>
      </div>

      {/* Category Filter Bar + Projects Grid */}
      <div className="bg-[#121222] border border-white/10 rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h3 className="text-sm sm:text-base font-extrabold text-white">
            উল্লেখযোগ্য শো ও প্রজেক্ট ({toBanglaDigits(filteredProjects.length)})
          </h3>
          <div className="flex items-center gap-1.5 flex-wrap">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  activeCategory === cat
                    ? 'bg-sky-400 text-[#041a29]'
                    : 'bg-[#1a1a2e] text-zinc-300 hover:text-white border border-white/10'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {filteredProjects.map((proj) => {
            const cands = getReceiptImageCandidates(proj.imageUrl);
            const idx = projImgAttempts[proj.id] || 0;
            const imgSrc = cands[idx] || '';
            return (
              <div
                key={proj.id}
                className="bg-[#17172b] border border-white/10 rounded-xl overflow-hidden flex flex-col"
              >
                {imgSrc ? (
                  <img
                    src={imgSrc}
                    alt={proj.title}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setProjImgAttempts((p) => ({ ...p, [proj.id]: (p[proj.id] || 0) + 1 }))
                    }
                    className="w-full h-40 object-cover bg-[#0d0d1a]"
                  />
                ) : (
                  <div className="w-full h-40 bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center px-4 text-center text-xs font-bold text-zinc-400">
                    {proj.title}
                  </div>
                )}

                <div className="p-3.5 flex-1 flex flex-col gap-1.5">
                  <div className="text-[11px] text-sky-300 font-semibold tabular-nums">
                    {proj.category} · {toBanglaDigits(proj.year)}
                  </div>
                  <h4 className="text-sm font-extrabold text-white leading-snug">{proj.title}</h4>
                  <div className="text-[11px] text-amber-300/90 font-semibold">{proj.venue}</div>
                  <p className="text-xs text-zinc-300 leading-relaxed flex-1 mt-1">
                    {proj.description}
                  </p>
                  <div className="pt-2 border-t border-white/10 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleDeleteProject(proj.id)}
                      className="text-[11px] text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      মুছুন
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
