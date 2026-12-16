import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  compressReceiptImageFile,
  formatBanglaLongDate,
  getContrastForeground,
  getReceiptImageCandidates,
  getTodayIsoDate,
  hexToRgba,
  inlineImageFromCandidates,
  isDarkColor,
  toAppAssetUrl,
  toBanglaDigits,
} from '../utils/moneyReceiptUtils';

type ProposalTab = 'info' | 'scope' | 'brand';

interface ScopeItem {
  id: string;
  title: string;
  detail: string;
}

interface BusinessProposalData {
  mainTitle: string;
  brandSubline: string;
  proposalNo: string;
  proposalDate: string;
  validUntilDate: string;
  clientName: string;
  clientCompany: string;
  clientPhone: string;
  clientAddress: string;
  eventTitle: string;
  eventVenueAndTime: string;
  overviewText: string;
  scopeItems: ScopeItem[];
  technicalRequirements: string;
  termsAndConditions: string;
  signerName: string;
  signerTitle: string;
  signerPhone: string;
  logoUrl: string;
  signatureUrl: string;
  pageBgColor: string;
  accentColor: string;
}

interface SavedBusinessProposal {
  id: string;
  savedAt: string;
  data: BusinessProposalData;
}

const DRAFT_KEY = 'raj_business_proposal_draft_v1';
const SAVED_KEY = 'raj_business_proposal_saved_v1';
const A4_WIDTH = 794;
const A4_MIN_HEIGHT = 1123;
const MAX_SAVED = 5;

function createDefaultBusinessProposal(): BusinessProposalData {
  const today = getTodayIsoDate();
  return {
    mainTitle: 'বিজনেস প্রোপোজাল (BUSINESS PROPOSAL)',
    brandSubline: 'মিডনাইট ম্যাজিশিয়ান · কর্পোরেট ইভেন্ট, স্টেজ ইলিউশন ও মেন্টালিজম পারফরম্যান্স',
    proposalNo: 'BP-২০২৬-১০১',
    proposalDate: today,
    validUntilDate: today,
    clientName: '',
    clientCompany: '',
    clientPhone: '',
    clientAddress: '',
    eventTitle: 'বার্ষিক কর্পোরেট ও গালা ডিনার ম্যাজিক শো',
    eventVenueAndTime: 'আলোচনা সাপেক্ষে নির্ধারিত তারিখ ও সময়',
    overviewText:
      'আপনাদের আসন্ন অনুষ্ঠানের অতিথিদের জন্য এক অনন্য, রোমাঞ্চকর ও দর্শক-সম্পৃক্ত ম্যাজিক ও মেন্টালিজম শোয়ের প্রস্তাবনা উপস্থাপন করা হলো। আমাদের পরিবেশনা কর্পোরেট ব্র্যান্ড ইমেজের সাথে সামঞ্জস্যপূর্ণ, শালীন এবং সর্বস্তরের অতিথিদের জন্য উপভোগ্য।',
    scopeItems: [
      {
        id: 'sc-1',
        title: 'গ্র্যান্ড স্টেজ ইলিউশন ও ওপেনিং অ্যাক্ট (২৫ মিনিট)',
        detail: 'আলো-আঁধারি আবহে দর্শনীয় ভ্যানিশিং, লেভিটেশন ও বিশেষ স্টেজ ম্যাজিক।',
      },
      {
        id: 'sc-2',
        title: 'সাইকোলজিক্যাল মেন্টালিজম ও মাইন্ড রিডিং (২০ মিনিট)',
        detail: 'অতিথিদের অংশগ্রহণে সরাসরি চিন্তাপাঠ, সংখ্যা ও কার্ড প্রেডিকশন সেগমেন্ট।',
      },
      {
        id: 'sc-3',
        title: 'ক্লোজ-আপ টেবিল ম্যাজিক (ঐচ্ছিক ওয়েলকাম সেশন)',
        detail: 'রিসেপশন বা ডিনারের আগে অতিথিদের টেবিলে ঘুরে ঘুরে ইন্টারঅ্যাক্টিভ ম্যাজিক।',
      },
    ],
    technicalRequirements:
      '• ন্যূনতম ১৬ × ১২ ফিট সমতল স্টেজ ও স্টেজের পিছনে গ্রিনরুম/প্রস্তুতি স্থান।\n• ২টি ওয়্যারলেস হ্যান্ড/হেডসেট মাইক্রোফোন এবং স্ট্যান্ডার্ড সাউন্ড সিস্টেম (USB/Bluetooth প্লেব্যাকসহ)।\n• স্টেজ ফোকাস স্পটলাইট ও সাধারণ ভেন্যু নিরাপত্তা ব্যবস্থা।',
    termsAndConditions:
      '১. ইভেন্ট নিশ্চিতকরণের জন্য ন্যূনতম ৫০% অগ্রিম প্রদান প্রযোজ্য এবং বাকি অংশ শোয়ের পূর্বে পরিশোধযোগ্য।\n২. ঢাকার বাইরের ভেন্যুতে যাতায়াত ও টিমের থাকার ব্যবস্থা আয়োজক প্রতিষ্ঠান বহন করবে।\n৩. যেকোনো তারিখ পরিবর্তনের ক্ষেত্রে অন্তত ৭ দিন পূর্বে অবহিত করতে হবে।',
    signerName: 'শাহানী রাজীব',
    signerTitle: 'লিড ম্যাজিশিয়ান ও মেন্টালিস্ট · মিডনাইট ম্যাজিশিয়ান',
    signerPhone: '+৮৮০১৯২৩-৮৬৬২৮৩',
    logoUrl: toAppAssetUrl('/assets/aistudio/Business_Proposal_dcf72ec7.png'),
    signatureUrl: '',
    pageBgColor: '#ffffff',
    accentColor: '#c2410c',
  };
}

function loadDraft(): BusinessProposalData {
  const def = createDefaultBusinessProposal();
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<BusinessProposalData>;
    return {
      ...def,
      ...parsed,
      scopeItems: Array.isArray(parsed.scopeItems) && parsed.scopeItems.length ? parsed.scopeItems : def.scopeItems,
    };
  } catch {
    return def;
  }
}

function loadSaved(): SavedBusinessProposal[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED) : [];
  } catch {
    return [];
  }
}

export const BusinessProposalView: React.FC = () => {
  const [data, setData] = useState<BusinessProposalData>(loadDraft);
  const [savedList, setSavedList] = useState<SavedBusinessProposal[]>(loadSaved);
  const [subTab, setSubTab] = useState<ProposalTab>('info');
  const [statusMessage, setStatusMessage] = useState('অটো-সেভ চালু আছে');
  const [isExporting, setIsExporting] = useState<'png' | 'pdf' | null>(null);
  const [previewScale, setPreviewScale] = useState(0.7);
  const [sheetHeight, setSheetHeight] = useState(A4_MIN_HEIGHT);

  const [logoAttempt, setLogoAttempt] = useState(0);
  const [sigAttempt, setSigAttempt] = useState(0);
  const [exportInline, setExportInline] = useState<{ logo: string; sig: string } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const logoFileRef = useRef<HTMLInputElement | null>(null);
  const sigFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota
    }
  }, [data]);

  useEffect(() => {
    setLogoAttempt(0);
  }, [data.logoUrl]);
  useEffect(() => {
    setSigAttempt(0);
  }, [data.signatureUrl]);

  const logoCandidates = useMemo(() => getReceiptImageCandidates(data.logoUrl), [data.logoUrl]);
  const sigCandidates = useMemo(() => getReceiptImageCandidates(data.signatureUrl), [data.signatureUrl]);
  const resolvedLogo = logoCandidates[logoAttempt] || '';
  const resolvedSig = sigCandidates[sigAttempt] || '';

  useEffect(() => {
    const cEl = containerRef.current;
    const sEl = innerRef.current;
    if (!cEl || !sEl) return;
    const update = () => {
      if (cEl.clientWidth > 0) {
        setPreviewScale(Number(Math.min(1, Math.max(0.28, cEl.clientWidth / A4_WIDTH)).toFixed(3)));
      }
      setSheetHeight(Math.max(A4_MIN_HEIGHT, sEl.offsetHeight));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(cEl);
    ro.observe(sEl);
    return () => ro.disconnect();
  }, [data.scopeItems.length]);

  const updateField = <K extends keyof BusinessProposalData>(key: K, val: BusinessProposalData[K]) => {
    setData((prev) => ({ ...prev, [key]: val }));
  };

  const handleUpload = async (file: File | undefined, slot: 'logo' | 'sig') => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const url = await compressReceiptImageFile(file, 700);
      updateField(slot === 'logo' ? 'logoUrl' : 'signatureUrl', url);
      setStatusMessage('ছবি আপলোড সম্পন্ন হয়েছে');
    } catch {
      setStatusMessage('ছবি প্রসেস করা যায়নি');
    }
  };

  const handleSave = () => {
    const entry: SavedBusinessProposal = {
      id: `bp-${Date.now()}`,
      savedAt: new Date().toISOString(),
      data: { ...data },
    };
    const next = [entry, ...savedList.filter((s) => s.data.proposalNo !== data.proposalNo)].slice(
      0,
      MAX_SAVED
    );
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      setSavedList(next);
      setStatusMessage(`প্রোপোজাল (${toBanglaDigits(data.proposalNo)}) সংরক্ষিত হয়েছে`);
    } catch {
      setStatusMessage('স্টোরেজ পূর্ণ — ছবি ছোট করে আবার চেষ্টা করুন');
    }
  };

  const handleDeleteSaved = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const next = savedList.filter((s) => s.id !== id);
    setSavedList(next);
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const capturePng = async () => {
    const [inlineLogo, inlineSig] = await Promise.all([
      data.logoUrl.trim() ? inlineImageFromCandidates(data.logoUrl).catch(() => '') : Promise.resolve(''),
      data.signatureUrl.trim()
        ? inlineImageFromCandidates(data.signatureUrl).catch(() => '')
        : Promise.resolve(''),
    ]);
    setExportInline({ logo: inlineLogo, sig: inlineSig });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if ('fonts' in document) await document.fonts.ready.catch(() => undefined);

    const node = exportRef.current;
    if (!node) throw new Error('ক্যানভাস পাওয়া যায়নি');
    const h = Math.max(A4_MIN_HEIGHT, node.scrollHeight || A4_MIN_HEIGHT);
    try {
      const dataUrl = await toPng(node, { pixelRatio: 2.5, width: A4_WIDTH, height: h, cacheBust: true }).catch(() =>
        toPng(node, { pixelRatio: 2.5, width: A4_WIDTH, height: h, skipFonts: true })
      );
      return { dataUrl, height: h };
    } finally {
      setExportInline(null);
    }
  };

  const handleExport = async (mode: 'png' | 'pdf') => {
    setIsExporting(mode);
    setStatusMessage(mode === 'png' ? 'PNG তৈরি হচ্ছে...' : 'A4 PDF তৈরি হচ্ছে...');
    try {
      const { dataUrl, height } = await capturePng();
      const safeNo = (data.proposalNo || 'proposal').replace(/[^a-zA-Z0-9_-]/g, '-');
      if (mode === 'png') {
        const a = document.createElement('a');
        a.download = `Business-Proposal-${safeNo}.png`;
        a.href = dataUrl;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const maxW = 200;
        const maxH = 287;
        const ratio = Math.min(maxW / A4_WIDTH, maxH / height);
        const wMm = A4_WIDTH * ratio;
        const hMm = height * ratio;
        pdf.addImage(dataUrl, 'PNG', (210 - wMm) / 2, 5, wMm, hMm, undefined, 'FAST');
        pdf.save(`Business-Proposal-${safeNo}.pdf`);
      }
      setStatusMessage('এক্সপোর্ট সম্পন্ন হয়েছে');
    } catch {
      setStatusMessage('ডাউনলোড করতে সমস্যা হয়েছে');
    } finally {
      setIsExporting(null);
    }
  };

  const darkSheet = isDarkColor(data.pageBgColor);
  const sheetText = darkSheet ? '#f8fafc' : '#0f172a';
  const sheetMuted = darkSheet ? '#cbd5e1' : '#334155';
  const cardBg = darkSheet ? 'rgba(30, 41, 59, 0.72)' : '#f8fafc';
  const borderHairline = hexToRgba(data.accentColor, 0.35);

  const renderSheet = (logoSrc: string, sigSrc: string) => (
    <div
      style={{
        width: `${A4_WIDTH}px`,
        minHeight: `${A4_MIN_HEIGHT}px`,
        backgroundColor: data.pageBgColor,
        color: sheetText,
        border: `2px solid ${data.accentColor}`,
        borderRadius: '8px',
        padding: '28px 30px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        fontFamily: "'Aikya', 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '16px',
          paddingBottom: '14px',
          borderBottom: `2px solid ${data.accentColor}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1 }}>
          {logoSrc && (
            <img
              src={logoSrc}
              alt="লোগো"
              onError={() => setLogoAttempt((a) => a + 1)}
              style={{ width: '58px', height: '58px', objectFit: 'contain' }}
            />
          )}
          <div>
            <div style={{ fontSize: '21px', fontWeight: 800, color: data.accentColor }}>
              {data.mainTitle || 'বিজনেস প্রোপোজাল'}
            </div>
            {data.brandSubline.trim() && (
              <div style={{ fontSize: '12px', fontWeight: 600, color: sheetMuted, marginTop: '3px' }}>
                {data.brandSubline}
              </div>
            )}
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: '12.5px', lineHeight: 1.5, fontVariantNumeric: 'tabular-nums' }}>
          <div><strong>প্রোপোজাল নং:</strong> {toBanglaDigits(data.proposalNo || '—')}</div>
          <div><strong>তারিখ:</strong> {formatBanglaLongDate(data.proposalDate)}</div>
          <div><strong>মেয়াদ:</strong> {formatBanglaLongDate(data.validUntilDate)}</div>
        </div>
      </div>

      {/* Prepared For */}
      <div
        style={{
          backgroundColor: cardBg,
          border: `1px solid ${borderHairline}`,
          borderRadius: '8px',
          padding: '12px 16px',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '8px 18px',
          fontSize: '13.5px',
        }}
      >
        <div><strong>প্রাপক:</strong> {data.clientName.trim() || '—'}</div>
        <div><strong>প্রতিষ্ঠান:</strong> {data.clientCompany.trim() || '—'}</div>
        <div><strong>মোবাইল:</strong> {data.clientPhone.trim() ? toBanglaDigits(data.clientPhone.trim()) : '—'}</div>
        <div><strong>ঠিকানা:</strong> {data.clientAddress.trim() || '—'}</div>
        <div style={{ gridColumn: '1 / -1', borderTop: `1px dashed ${borderHairline}`, paddingTop: '7px', marginTop: '2px' }}>
          <strong>অনুষ্ঠানের শিরোনাম:</strong> {data.eventTitle || '—'} ·{' '}
          <span style={{ color: sheetMuted }}>{data.eventVenueAndTime}</span>
        </div>
      </div>

      {/* Overview */}
      <div>
        <div style={{ fontSize: '15px', fontWeight: 800, color: data.accentColor, marginBottom: '6px' }}>
          ১. প্রস্তাবনার সারসংক্ষেপ
        </div>
        <div style={{ fontSize: '13.5px', lineHeight: 1.65, color: sheetMuted, whiteSpace: 'pre-wrap' }}>
          {data.overviewText}
        </div>
      </div>

      {/* Performance Scope */}
      <div>
        <div style={{ fontSize: '15px', fontWeight: 800, color: data.accentColor, marginBottom: '8px' }}>
          ২. পারফরম্যান্স প্যাকেজ ও সেবাসমূহ
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {data.scopeItems.map((item, idx) => (
            <div
              key={item.id}
              style={{
                backgroundColor: cardBg,
                border: `1px solid ${borderHairline}`,
                borderRadius: '8px',
                padding: '10px 14px',
              }}
            >
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: sheetText }}>
                {toBanglaDigits(idx + 1)}. {item.title || 'সেবা'}
              </div>
              {item.detail.trim() && (
                <div style={{ fontSize: '12.5px', color: sheetMuted, marginTop: '3px', lineHeight: 1.5 }}>
                  {item.detail}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Technical Requirements */}
      {data.technicalRequirements.trim() && (
        <div>
          <div style={{ fontSize: '15px', fontWeight: 800, color: data.accentColor, marginBottom: '6px' }}>
            ৩. মঞ্চ ও টেকনিক্যাল চাহিদা
          </div>
          <div style={{ fontSize: '13px', lineHeight: 1.6, color: sheetMuted, whiteSpace: 'pre-wrap' }}>
            {toBanglaDigits(data.technicalRequirements)}
          </div>
        </div>
      )}

      {/* Terms */}
      {data.termsAndConditions.trim() && (
        <div>
          <div style={{ fontSize: '15px', fontWeight: 800, color: data.accentColor, marginBottom: '6px' }}>
            ৪. সাধারণ শর্তাবলী ও সম্মতি
          </div>
          <div style={{ fontSize: '13px', lineHeight: 1.6, color: sheetMuted, whiteSpace: 'pre-wrap' }}>
            {toBanglaDigits(data.termsAndConditions)}
          </div>
        </div>
      )}

      {/* Signatory */}
      <div
        style={{
          marginTop: 'auto',
          paddingTop: '14px',
          borderTop: `1px solid ${borderHairline}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
        }}
      >
        <div style={{ fontSize: '12px', color: sheetMuted }}>
          <div><strong>বিনীত প্রস্তাবক</strong></div>
          <div>যোগাযোগ: {toBanglaDigits(data.signerPhone)}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          {sigSrc && (
            <img
              src={sigSrc}
              alt="স্বাক্ষর"
              onError={() => setSigAttempt((a) => a + 1)}
              style={{ maxHeight: '44px', maxWidth: '150px', objectFit: 'contain', marginLeft: 'auto', marginBottom: '4px' }}
            />
          )}
          <div style={{ borderTop: `1.5px solid ${data.accentColor}`, paddingTop: '4px', minWidth: '180px' }}>
            <div style={{ fontSize: '14px', fontWeight: 800 }}>{data.signerName}</div>
            <div style={{ fontSize: '12px', color: sheetMuted }}>{data.signerTitle}</div>
          </div>
        </div>
      </div>

      {/* Bottom Accent Strip */}
      <div
        style={{
          backgroundColor: data.accentColor,
          color: getContrastForeground(data.accentColor),
          padding: '8px 14px',
          borderRadius: '6px',
          textAlign: 'center',
          fontSize: '12.5px',
          fontWeight: 700,
        }}
      >
        আপনার অনুষ্ঠানকে স্মরণীয় করে রাখতে আমাদের সাথে থাকার জন্য ধন্যবাদ।
      </div>
    </div>
  );

  return (
    <div
      className="space-y-4 text-zinc-100"
      style={{ fontFamily: "'Aikya', 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif" }}
    >
      <input
        ref={logoFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUpload(e.target.files?.[0], 'logo');
          e.target.value = '';
        }}
      />
      <input
        ref={sigFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUpload(e.target.files?.[0], 'sig');
          e.target.value = '';
        }}
      />

      <div aria-hidden="true" style={{ position: 'fixed', left: '-10000px', top: '0px', width: `${A4_WIDTH}px`, pointerEvents: 'none', zIndex: -1 }}>
        <div ref={exportRef} style={{ width: `${A4_WIDTH}px` }}>
          {renderSheet(exportInline ? exportInline.logo : resolvedLogo, exportInline ? exportInline.sig : resolvedSig)}
        </div>
      </div>

      {/* Top Bar */}
      <div className="bg-[#121222] border border-orange-400/25 rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={toAppAssetUrl('/assets/aistudio/Business_Proposal_dcf72ec7.png')}
              alt="বিজনেস প্রোপোজাল"
              className="w-11 h-11 object-contain shrink-0 rounded-xl bg-white/5 p-1 border border-white/10"
            />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-orange-300 truncate">
                বিজনেস প্রোপোজাল (Business Proposal)
              </h2>
              <p className="text-[11px] sm:text-xs text-zinc-400">{statusMessage}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="bg-emerald-500 hover:bg-emerald-400 text-[#041f18] font-extrabold px-3.5 py-2 rounded-xl text-xs cursor-pointer"
            >
              <i className="fa-solid fa-bookmark mr-1.5"></i>প্রোপোজাল সংরক্ষণ
            </button>
            <button
              type="button"
              onClick={() => {
                setData(createDefaultBusinessProposal());
                setStatusMessage('নতুন প্রোপোজাল ফর্ম তৈরি হয়েছে');
              }}
              className="bg-[#1b1b32] hover:bg-[#252544] border border-white/10 text-zinc-200 font-bold px-3 py-2 rounded-xl text-xs cursor-pointer"
            >
              রিসেট
            </button>
          </div>
        </div>

        <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-zinc-400">
            সংরক্ষিত ({toBanglaDigits(savedList.length)}/{toBanglaDigits(MAX_SAVED)}):
          </span>
          {savedList.length === 0 ? (
            <span className="text-[11px] text-zinc-500">এখনো কোনো প্রোপোজাল সংরক্ষণ করা হয়নি</span>
          ) : (
            savedList.map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  setData({ ...createDefaultBusinessProposal(), ...item.data });
                  setStatusMessage('সংরক্ষিত প্রোপোজাল লোড হয়েছে');
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setData({ ...createDefaultBusinessProposal(), ...item.data });
                }}
                className="inline-flex items-center gap-2 bg-[#1a1a2e] border border-white/15 rounded-lg pl-2.5 pr-1.5 py-1 text-[11px] cursor-pointer hover:border-orange-400/50"
              >
                <span className="font-bold text-orange-300">{toBanglaDigits(item.data.proposalNo)}</span>
                <span className="text-zinc-300 truncate max-w-[130px]">{item.data.clientCompany || item.data.clientName || 'ক্লায়েন্ট'}</span>
                <button
                  type="button"
                  onClick={(e) => handleDeleteSaved(e, item.id)}
                  className="w-5 h-5 rounded hover:bg-red-500/25 text-zinc-400 hover:text-red-300"
                  aria-label="মুছুন"
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 12-Col Grid: 5 Editor | 7 Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-5 bg-[#111120] border border-white/10 rounded-2xl overflow-hidden">
          <div className="grid grid-cols-3 gap-1 p-2 bg-[#17172b] border-b border-white/10">
            {[
              { id: 'info' as ProposalTab, label: 'তথ্য ও ক্লায়েন্ট' },
              { id: 'scope' as ProposalTab, label: 'প্যাকেজ ও শর্ত' },
              { id: 'brand' as ProposalTab, label: 'লোগো ও রঙ' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold cursor-pointer ${
                  subTab === t.id
                    ? 'bg-orange-400 text-[#111120]'
                    : 'bg-[#0e0e1b] text-zinc-300 border border-white/10'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-3.5 space-y-3 text-xs">
            {subTab === 'info' && (
              <>
                <input
                  type="text"
                  value={data.mainTitle}
                  onChange={(e) => updateField('mainTitle', e.target.value)}
                  placeholder="মূল শিরোনাম..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-orange-400"
                />
                <input
                  type="text"
                  value={data.brandSubline}
                  onChange={(e) => updateField('brandSubline', e.target.value)}
                  placeholder="ব্র্যান্ড সাব-লাইন..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={data.proposalNo}
                    onChange={(e) => updateField('proposalNo', e.target.value)}
                    placeholder="BP-2026-101"
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white outline-none"
                  />
                  <input
                    type="date"
                    value={data.proposalDate}
                    onChange={(e) => updateField('proposalDate', e.target.value)}
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-2 py-2 text-white outline-none"
                  />
                  <input
                    type="date"
                    value={data.validUntilDate}
                    onChange={(e) => updateField('validUntilDate', e.target.value)}
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-2 py-2 text-white outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={data.clientName}
                    onChange={(e) => updateField('clientName', e.target.value)}
                    placeholder="প্রাপকের নাম..."
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                  <input
                    type="text"
                    value={data.clientCompany}
                    onChange={(e) => updateField('clientCompany', e.target.value)}
                    placeholder="প্রতিষ্ঠানের নাম..."
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                  <input
                    type="text"
                    value={data.clientPhone}
                    onChange={(e) => updateField('clientPhone', e.target.value)}
                    placeholder="মোবাইল নম্বর..."
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                  <input
                    type="text"
                    value={data.clientAddress}
                    onChange={(e) => updateField('clientAddress', e.target.value)}
                    placeholder="ঠিকানা..."
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={data.eventTitle}
                  onChange={(e) => updateField('eventTitle', e.target.value)}
                  placeholder="অনুষ্ঠানের শিরোনাম..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <input
                  type="text"
                  value={data.eventVenueAndTime}
                  onChange={(e) => updateField('eventVenueAndTime', e.target.value)}
                  placeholder="ভেন্যু ও সময়..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <textarea
                  rows={3}
                  value={data.overviewText}
                  onChange={(e) => updateField('overviewText', e.target.value)}
                  placeholder="প্রস্তাবনার সারসংক্ষেপ..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
              </>
            )}

            {subTab === 'scope' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-orange-300">পারফরম্যান্স ও সেবার ধাপ</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateField('scopeItems', [
                        ...data.scopeItems,
                        { id: `sc-${Date.now()}`, title: '', detail: '' },
                      ])
                    }
                    className="px-2.5 py-1 rounded-lg bg-orange-400/20 text-orange-300 border border-orange-400/30 text-[11px] font-bold cursor-pointer"
                  >
                    + ধাপ যোগ
                  </button>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {data.scopeItems.map((sc, idx) => (
                    <div key={sc.id} className="bg-[#0d0d1a] border border-white/10 rounded-xl p-2.5 space-y-1.5">
                      <div className="flex justify-between items-center">
                        <span className="text-[11px] font-bold text-zinc-400">ধাপ {toBanglaDigits(idx + 1)}</span>
                        {data.scopeItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'scopeItems',
                                data.scopeItems.filter((x) => x.id !== sc.id)
                              )
                            }
                            className="text-red-400 text-[11px] cursor-pointer"
                          >
                            বাদ দিন
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={sc.title}
                        onChange={(e) =>
                          updateField(
                            'scopeItems',
                            data.scopeItems.map((x) => (x.id === sc.id ? { ...x, title: e.target.value } : x))
                          )
                        }
                        placeholder="সেবার শিরোনাম..."
                        className="w-full bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-white outline-none"
                      />
                      <textarea
                        rows={2}
                        value={sc.detail}
                        onChange={(e) =>
                          updateField(
                            'scopeItems',
                            data.scopeItems.map((x) => (x.id === sc.id ? { ...x, detail: e.target.value } : x))
                          )
                        }
                        placeholder="বিস্তারিত..."
                        className="w-full bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-white outline-none resize-none"
                      />
                    </div>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={data.technicalRequirements}
                  onChange={(e) => updateField('technicalRequirements', e.target.value)}
                  placeholder="মঞ্চ ও টেকনিক্যাল চাহিদা..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <textarea
                  rows={3}
                  value={data.termsAndConditions}
                  onChange={(e) => updateField('termsAndConditions', e.target.value)}
                  placeholder="শর্তাবলী..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
              </>
            )}

            {subTab === 'brand' && (
              <>
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-cyan-300">লোগো</span>
                    <button
                      type="button"
                      onClick={() => logoFileRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-200 border border-cyan-400/30 font-bold text-[11px] cursor-pointer"
                    >
                      আপলোড
                    </button>
                  </div>
                  <input
                    type="text"
                    value={data.logoUrl.startsWith('data:') ? 'আপলোডকৃত লোগো' : data.logoUrl}
                    readOnly={data.logoUrl.startsWith('data:')}
                    onChange={(e) => updateField('logoUrl', e.target.value)}
                    placeholder="Google Drive / ইমেজ URL..."
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-purple-300">স্বাক্ষরের ছবি</span>
                    <button
                      type="button"
                      onClick={() => sigFileRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-200 border border-purple-400/30 font-bold text-[11px] cursor-pointer"
                    >
                      আপলোড
                    </button>
                  </div>
                  <input
                    type="text"
                    value={data.signatureUrl.startsWith('data:') ? 'আপলোডকৃত স্বাক্ষর' : data.signatureUrl}
                    readOnly={data.signatureUrl.startsWith('data:')}
                    onChange={(e) => updateField('signatureUrl', e.target.value)}
                    placeholder="Google Drive / ইমেজ URL..."
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={data.signerName}
                    onChange={(e) => updateField('signerName', e.target.value)}
                    placeholder="স্বাক্ষরকারী..."
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                  <input
                    type="text"
                    value={data.signerPhone}
                    onChange={(e) => updateField('signerPhone', e.target.value)}
                    placeholder="ফোন..."
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={data.signerTitle}
                  onChange={(e) => updateField('signerTitle', e.target.value)}
                  placeholder="পদবি ও প্রতিষ্ঠান..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-zinc-400 mb-1">পৃষ্ঠার রঙ</label>
                    <input
                      type="color"
                      value={data.pageBgColor}
                      onChange={(e) => updateField('pageBgColor', e.target.value)}
                      className="w-full h-9 rounded-lg cursor-pointer bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1">অ্যাকসেন্ট রঙ</label>
                    <input
                      type="color"
                      value={data.accentColor}
                      onChange={(e) => updateField('accentColor', e.target.value)}
                      className="w-full h-9 rounded-lg cursor-pointer bg-transparent"
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right 7 Cols: Live A4 Preview + Download */}
        <div className="xl:col-span-7 space-y-3">
          <div className="bg-[#111120] border border-white/10 rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-extrabold text-orange-300">
                লাইভ A4 প্রোপোজাল প্রিভিউ
              </span>
              <span className="text-[11px] font-bold text-cyan-300 tabular-nums">
                স্কেল: {toBanglaDigits(Math.round(previewScale * 100))}%
              </span>
            </div>

            <div ref={containerRef} className="w-full overflow-hidden flex justify-center py-1">
              <div
                style={{
                  width: `${Math.round(A4_WIDTH * previewScale)}px`,
                  height: `${Math.round(sheetHeight * previewScale)}px`,
                  position: 'relative',
                  flexShrink: 0,
                }}
              >
                <div
                  ref={innerRef}
                  style={{
                    width: `${A4_WIDTH}px`,
                    transform: `scale(${previewScale})`,
                    transformOrigin: 'top left',
                    boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
                    borderRadius: '8px',
                  }}
                >
                  {renderSheet(resolvedLogo, resolvedSig)}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isExporting !== null}
              onClick={() => handleExport('png')}
              className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#041f18] font-extrabold px-5 py-2.5 rounded-xl text-xs sm:text-sm cursor-pointer"
            >
              <i className={`fa-solid ${isExporting === 'png' ? 'fa-spinner fa-spin' : 'fa-image'} mr-2`}></i>
              PNG ইমেজ ডাউনলোড
            </button>
            <button
              type="button"
              disabled={isExporting !== null}
              onClick={() => handleExport('pdf')}
              className="bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 text-white font-extrabold px-5 py-2.5 rounded-xl text-xs sm:text-sm cursor-pointer"
            >
              <i className={`fa-solid ${isExporting === 'pdf' ? 'fa-spinner fa-spin' : 'fa-file-pdf'} mr-2`}></i>
              A4 PDF ডাউনলোড
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
