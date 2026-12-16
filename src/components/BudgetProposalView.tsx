import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  compressReceiptImageFile,
  formatBanglaCurrencyNumber,
  formatBanglaSlashDate,
  getContrastForeground,
  getReceiptImageCandidates,
  getTodayIsoDate,
  hexToRgba,
  inlineImageFromCandidates,
  isDarkColor,
  numberToBanglaWords,
  parseAmountNumber,
  toAppAssetUrl,
  toBanglaDigits,
} from '../utils/moneyReceiptUtils';

type BudgetTab = 'info' | 'rows' | 'brand';

interface BudgetRow {
  id: string;
  title: string;
  unit: string;
  qty: string;
  rate: string;
}

interface BudgetProposalData {
  mainTitle: string;
  brandSubline: string;
  budgetNo: string;
  budgetDate: string;
  clientName: string;
  clientCompany: string;
  clientPhone: string;
  eventTitle: string;
  rows: BudgetRow[];
  discountAmount: string;
  advancePercent: string;
  paymentScheduleNote: string;
  notesText: string;
  signerName: string;
  signerTitle: string;
  logoUrl: string;
  signatureUrl: string;
  pageBgColor: string;
  accentColor: string;
}

interface SavedBudgetProposal {
  id: string;
  savedAt: string;
  data: BudgetProposalData;
}

const DRAFT_KEY = 'raj_budget_proposal_draft_v1';
const SAVED_KEY = 'raj_budget_proposal_saved_v1';
const A4_WIDTH = 794;
const A4_MIN_HEIGHT = 1123;
const MAX_SAVED = 5;

function createDefaultBudgetProposal(): BudgetProposalData {
  return {
    mainTitle: 'বাজেট প্রোপোজাল (BUDGET PROPOSAL)',
    brandSubline: 'মিডনাইট ম্যাজিশিয়ান · ইভেন্ট ও ম্যাজিক শো প্রাক্কলিত ব্যয় বিবরণী',
    budgetNo: 'BG-২০২৬-২০১',
    budgetDate: getTodayIsoDate(),
    clientName: '',
    clientCompany: '',
    clientPhone: '',
    eventTitle: 'গ্র্যান্ড স্টেজ ম্যাজিক ও মেন্টালিজম ইভেন্ট',
    rows: [
      { id: 'br-1', title: 'মূল ম্যাজিশিয়ান পারফরম্যান্স ফি (স্টেজ ও মেন্টালিজম)', unit: 'সেশন', qty: '1', rate: '18000' },
      { id: 'br-2', title: 'বিশেষ স্টেজ প্রপস ও ইলিউশন ইকুইপমেন্ট সেটআপ', unit: 'সেট', qty: '1', rate: '5000' },
      { id: 'br-3', title: 'সাউন্ড সাপোর্ট ও ব্যাকস্টেজ টেকনিক্যাল সহায়তা', unit: 'টিম', qty: '1', rate: '3500' },
      { id: 'br-4', title: 'যাতায়াত ও প্রপস পরিবহন খরচ', unit: 'ইভেন্ট', qty: '1', rate: '2500' },
    ],
    discountAmount: '0',
    advancePercent: '50',
    paymentScheduleNote: 'বুকিং নিশ্চিত করার সময় ৫০% অগ্রিম এবং অনুষ্ঠানের পূর্বে বাকি ৫০% পরিশোধযোগ্য।',
    notesText:
      '• প্রদর্শিত বাজেটটি প্রাক্কলিত হিসাব—অনুষ্ঠানের পরিসর বা সময় অনুযায়ী কমবেশি হতে পারে।\n• কর্পোরেট ভ্যাট বা বিশেষ টেকনিক্যাল চাহিদা যুক্ত হলে তা আলাদাভাবে আলোচনা সাপেক্ষে নির্ধারিত হবে।',
    signerName: 'শাহানী রাজীব',
    signerTitle: 'পরিচালক ও লিড ম্যাজিশিয়ান · মিডনাইট ম্যাজিশিয়ান',
    logoUrl: toAppAssetUrl('/assets/aistudio/Budget_Proposal_81e62bc8.png'),
    signatureUrl: '',
    pageBgColor: '#ffffff',
    accentColor: '#6d28d9',
  };
}

function loadDraft(): BudgetProposalData {
  const def = createDefaultBudgetProposal();
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<BudgetProposalData>;
    return {
      ...def,
      ...parsed,
      rows: Array.isArray(parsed.rows) && parsed.rows.length ? parsed.rows : def.rows,
    };
  } catch {
    return def;
  }
}

function loadSaved(): SavedBudgetProposal[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED) : [];
  } catch {
    return [];
  }
}

export const BudgetProposalView: React.FC = () => {
  const [data, setData] = useState<BudgetProposalData>(loadDraft);
  const [savedList, setSavedList] = useState<SavedBudgetProposal[]>(loadSaved);
  const [subTab, setSubTab] = useState<BudgetTab>('rows');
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

  const totals = useMemo(() => {
    const subtotal = data.rows.reduce((sum, row) => {
      const q = parseAmountNumber(row.qty) ?? 0;
      const r = parseAmountNumber(row.rate) ?? 0;
      return sum + q * r;
    }, 0);
    const discount = Math.min(subtotal, parseAmountNumber(data.discountAmount) ?? 0);
    const grandTotal = Math.max(0, subtotal - discount);
    const advPct = Math.min(100, Math.max(0, parseAmountNumber(data.advancePercent) ?? 50));
    const advanceAmount = Math.round((grandTotal * advPct) / 100);
    const remainingAmount = Math.max(0, grandTotal - advanceAmount);
    return { subtotal, discount, grandTotal, advPct, advanceAmount, remainingAmount };
  }, [data.rows, data.discountAmount, data.advancePercent]);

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
  }, [data.rows.length]);

  const updateField = <K extends keyof BudgetProposalData>(key: K, val: BudgetProposalData[K]) => {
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
    const entry: SavedBudgetProposal = {
      id: `bg-${Date.now()}`,
      savedAt: new Date().toISOString(),
      data: { ...data },
    };
    const next = [entry, ...savedList.filter((s) => s.data.budgetNo !== data.budgetNo)].slice(
      0,
      MAX_SAVED
    );
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      setSavedList(next);
      setStatusMessage(`বাজেট (${toBanglaDigits(data.budgetNo)}) সংরক্ষিত হয়েছে`);
    } catch {
      setStatusMessage('স্টোরেজ পূর্ণ — ছবি ছোট করে চেষ্টা করুন');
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
      const safeNo = (data.budgetNo || 'budget').replace(/[^a-zA-Z0-9_-]/g, '-');
      if (mode === 'png') {
        const a = document.createElement('a');
        a.download = `Budget-Proposal-${safeNo}.png`;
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
        pdf.save(`Budget-Proposal-${safeNo}.pdf`);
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
        gap: '15px',
        fontFamily: "'Aikya', 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
          paddingBottom: '12px',
          borderBottom: `2px solid ${data.accentColor}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
          {logoSrc && (
            <img
              src={logoSrc}
              alt="লোগো"
              onError={() => setLogoAttempt((a) => a + 1)}
              style={{ width: '56px', height: '56px', objectFit: 'contain' }}
            />
          )}
          <div>
            <div style={{ fontSize: '21px', fontWeight: 800, color: data.accentColor }}>
              {data.mainTitle || 'বাজেট প্রোপোজাল'}
            </div>
            {data.brandSubline.trim() && (
              <div style={{ fontSize: '12px', fontWeight: 600, color: sheetMuted, marginTop: '2px' }}>
                {data.brandSubline}
              </div>
            )}
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: '12.5px', lineHeight: 1.5, fontVariantNumeric: 'tabular-nums' }}>
          <div><strong>বাজেট নং:</strong> {toBanglaDigits(data.budgetNo || '—')}</div>
          <div><strong>তারিখ:</strong> {formatBanglaSlashDate(data.budgetDate)}</div>
        </div>
      </div>

      {/* Client Box */}
      <div
        style={{
          backgroundColor: cardBg,
          border: `1px solid ${borderHairline}`,
          borderRadius: '8px',
          padding: '11px 15px',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '6px 16px',
          fontSize: '13.5px',
        }}
      >
        <div><strong>প্রাপক:</strong> {data.clientName.trim() || '—'}</div>
        <div><strong>প্রতিষ্ঠান:</strong> {data.clientCompany.trim() || '—'}</div>
        <div><strong>মোবাইল:</strong> {data.clientPhone.trim() ? toBanglaDigits(data.clientPhone.trim()) : '—'}</div>
        <div><strong>ইভেন্ট:</strong> {data.eventTitle.trim() || '—'}</div>
      </div>

      {/* Budget Table */}
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
        <thead>
          <tr style={{ backgroundColor: data.accentColor, color: getContrastForeground(data.accentColor) }}>
            <th style={{ padding: '8px 6px', border: `1px solid ${data.accentColor}`, width: '48px', textAlign: 'center' }}>ক্রম</th>
            <th style={{ padding: '8px 10px', border: `1px solid ${data.accentColor}`, textAlign: 'left' }}>খাতের বিবরণ</th>
            <th style={{ padding: '8px 8px', border: `1px solid ${data.accentColor}`, width: '74px', textAlign: 'center' }}>একক</th>
            <th style={{ padding: '8px 8px', border: `1px solid ${data.accentColor}`, width: '64px', textAlign: 'center' }}>পরিমাণ</th>
            <th style={{ padding: '8px 10px', border: `1px solid ${data.accentColor}`, width: '110px', textAlign: 'right' }}>দর (৳)</th>
            <th style={{ padding: '8px 10px', border: `1px solid ${data.accentColor}`, width: '122px', textAlign: 'right' }}>মোট (৳)</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, idx) => {
            const q = parseAmountNumber(row.qty) ?? 0;
            const r = parseAmountNumber(row.rate) ?? 0;
            const lineTotal = q * r;
            return (
              <tr key={row.id}>
                <td style={{ border: `1px solid ${borderHairline}`, padding: '8px 6px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
                  {toBanglaDigits(idx + 1)}.
                </td>
                <td style={{ border: `1px solid ${borderHairline}`, padding: '8px 10px', fontWeight: 600 }}>
                  {row.title || '—'}
                </td>
                <td style={{ border: `1px solid ${borderHairline}`, padding: '8px 8px', textAlign: 'center', color: sheetMuted }}>
                  {row.unit || '—'}
                </td>
                <td style={{ border: `1px solid ${borderHairline}`, padding: '8px 8px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
                  {toBanglaDigits(q)}
                </td>
                <td style={{ border: `1px solid ${borderHairline}`, padding: '8px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {formatBanglaCurrencyNumber(String(r))} ৳
                </td>
                <td style={{ border: `1px solid ${borderHairline}`, padding: '8px 10px', textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                  {formatBanglaCurrencyNumber(String(lineTotal))} ৳
                </td>
              </tr>
            );
          })}
          <tr>
            <td colSpan={5} style={{ border: `1px solid ${borderHairline}`, padding: '8px 10px', textAlign: 'right', fontWeight: 700 }}>
              সাব-টোটাল =
            </td>
            <td style={{ border: `1px solid ${borderHairline}`, padding: '8px 10px', textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {formatBanglaCurrencyNumber(String(totals.subtotal))} ৳
            </td>
          </tr>
          {totals.discount > 0 && (
            <tr>
              <td colSpan={5} style={{ border: `1px solid ${borderHairline}`, padding: '8px 10px', textAlign: 'right', fontWeight: 700 }}>
                বিশেষ ছাড় / ডিসকাউন্ট (−) =
              </td>
              <td style={{ border: `1px solid ${borderHairline}`, padding: '8px 10px', textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                {formatBanglaCurrencyNumber(String(totals.discount))} ৳
              </td>
            </tr>
          )}
          <tr style={{ backgroundColor: cardBg }}>
            <td colSpan={5} style={{ border: `1px solid ${borderHairline}`, padding: '10px', textAlign: 'right', fontWeight: 800, fontSize: '15px' }}>
              সর্বমোট প্রাক্কলিত বাজেট =
            </td>
            <td style={{ border: `1px solid ${borderHairline}`, padding: '10px', textAlign: 'right', fontWeight: 800, fontSize: '16px', color: data.accentColor, fontVariantNumeric: 'tabular-nums' }}>
              {formatBanglaCurrencyNumber(String(totals.grandTotal))} ৳
            </td>
          </tr>
        </tbody>
      </table>

      {/* In Words */}
      <div
        style={{
          padding: '9px 14px',
          backgroundColor: cardBg,
          border: `1px dashed ${borderHairline}`,
          borderRadius: '8px',
          fontSize: '14px',
          fontStyle: 'italic',
        }}
      >
        <strong>কথায়: </strong>
        <span>{numberToBanglaWords(totals.grandTotal) || 'শূন্য টাকা মাত্র'}</span>
      </div>

      {/* Advance vs Remaining */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '12px',
          fontSize: '13px',
        }}
      >
        <div style={{ backgroundColor: cardBg, border: `1px solid ${borderHairline}`, borderRadius: '8px', padding: '10px 14px' }}>
          <div style={{ color: sheetMuted }}>অগ্রিম বুকিং ({toBanglaDigits(totals.advPct)}%)</div>
          <div style={{ fontSize: '16px', fontWeight: 800, color: data.accentColor, fontVariantNumeric: 'tabular-nums' }}>
            {formatBanglaCurrencyNumber(String(totals.advanceAmount))} ৳
          </div>
        </div>
        <div style={{ backgroundColor: cardBg, border: `1px solid ${borderHairline}`, borderRadius: '8px', padding: '10px 14px' }}>
          <div style={{ color: sheetMuted }}>বকেয়া (অনুষ্ঠানের পূর্বে)</div>
          <div style={{ fontSize: '16px', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
            {formatBanglaCurrencyNumber(String(totals.remainingAmount))} ৳
          </div>
        </div>
      </div>

      {/* Payment & Notes */}
      <div style={{ fontSize: '12.5px', lineHeight: 1.6, color: sheetMuted, whiteSpace: 'pre-wrap' }}>
        <div><strong style={{ color: sheetText }}>পেমেন্ট শর্ত:</strong> {data.paymentScheduleNote}</div>
        {data.notesText.trim() && <div style={{ marginTop: '6px' }}>{toBanglaDigits(data.notesText)}</div>}
      </div>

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
        <div style={{ fontSize: '12px', color: sheetMuted }}>বাজেট অনুমোদনের পর বুকিং নিশ্চিত হবে।</div>
        <div style={{ textAlign: 'right' }}>
          {sigSrc && (
            <img
              src={sigSrc}
              alt="স্বাক্ষর"
              onError={() => setSigAttempt((a) => a + 1)}
              style={{ maxHeight: '42px', maxWidth: '145px', objectFit: 'contain', marginLeft: 'auto', marginBottom: '4px' }}
            />
          )}
          <div style={{ borderTop: `1.5px solid ${data.accentColor}`, paddingTop: '4px', minWidth: '175px' }}>
            <div style={{ fontSize: '14px', fontWeight: 800 }}>{data.signerName}</div>
            <div style={{ fontSize: '12px', color: sheetMuted }}>{data.signerTitle}</div>
          </div>
        </div>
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

      {/* Top Header */}
      <div className="bg-[#121222] border border-violet-400/25 rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={toAppAssetUrl('/assets/aistudio/Budget_Proposal_81e62bc8.png')}
              alt="বাজেট প্রোপোজাল"
              className="w-11 h-11 object-contain shrink-0 rounded-xl bg-white/5 p-1 border border-white/10"
            />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-violet-300 truncate">
                বাজেট প্রোপোজাল (Budget Proposal)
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
              <i className="fa-solid fa-bookmark mr-1.5"></i>বাজেট সংরক্ষণ
            </button>
            <button
              type="button"
              onClick={() => {
                setData(createDefaultBudgetProposal());
                setStatusMessage('নতুন বাজেট ফর্ম তৈরি হয়েছে');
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
            <span className="text-[11px] text-zinc-500">এখনো কোনো বাজেট সংরক্ষণ করা হয়নি</span>
          ) : (
            savedList.map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  setData({ ...createDefaultBudgetProposal(), ...item.data });
                  setStatusMessage('সংরক্ষিত বাজেট লোড হয়েছে');
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setData({ ...createDefaultBudgetProposal(), ...item.data });
                }}
                className="inline-flex items-center gap-2 bg-[#1a1a2e] border border-white/15 rounded-lg pl-2.5 pr-1.5 py-1 text-[11px] cursor-pointer hover:border-violet-400/50"
              >
                <span className="font-bold text-violet-300">{toBanglaDigits(item.data.budgetNo)}</span>
                <span className="text-zinc-300 truncate max-w-[130px]">{item.data.clientCompany || item.data.clientName || 'ইভেন্ট'}</span>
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

      {/* 12-Col Builder */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-5 bg-[#111120] border border-white/10 rounded-2xl overflow-hidden">
          <div className="grid grid-cols-3 gap-1 p-2 bg-[#17172b] border-b border-white/10">
            {[
              { id: 'rows' as BudgetTab, label: 'খাত ও বাজেট' },
              { id: 'info' as BudgetTab, label: 'তথ্য ও তারিখ' },
              { id: 'brand' as BudgetTab, label: 'শর্ত ও রঙ' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold cursor-pointer ${
                  subTab === t.id
                    ? 'bg-violet-400 text-[#111120]'
                    : 'bg-[#0e0e1b] text-zinc-300 border border-white/10'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-3.5 space-y-3 text-xs">
            {subTab === 'rows' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-violet-300">খাতওয়ারি হিসাব ({toBanglaDigits(data.rows.length)})</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateField('rows', [
                        ...data.rows,
                        { id: `br-${Date.now()}`, title: '', unit: 'সেট', qty: '1', rate: '' },
                      ])
                    }
                    className="px-2.5 py-1 rounded-lg bg-violet-500/20 text-violet-200 border border-violet-400/30 text-[11px] font-bold cursor-pointer"
                  >
                    + খাত যোগ
                  </button>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {data.rows.map((row, idx) => (
                    <div key={row.id} className="bg-[#0d0d1a] border border-white/10 rounded-xl p-2.5 space-y-1.5">
                      <div className="flex justify-between items-center">
                        <span className="text-[11px] font-bold text-zinc-400">খাত {toBanglaDigits(idx + 1)}</span>
                        {data.rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'rows',
                                data.rows.filter((x) => x.id !== row.id)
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
                        value={row.title}
                        onChange={(e) =>
                          updateField(
                            'rows',
                            data.rows.map((x) => (x.id === row.id ? { ...x, title: e.target.value } : x))
                          )
                        }
                        placeholder="খাতের বিবরণ..."
                        className="w-full bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-white outline-none"
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="text"
                          value={row.unit}
                          onChange={(e) =>
                            updateField(
                              'rows',
                              data.rows.map((x) => (x.id === row.id ? { ...x, unit: e.target.value } : x))
                            )
                          }
                          placeholder="একক"
                          className="bg-[#161628] border border-white/10 rounded-lg px-2 py-1.5 text-white outline-none"
                        />
                        <input
                          type="text"
                          inputMode="numeric"
                          value={row.qty}
                          onChange={(e) =>
                            updateField(
                              'rows',
                              data.rows.map((x) => (x.id === row.id ? { ...x, qty: e.target.value } : x))
                            )
                          }
                          placeholder="পরিমাণ"
                          className="bg-[#161628] border border-white/10 rounded-lg px-2 py-1.5 text-white tabular-nums outline-none"
                        />
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.rate}
                          onChange={(e) =>
                            updateField(
                              'rows',
                              data.rows.map((x) => (x.id === row.id ? { ...x, rate: e.target.value } : x))
                            )
                          }
                          placeholder="দর (৳)"
                          className="bg-[#161628] border border-white/10 rounded-lg px-2 py-1.5 text-emerald-300 font-bold tabular-nums outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-zinc-400 mb-1">বিশেষ ছাড় / ডিসকাউন্ট (৳)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={data.discountAmount}
                      onChange={(e) => updateField('discountAmount', e.target.value)}
                      className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white tabular-nums outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1">অগ্রিম বুকিং (%)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={data.advancePercent}
                      onChange={(e) => updateField('advancePercent', e.target.value)}
                      className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white tabular-nums outline-none"
                    />
                  </div>
                </div>

                <div className="bg-[#0d0d1a] border border-violet-400/30 rounded-xl p-3 flex justify-between items-center">
                  <span className="font-bold text-zinc-300">সর্বমোট বাজেট:</span>
                  <span className="text-base font-extrabold text-violet-300 tabular-nums">
                    {formatBanglaCurrencyNumber(String(totals.grandTotal))} ৳
                  </span>
                </div>
              </>
            )}

            {subTab === 'info' && (
              <>
                <input
                  type="text"
                  value={data.mainTitle}
                  onChange={(e) => updateField('mainTitle', e.target.value)}
                  placeholder="শিরোনাম..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <input
                  type="text"
                  value={data.brandSubline}
                  onChange={(e) => updateField('brandSubline', e.target.value)}
                  placeholder="সাব-লাইন..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={data.budgetNo}
                    onChange={(e) => updateField('budgetNo', e.target.value)}
                    placeholder="বাজেট নং"
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                  <input
                    type="date"
                    value={data.budgetDate}
                    onChange={(e) => updateField('budgetDate', e.target.value)}
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={data.clientName}
                  onChange={(e) => updateField('clientName', e.target.value)}
                  placeholder="প্রাপকের নাম..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <input
                  type="text"
                  value={data.clientCompany}
                  onChange={(e) => updateField('clientCompany', e.target.value)}
                  placeholder="প্রতিষ্ঠান..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <input
                  type="text"
                  value={data.clientPhone}
                  onChange={(e) => updateField('clientPhone', e.target.value)}
                  placeholder="মোবাইল..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <input
                  type="text"
                  value={data.eventTitle}
                  onChange={(e) => updateField('eventTitle', e.target.value)}
                  placeholder="ইভেন্টের নাম..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
              </>
            )}

            {subTab === 'brand' && (
              <>
                <textarea
                  rows={2}
                  value={data.paymentScheduleNote}
                  onChange={(e) => updateField('paymentScheduleNote', e.target.value)}
                  placeholder="পেমেন্ট শর্ত..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <textarea
                  rows={3}
                  value={data.notesText}
                  onChange={(e) => updateField('notesText', e.target.value)}
                  placeholder="অতিরিক্ত নোট..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-bold text-cyan-300">লোগো</span>
                    <button
                      type="button"
                      onClick={() => logoFileRef.current?.click()}
                      className="text-[11px] font-bold text-cyan-300 cursor-pointer"
                    >
                      আপলোড
                    </button>
                  </div>
                  <input
                    type="text"
                    value={data.logoUrl.startsWith('data:') ? 'আপলোডকৃত লোগো' : data.logoUrl}
                    readOnly={data.logoUrl.startsWith('data:')}
                    onChange={(e) => updateField('logoUrl', e.target.value)}
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-bold text-purple-300">স্বাক্ষর</span>
                    <button
                      type="button"
                      onClick={() => sigFileRef.current?.click()}
                      className="text-[11px] font-bold text-purple-300 cursor-pointer"
                    >
                      আপলোড
                    </button>
                  </div>
                  <input
                    type="text"
                    value={data.signatureUrl.startsWith('data:') ? 'আপলোডকৃত স্বাক্ষর' : data.signatureUrl}
                    readOnly={data.signatureUrl.startsWith('data:')}
                    onChange={(e) => updateField('signatureUrl', e.target.value)}
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={data.signerName}
                    onChange={(e) => updateField('signerName', e.target.value)}
                    placeholder="স্বাক্ষরকারীর নাম"
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                  <input
                    type="text"
                    value={data.signerTitle}
                    onChange={(e) => updateField('signerTitle', e.target.value)}
                    placeholder="পদবি"
                    className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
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

        {/* Right 7 Cols: Live Preview */}
        <div className="xl:col-span-7 space-y-3">
          <div className="bg-[#111120] border border-white/10 rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-extrabold text-violet-300">
                লাইভ A4 বাজেট প্রিভিউ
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
