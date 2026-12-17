import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  compressReceiptImageFile,
  formatBanglaCurrencyNumber,
  formatBanglaLongDate,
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

type EditorSubTab = 'info' | 'media' | 'theme';
type PaymentMethod = 'ক্যাশ' | 'চেক' | 'ব্যাংক / বিকাশ';

interface MoneyReceiptData {
  mainTitle: string;
  brandSubline: string;
  receiptNo: string;
  receiptDate: string;
  payerInfo: string;
  receivedAmount: string;
  dueAmount: string;
  dueStatusNote: string;
  amountInWords: string;
  paymentMethod: PaymentMethod;
  transactionId: string;
  purpose: string;
  phone: string;
  email: string;
  signatoryName: string;
  logoUrl: string;
  logoOffsetX: number;
  logoOffsetY: number;
  logoZoom: number;
  signatureUrl: string;
  signatureOffsetX: number;
  signatureOffsetY: number;
  signatureZoom: number;
  watermarkUrl: string;
  watermarkOffsetX: number;
  watermarkOffsetY: number;
  watermarkScale: number;
  watermarkOpacity: number;
  pageBgColor: string;
  accentColor: string;
  subtitleColor: string;
  summaryBoxColor: string;
  summaryBoxTransparent: boolean;
}

interface SavedReceiptItem {
  id: string;
  savedAt: string;
  data: MoneyReceiptData;
}

interface ThemePreset {
  id: string;
  name: string;
  subtitle: string;
  pageBgColor: string;
  accentColor: string;
  subtitleColor: string;
  summaryBoxColor: string;
  summaryBoxTransparent: boolean;
}

const DRAFT_STORAGE_KEY = 'raj_khosra_money_receipt_draft_v1';
const SAVED_STORAGE_KEY = 'raj_khosra_money_receipt_saved_v1';
const PREVIOUS_BILL_STORAGE_KEY = 'raj_khosra_bill_data_v1';
const RECEIPT_WIDTH = 816;
const RECEIPT_HEIGHT = 340;
const MAX_SAVED_CHIPS = 5;

const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'classic-navy',
    name: 'ক্লাসিক নেভি রিসিট',
    subtitle: 'ক্লিন সাদা ও গাঢ় নেভি',
    pageBgColor: '#ffffff',
    accentColor: '#1e3a8a',
    subtitleColor: '#475569',
    summaryBoxColor: '#eff6ff',
    summaryBoxTransparent: false,
  },
  {
    id: 'midnight-gold',
    name: 'মিডনাইট গোল্ড ভেলভেট',
    subtitle: 'ডার্ক স্লেট ও সোনালি',
    pageBgColor: '#0f172a',
    accentColor: '#f59e0b',
    subtitleColor: '#cbd5e1',
    summaryBoxColor: '#1e293b',
    summaryBoxTransparent: false,
  },
  {
    id: 'emerald-green',
    name: 'এমারেল্ড সবুজ',
    subtitle: 'সতেজ হালকা ও সবুজ',
    pageBgColor: '#f8fafc',
    accentColor: '#047857',
    subtitleColor: '#065f46',
    summaryBoxColor: '#ecfdf5',
    summaryBoxTransparent: false,
  },
  {
    id: 'royal-maroon',
    name: 'রয়্যাল মেরুন',
    subtitle: 'অভিজাত মেরুন ও ক্রিম',
    pageBgColor: '#fffafb',
    accentColor: '#881337',
    subtitleColor: '#6b7280',
    summaryBoxColor: '#fff1f2',
    summaryBoxTransparent: false,
  },
];

function createDefaultReceiptData(): MoneyReceiptData {
  return {
    mainTitle: 'মানি রিসিট (MONEY RECEIPT)',
    brandSubline: 'মিডনাইট ম্যাজিশিয়ান — প্রফেশনাল ম্যাজিক শো ও ইভেন্ট সার্ভিস',
    receiptNo: 'MR-2026-089',
    receiptDate: getTodayIsoDate(),
    payerInfo: '',
    receivedAmount: '4000',
    dueAmount: '0',
    dueStatusNote: 'সম্পূর্ণ পরিশোধিত',
    amountInWords: 'চার হাজার টাকা মাত্র',
    paymentMethod: 'ক্যাশ',
    transactionId: '',
    purpose: 'ম্যাজিক শো বুকিং ও স্টেজ পারফরম্যান্স বাবদ',
    phone: '+৮৮০১৯২৩-৮৬৬২৮৩',
    email: '',
    signatoryName: 'রাজীব শাহানী',
    logoUrl: toAppAssetUrl('/assets/aistudio/22222222222222222_5f0d6cdf.png'),
    logoOffsetX: 0,
    logoOffsetY: 0,
    logoZoom: 100,
    signatureUrl: '',
    signatureOffsetX: 0,
    signatureOffsetY: 0,
    signatureZoom: 100,
    watermarkUrl: '',
    watermarkOffsetX: 0,
    watermarkOffsetY: 0,
    watermarkScale: 55,
    watermarkOpacity: 10,
    pageBgColor: '#ffffff',
    accentColor: '#1e3a8a',
    subtitleColor: '#475569',
    summaryBoxColor: '#eff6ff',
    summaryBoxTransparent: false,
  };
}

function loadDraftFromStorage(): MoneyReceiptData {
  const defaults = createDefaultReceiptData();
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<MoneyReceiptData>;
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

function loadSavedReceiptsFromStorage(): SavedReceiptItem[] {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_SAVED_CHIPS);
  } catch {
    return [];
  }
}

const ReceiptTickBox: React.FC<{ checked: boolean; accentColor: string; darkCanvas: boolean }> = ({
  checked,
  accentColor,
  darkCanvas,
}) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '13px',
      height: '13px',
      borderRadius: '3px',
      border: `1.5px solid ${checked ? accentColor : darkCanvas ? 'rgba(226,232,240,0.55)' : '#64748b'}`,
      backgroundColor: checked ? accentColor : 'transparent',
      flexShrink: 0,
    }}
  >
    {checked && (
      <svg width="9" height="9" viewBox="0 0 12 12" fill="none">
        <path
          d="M2.2 6.3L4.9 9L9.8 3.2"
          stroke={getContrastForeground(accentColor)}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )}
  </span>
);

interface ReceiptSheetCanvasProps {
  data: MoneyReceiptData;
  resolvedLogoSrc: string;
  resolvedSignatureSrc: string;
  resolvedWatermarkSrc: string;
  onImageError?: (slot: 'logo' | 'signature' | 'watermark') => void;
}

const ReceiptSheetCanvas: React.FC<ReceiptSheetCanvasProps> = ({
  data,
  resolvedLogoSrc,
  resolvedSignatureSrc,
  resolvedWatermarkSrc,
  onImageError,
}) => {
  const darkCanvas = isDarkColor(data.pageBgColor);
  const primaryText = darkCanvas ? '#f8fafc' : '#0f172a';
  const labelText = darkCanvas ? '#cbd5e1' : '#334155';
  const dashedLineColor = darkCanvas ? 'rgba(203, 213, 225, 0.35)' : 'rgba(51, 65, 85, 0.35)';
  const signatureLineColor = darkCanvas ? 'rgba(248, 250, 252, 0.55)' : '#334155';

  const summaryBg = data.summaryBoxTransparent
    ? 'transparent'
    : data.summaryBoxColor;
  const summaryForeground = data.summaryBoxTransparent
    ? primaryText
    : getContrastForeground(data.summaryBoxColor);
  const summaryBorder = hexToRgba(data.accentColor, darkCanvas ? 0.45 : 0.32);

  const formattedReceived = formatBanglaCurrencyNumber(data.receivedAmount || '0');
  const dueParsed = parseAmountNumber(data.dueAmount);
  const isDueZero = dueParsed === null || dueParsed === 0;
  const formattedDue = isDueZero ? '০' : formatBanglaCurrencyNumber(data.dueAmount);
  const formattedDate = formatBanglaLongDate(data.receiptDate);
  const formattedReceiptNo = data.receiptNo.trim() ? toBanglaDigits(data.receiptNo.trim()) : '—';

  const contactItems = [
    data.phone.trim() ? toBanglaDigits(data.phone.trim()) : '',
    data.email.trim(),
  ].filter(Boolean);

  const paymentOptions: PaymentMethod[] = ['ক্যাশ', 'চেক', 'ব্যাংক / বিকাশ'];

  return (
    <div
      style={{
        width: `${RECEIPT_WIDTH}px`,
        height: `${RECEIPT_HEIGHT}px`,
        minWidth: `${RECEIPT_WIDTH}px`,
        minHeight: `${RECEIPT_HEIGHT}px`,
        backgroundColor: data.pageBgColor,
        border: `2.5px solid ${data.accentColor}`,
        borderRadius: '8px',
        position: 'relative',
        overflow: 'hidden',
        boxSizing: 'border-box',
        padding: '14px 22px 12px 22px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        fontFamily: "'Aikya', 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif",
        color: primaryText,
      }}
    >
      {/* Centered Watermark */}
      {resolvedWatermarkSrc && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        >
          <img
            src={resolvedWatermarkSrc}
            alt="ওয়াটারমার্ক"
            onError={() => onImageError?.('watermark')}
            style={{
              maxWidth: '320px',
              maxHeight: '200px',
              objectFit: 'contain',
              opacity: data.watermarkOpacity / 100,
              transform: `translate(${data.watermarkOffsetX}px, ${data.watermarkOffsetY}px) scale(${
                data.watermarkScale / 100
              })`,
              transformOrigin: 'center center',
            }}
          />
        </div>
      )}

      {/* Header Row */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          paddingBottom: '8px',
          borderBottom: `2px solid ${data.accentColor}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
          {resolvedLogoSrc && (
            <div
              style={{
                width: '50px',
                height: '46px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                overflow: 'visible',
              }}
            >
              <img
                src={resolvedLogoSrc}
                alt="লোগো"
                onError={() => onImageError?.('logo')}
                style={{
                  maxWidth: '48px',
                  maxHeight: '44px',
                  objectFit: 'contain',
                  transform: `translate(${data.logoOffsetX}px, ${data.logoOffsetY}px) scale(${
                    data.logoZoom / 100
                  })`,
                  transformOrigin: 'center center',
                }}
              />
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: '18.5px',
                fontWeight: 800,
                lineHeight: 1.2,
                color: data.accentColor,
                letterSpacing: '0.2px',
              }}
            >
              {data.mainTitle.trim() || 'মানি রিসিট (MONEY RECEIPT)'}
            </div>
            {data.brandSubline.trim() && (
              <div
                style={{
                  fontSize: '11.5px',
                  fontWeight: 600,
                  lineHeight: 1.3,
                  color: data.subtitleColor,
                  marginTop: '2px',
                }}
              >
                {data.brandSubline}
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            textAlign: 'right',
            fontSize: '12px',
            lineHeight: 1.45,
            flexShrink: 0,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <div>
            <span style={{ color: labelText, fontWeight: 700 }}>রসিদ নং: </span>
            <span style={{ color: primaryText, fontWeight: 800 }}>{formattedReceiptNo}</span>
          </div>
          <div>
            <span style={{ color: labelText, fontWeight: 700 }}>তারিখ: </span>
            <span style={{ color: primaryText, fontWeight: 700 }}>{formattedDate}</span>
          </div>
        </div>
      </div>

      {/* 4 Dashed-Underline Body Rows */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          fontSize: '12.5px',
          lineHeight: 1.35,
          margin: '4px 0',
        }}
      >
        {/* Row 1: প্রদানকারী */}
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: '8px',
            borderBottom: `1px dashed ${dashedLineColor}`,
            paddingBottom: '4px',
          }}
        >
          <span style={{ fontWeight: 800, color: labelText, minWidth: '92px', flexShrink: 0 }}>
            প্রদানকারী:
          </span>
          <span style={{ fontWeight: 700, color: primaryText, flex: 1 }}>
            {data.payerInfo.trim() ? toBanglaDigits(data.payerInfo.trim()) : '—'}
          </span>
        </div>

        {/* Row 2: কথায় */}
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: '8px',
            borderBottom: `1px dashed ${dashedLineColor}`,
            paddingBottom: '4px',
          }}
        >
          <span style={{ fontWeight: 800, color: labelText, minWidth: '92px', flexShrink: 0 }}>
            কথায়:
          </span>
          <span style={{ fontWeight: 700, fontStyle: 'italic', color: primaryText, flex: 1 }}>
            {data.amountInWords.trim() || '—'}
          </span>
        </div>

        {/* Row 3: গ্রহণের মাধ্যম + ট্রানজেকশন আইডি */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            borderBottom: `1px dashed ${dashedLineColor}`,
            paddingBottom: '4px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 800, color: labelText, minWidth: '92px', flexShrink: 0 }}>
              গ্রহণের মাধ্যম:
            </span>
            {paymentOptions.map((method) => (
              <span
                key={method}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontWeight: data.paymentMethod === method ? 800 : 600,
                  color: primaryText,
                }}
              >
                <ReceiptTickBox
                  checked={data.paymentMethod === method}
                  accentColor={data.accentColor}
                  darkCanvas={darkCanvas}
                />
                <span>{method}</span>
              </span>
            ))}
          </div>

          {data.transactionId.trim() && (
            <div style={{ fontSize: '11.5px', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
              <span style={{ color: labelText, fontWeight: 700 }}>নম্বর / আইডি: </span>
              <span style={{ color: primaryText, fontWeight: 700 }}>
                {toBanglaDigits(data.transactionId.trim())}
              </span>
            </div>
          )}
        </div>

        {/* Row 4: যে বাবদ গৃহীত */}
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: '8px',
            borderBottom: `1px dashed ${dashedLineColor}`,
            paddingBottom: '4px',
          }}
        >
          <span style={{ fontWeight: 800, color: labelText, minWidth: '92px', flexShrink: 0 }}>
            যে বাবদ গৃহীত:
          </span>
          <span style={{ fontWeight: 600, color: primaryText, flex: 1 }}>
            {data.purpose.trim() ? toBanglaDigits(data.purpose.trim()) : '—'}
          </span>
        </div>
      </div>

      {/* Highlighted Summary Box */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          backgroundColor: summaryBg,
          border: `1.25px solid ${summaryBorder}`,
          borderRadius: '6px',
          padding: '6px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div
          style={{
            fontSize: '12px',
            fontWeight: 700,
            color: summaryForeground,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <span style={{ opacity: 0.85 }}>বকেয়া (যদি থাকে): </span>
          <span style={{ fontWeight: 800 }}>{formattedDue}/- টাকা</span>
          {data.dueStatusNote.trim() && (
            <span
              style={{
                marginLeft: '8px',
                fontWeight: 700,
                color: isDueZero
                  ? darkCanvas && data.summaryBoxTransparent
                    ? '#4ade80'
                    : data.accentColor
                  : summaryForeground,
              }}
            >
              ({data.dueStatusNote.trim()})
            </span>
          )}
        </div>

        <div
          style={{
            backgroundColor: data.accentColor,
            color: getContrastForeground(data.accentColor),
            borderRadius: '999px',
            padding: '4px 14px',
            fontSize: '13.5px',
            fontWeight: 800,
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          মোট গৃহীত: {formattedReceived}/- টাকা
        </div>
      </div>

      {/* Footer: Phone | Email (left) & Signature Image + Name ONLY (right) */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: '16px',
          paddingTop: '4px',
          minHeight: '42px',
        }}
      >
        <div
          style={{
            fontSize: '11.5px',
            fontWeight: 600,
            color: labelText,
            fontVariantNumeric: 'tabular-nums',
            paddingBottom: '2px',
          }}
        >
          {contactItems.join(' | ')}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            minWidth: '155px',
            textAlign: 'center',
          }}
        >
          {resolvedSignatureSrc && (
            <div
              style={{
                height: '32px',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                overflow: 'visible',
                marginBottom: '2px',
              }}
            >
              <img
                src={resolvedSignatureSrc}
                alt="স্বাক্ষর"
                onError={() => onImageError?.('signature')}
                style={{
                  maxHeight: '30px',
                  maxWidth: '135px',
                  objectFit: 'contain',
                  transform: `translate(${data.signatureOffsetX}px, ${data.signatureOffsetY}px) scale(${
                    data.signatureZoom / 100
                  })`,
                  transformOrigin: 'center bottom',
                }}
              />
            </div>
          )}

          {data.signatoryName.trim() && (
            <div
              style={{
                borderTop: `1.25px solid ${signatureLineColor}`,
                paddingTop: '3px',
                minWidth: '140px',
                fontSize: '11.5px',
                fontWeight: 700,
                color: primaryText,
                lineHeight: 1.25,
              }}
            >
              {data.signatoryName.trim()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const MoneyReceiptView: React.FC = () => {
  const [data, setData] = useState<MoneyReceiptData>(loadDraftFromStorage);
  const [savedReceipts, setSavedReceipts] = useState<SavedReceiptItem[]>(loadSavedReceiptsFromStorage);
  const [subTab, setSubTab] = useState<EditorSubTab>('info');
  const [statusMessage, setStatusMessage] = useState<string>('অটো-সেভ চালু আছে');
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [mediaAttemptIndex, setMediaAttemptIndex] = useState<
    Record<'logo' | 'signature' | 'watermark', number>
  >({
    logo: 0,
    signature: 0,
    watermark: 0,
  });
  const [exportInlineImages, setExportInlineImages] = useState<{
    logo: string;
    signature: string;
    watermark: string;
  } | null>(null);

  const previewWrapperRef = useRef<HTMLDivElement | null>(null);
  const exportCanvasRef = useRef<HTMLDivElement | null>(null);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);
  const signatureFileInputRef = useRef<HTMLInputElement | null>(null);
  const watermarkFileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewScale, setPreviewScale] = useState<number>(1);

  // Auto-save active draft to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota exceeded silently
    }
  }, [data]);

  // Measure preview viewport width for proportional scaling
  useEffect(() => {
    const el = previewWrapperRef.current;
    if (!el) return;

    const updateScale = () => {
      const availableWidth = el.clientWidth;
      if (availableWidth > 0) {
        const nextScale = Math.min(1, Math.max(0.28, availableWidth / RECEIPT_WIDTH));
        setPreviewScale(Number(nextScale.toFixed(3)));
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Reset candidate attempt index whenever URL changes
  useEffect(() => {
    setMediaAttemptIndex((prev) => ({ ...prev, logo: 0 }));
  }, [data.logoUrl]);

  useEffect(() => {
    setMediaAttemptIndex((prev) => ({ ...prev, signature: 0 }));
  }, [data.signatureUrl]);

  useEffect(() => {
    setMediaAttemptIndex((prev) => ({ ...prev, watermark: 0 }));
  }, [data.watermarkUrl]);

  const imageCandidates = useMemo(
    () => ({
      logo: getReceiptImageCandidates(data.logoUrl),
      signature: getReceiptImageCandidates(data.signatureUrl),
      watermark: getReceiptImageCandidates(data.watermarkUrl),
    }),
    [data.logoUrl, data.signatureUrl, data.watermarkUrl]
  );

  const resolvedImages = useMemo(
    () => ({
      logo: imageCandidates.logo[mediaAttemptIndex.logo] || '',
      signature: imageCandidates.signature[mediaAttemptIndex.signature] || '',
      watermark: imageCandidates.watermark[mediaAttemptIndex.watermark] || '',
    }),
    [imageCandidates, mediaAttemptIndex]
  );

  const mediaErrors = useMemo(
    () => ({
      logo: Boolean(data.logoUrl.trim()) && mediaAttemptIndex.logo >= imageCandidates.logo.length,
      signature:
        Boolean(data.signatureUrl.trim()) &&
        mediaAttemptIndex.signature >= imageCandidates.signature.length,
      watermark:
        Boolean(data.watermarkUrl.trim()) &&
        mediaAttemptIndex.watermark >= imageCandidates.watermark.length,
    }),
    [
      data.logoUrl,
      data.signatureUrl,
      data.watermarkUrl,
      mediaAttemptIndex,
      imageCandidates,
    ]
  );

  const handleImageSlotError = (slot: 'logo' | 'signature' | 'watermark') => {
    setMediaAttemptIndex((prev) => ({
      ...prev,
      [slot]: prev[slot] + 1,
    }));
  };

  const hasPreviousBillData = useMemo(() => {
    try {
      return Boolean(localStorage.getItem(PREVIOUS_BILL_STORAGE_KEY));
    } catch {
      return false;
    }
  }, []);

  const updateField = <K extends keyof MoneyReceiptData>(key: K, value: MoneyReceiptData[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
  };

  const handleReceivedAmountChange = (raw: string) => {
    const words = numberToBanglaWords(raw);
    setData((prev) => ({
      ...prev,
      receivedAmount: raw,
      amountInWords: words || prev.amountInWords,
    }));
  };

  const handleDueAmountChange = (raw: string) => {
    const parsed = parseAmountNumber(raw);
    setData((prev) => {
      let nextNote = prev.dueStatusNote;
      if (parsed === 0 && raw.trim() !== '') {
        nextNote = 'সম্পূর্ণ পরিশোধিত';
      } else if (parsed !== null && parsed > 0 && prev.dueStatusNote === 'সম্পূর্ণ পরিশোধিত') {
        nextNote = 'বকেয়া পরিশোধযোগ্য';
      }
      return {
        ...prev,
        dueAmount: raw,
        dueStatusNote: nextNote,
      };
    });
  };

  const handleGenerateWords = () => {
    const words = numberToBanglaWords(data.receivedAmount);
    if (!words) {
      setStatusMessage('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    updateField('amountInWords', words);
    setStatusMessage('টাকা কথায় রূপান্তর করা হয়েছে');
  };

  const handleSaveReceipt = () => {
    const id = `mr-${Date.now()}`;
    const newEntry: SavedReceiptItem = {
      id,
      savedAt: new Date().toISOString(),
      data: { ...data },
    };

    // Deduplicate same receiptNo if user re-saves, keeping latest at top, capped at 5
    const nextList = [
      newEntry,
      ...savedReceipts.filter(
        (item) => item.data.receiptNo.trim() !== data.receiptNo.trim() || item.data.receiptNo.trim() === ''
      ),
    ].slice(0, MAX_SAVED_CHIPS);

    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(nextList));
      setSavedReceipts(nextList);
      setStatusMessage(`রসিদ (${toBanglaDigits(data.receiptNo || 'নতুন')}) সংরক্ষণ করা হয়েছে`);
    } catch {
      setStatusMessage('সংরক্ষণ করতে সমস্যা হয়েছে (স্টোরেজ পূর্ণ)');
    }
  };

  const handleLoadSavedReceipt = (item: SavedReceiptItem) => {
    setData({ ...createDefaultReceiptData(), ...item.data });
    setStatusMessage(`রসিদ (${toBanglaDigits(item.data.receiptNo || 'সংরক্ষিত')}) লোড করা হয়েছে`);
  };

  const handleDeleteSavedReceipt = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const nextList = savedReceipts.filter((item) => item.id !== id);
    setSavedReceipts(nextList);
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(nextList));
    } catch {
      // Ignore
    }
    setStatusMessage('সংরক্ষিত রসিদ তালিকা থেকে মুছে ফেলা হয়েছে');
  };

  const handleImportPreviousBill = () => {
    try {
      const raw = localStorage.getItem(PREVIOUS_BILL_STORAGE_KEY);
      if (!raw) {
        setStatusMessage('পূর্বের বিলের কোনো সংরক্ষিত তথ্য পাওয়া যায়নি');
        return;
      }
      const bill = JSON.parse(raw) as Record<string, any>;
      const payerParts = [bill.clientName, bill.venue].filter(
        (v) => typeof v === 'string' && v.trim().length > 0
      );
      let importedMethod: PaymentMethod = data.paymentMethod;
      if (bill.paymentMethods?.bkash || bill.paymentMethods?.nagad || bill.paymentMethods?.rocket || bill.paymentMethods?.bank) {
        importedMethod = 'ব্যাংক / বিকাশ';
      } else if (bill.paymentMethods?.cash) {
        importedMethod = 'ক্যাশ';
      }

      const rawAmount = typeof bill.amount === 'string' ? bill.amount : '';
      const words = numberToBanglaWords(rawAmount) || (typeof bill.inWords === 'string' ? bill.inWords : '');

      setData((prev) => ({
        ...prev,
        payerInfo: payerParts.join(', ') || prev.payerInfo,
        receivedAmount: rawAmount || prev.receivedAmount,
        amountInWords: words || prev.amountInWords,
        purpose:
          (typeof bill.eventName === 'string' && bill.eventName.trim()) ||
          (typeof bill.itemDescription === 'string' && bill.itemDescription.trim()) ||
          prev.purpose,
        phone:
          (typeof bill.clientMobile === 'string' && bill.clientMobile.trim()) ||
          (typeof bill.signerPhone === 'string' && bill.signerPhone.replace(/^ফোন:\s*/i, '').trim()) ||
          prev.phone,
        signatoryName:
          (typeof bill.signerName === 'string' && bill.signerName.trim()) || prev.signatoryName,
        paymentMethod: importedMethod,
        logoUrl: (typeof bill.headerLogoUrl === 'string' && bill.headerLogoUrl.trim()) || prev.logoUrl,
        signatureUrl:
          (typeof bill.signatureUrl === 'string' && bill.signatureUrl.trim()) || prev.signatureUrl,
        watermarkUrl:
          (typeof bill.watermarkUrl === 'string' && bill.watermarkUrl.trim()) || prev.watermarkUrl,
      }));
      setStatusMessage('পূর্বের বিল থেকে তথ্য আনা হয়েছে');
    } catch {
      setStatusMessage('পূর্বের বিল থেকে তথ্য আনতে সমস্যা হয়েছে');
    }
  };

  const handleResetAll = () => {
    const defaults = createDefaultReceiptData();
    setData(defaults);
    setStatusMessage('সব তথ্য ডিফল্টে রিসেট করা হয়েছে');
  };

  const handleUploadImage = async (
    file: File | undefined,
    slot: 'logo' | 'signature' | 'watermark'
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatusMessage('শুধুমাত্র ইমেজ ফাইল (PNG/JPG/WEBP) নির্বাচন করুন');
      return;
    }
    try {
      const compressedDataUrl = await compressReceiptImageFile(file, slot === 'watermark' ? 1000 : 800);
      if (slot === 'logo') {
        updateField('logoUrl', compressedDataUrl);
      } else if (slot === 'signature') {
        updateField('signatureUrl', compressedDataUrl);
      } else {
        updateField('watermarkUrl', compressedDataUrl);
      }
      setStatusMessage('ইমেজ অপ্টিমাইজ করে যুক্ত করা হয়েছে');
    } catch {
      setStatusMessage('ইমেজ প্রসেস করা যায়নি');
    }
  };

  const captureReceiptPngDataUrl = async (): Promise<string> => {
    // Inline all resolved images (local or proxied/direct fallback URLs) before SVG serialization
    const [inlineLogo, inlineSignature, inlineWatermark] = await Promise.all([
      data.logoUrl.trim() ? inlineImageFromCandidates(data.logoUrl).catch(() => '') : Promise.resolve(''),
      data.signatureUrl.trim()
        ? inlineImageFromCandidates(data.signatureUrl).catch(() => '')
        : Promise.resolve(''),
      data.watermarkUrl.trim()
        ? inlineImageFromCandidates(data.watermarkUrl).catch(() => '')
        : Promise.resolve(''),
    ]);

    setExportInlineImages({
      logo: inlineLogo,
      signature: inlineSignature,
      watermark: inlineWatermark,
    });

    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if ('fonts' in document) {
      await document.fonts.ready.catch(() => undefined);
    }

    const node = exportCanvasRef.current;
    if (!node) {
      throw new Error('প্রিভিউ ক্যানভাস পাওয়া যায়নি');
    }

    try {
      return await toPng(node, {
        pixelRatio: 3,
        width: RECEIPT_WIDTH,
        height: RECEIPT_HEIGHT,
        cacheBust: true,
      });
    } catch {
      return await toPng(node, {
        pixelRatio: 3,
        width: RECEIPT_WIDTH,
        height: RECEIPT_HEIGHT,
        skipFonts: true,
      });
    } finally {
      setExportInlineImages(null);
    }
  };

  const handleDownloadPng = async () => {
    setIsExportingPng(true);
    setStatusMessage('হাই-রেজোলিউশন PNG তৈরি হচ্ছে...');
    try {
      const pngDataUrl = await captureReceiptPngDataUrl();
      const safeNo = (data.receiptNo || 'receipt').replace(/[^a-zA-Z0-9_-]/g, '-');
      const link = document.createElement('a');
      link.download = `Money-Receipt-${safeNo}.png`;
      link.href = pngDataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setStatusMessage('PNG ইমেজ ডাউনলোড সম্পন্ন হয়েছে');
    } catch {
      setStatusMessage('PNG ডাউনলোড ব্যর্থ হয়েছে, ইমেজ লিংক পরীক্ষা করুন');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    setStatusMessage('A4 PDF তৈরি হচ্ছে...');
    try {
      const pngDataUrl = await captureReceiptPngDataUrl();
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      // A4 portrait is 210mm x 297mm; top 1/3rd is ~99mm tall.
      // Place 816:340 receipt cleanly within the top 1/3rd with balanced margins.
      const marginX = 12;
      const receiptWidthMm = 210 - marginX * 2; // 186mm
      const receiptHeightMm = receiptWidthMm * (RECEIPT_HEIGHT / RECEIPT_WIDTH); // 77.5mm
      const topY = 12;

      pdf.addImage(pngDataUrl, 'PNG', marginX, topY, receiptWidthMm, receiptHeightMm, undefined, 'FAST');

      // Subtle dashed cut line at top 1/3rd fold mark (99mm)
      pdf.setDrawColor(180, 188, 200);
      pdf.setLineWidth(0.25);
      if (typeof (pdf as any).setLineDashPattern === 'function') {
        (pdf as any).setLineDashPattern([2, 2], 0);
      }
      pdf.line(10, 99, 200, 99);

      const safeNo = (data.receiptNo || 'receipt').replace(/[^a-zA-Z0-9_-]/g, '-');
      pdf.save(`Money-Receipt-A4-${safeNo}.pdf`);
      setStatusMessage('A4 PDF ডাউনলোড সম্পন্ন হয়েছে');
    } catch {
      setStatusMessage('PDF তৈরি ব্যর্থ হয়েছে');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const scalePercentBangla = toBanglaDigits(Math.round(previewScale * 100));
  const isPageDark = isDarkColor(data.pageBgColor);

  return (
    <div
      className="space-y-4 text-zinc-100"
      style={{ fontFamily: "'Aikya', 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif" }}
    >
      {/* Hidden Input Refs */}
      <input
        ref={logoFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUploadImage(e.target.files?.[0], 'logo');
          e.target.value = '';
        }}
      />
      <input
        ref={signatureFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUploadImage(e.target.files?.[0], 'signature');
          e.target.value = '';
        }}
      />
      <input
        ref={watermarkFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUploadImage(e.target.files?.[0], 'watermark');
          e.target.value = '';
        }}
      />

      {/* Offscreen Unscaled 816x340 Node for Deterministic 3x Export */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-10000px',
          top: '0px',
          width: `${RECEIPT_WIDTH}px`,
          height: `${RECEIPT_HEIGHT}px`,
          pointerEvents: 'none',
          zIndex: -1,
        }}
      >
        <div ref={exportCanvasRef} style={{ width: `${RECEIPT_WIDTH}px`, height: `${RECEIPT_HEIGHT}px` }}>
          <ReceiptSheetCanvas
            data={data}
            resolvedLogoSrc={exportInlineImages ? exportInlineImages.logo : resolvedImages.logo}
            resolvedSignatureSrc={
              exportInlineImages ? exportInlineImages.signature : resolvedImages.signature
            }
            resolvedWatermarkSrc={
              exportInlineImages ? exportInlineImages.watermark : resolvedImages.watermark
            }
          />
        </div>
      </div>

      {/* ============================================================== */}
      {/* 1. TOP ACTION STRIP & SAVED RECEIPTS BAR                       */}
      {/* ============================================================== */}
      <div className="bg-[#121222] border border-white/10 rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={toAppAssetUrl('/assets/aistudio/22222222222222222_5f0d6cdf.png')}
              alt="মানি রিসিট লোগো"
              className="w-10 h-10 object-contain shrink-0 rounded-xl bg-white/5 p-1 border border-white/10"
            />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-white leading-tight truncate">
                মানি রিসিট (Money Receipt)
              </h2>
              <p className="text-[11px] sm:text-xs text-zinc-400 mt-0.5">
                উপরে তথ্য পরিবর্তন করুন এবং নিচে লাইভ প্রিভিউ দেখে ডাউনলোড করুন
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap sm:justify-end shrink-0">
            <span className="text-[11px] font-medium text-emerald-300/90 whitespace-nowrap">
              {statusMessage}
            </span>
            <button
              type="button"
              onClick={handleSaveReceipt}
              className="bg-emerald-500 hover:bg-emerald-400 text-[#041f18] font-extrabold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <i className="fa-solid fa-bookmark"></i>
              <span>রসিদ সংরক্ষণ</span>
            </button>
          </div>
        </div>

        {/* Last 5 Saved Receipts Chips */}
        <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-zinc-400 mr-1">
            সংরক্ষিত রসিদ ({toBanglaDigits(savedReceipts.length)}/{toBanglaDigits(MAX_SAVED_CHIPS)}):
          </span>
          {savedReceipts.length === 0 ? (
            <span className="text-[11px] text-zinc-500">
              এখনো কোনো রসিদ সংরক্ষণ করা হয়নি — &ldquo;রসিদ সংরক্ষণ&rdquo; বাটনে ক্লিক করে সংরক্ষণ করুন।
            </span>
          ) : (
            savedReceipts.map((item) => {
              const titleNo = toBanglaDigits(item.data.receiptNo || 'নতুন');
              const payer = item.data.payerInfo.trim() || 'প্রদানকারী নেই';
              const amt = formatBanglaCurrencyNumber(item.data.receivedAmount || '0');
              return (
                <div
                  key={item.id}
                  onClick={() => handleLoadSavedReceipt(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleLoadSavedReceipt(item);
                    }
                  }}
                  className="inline-flex items-center gap-2 bg-[#1a1a2e] hover:bg-[#22223c] border border-white/15 hover:border-cyan-400/50 rounded-lg pl-2.5 pr-1.5 py-1 text-[11px] text-zinc-200 cursor-pointer transition-colors max-w-full"
                  title="ক্লিক করে লোড করুন"
                >
                  <span className="font-bold text-cyan-300 tabular-nums">{titleNo}</span>
                  <span className="text-zinc-400 truncate max-w-[120px]">{payer}</span>
                  <span className="font-bold text-emerald-300 tabular-nums">৳{amt}</span>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteSavedReceipt(e, item.id)}
                    aria-label="রসিদ মুছুন"
                    className="w-5 h-5 rounded-md hover:bg-red-500/25 text-zinc-400 hover:text-red-300 flex items-center justify-center font-bold text-xs cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. EDITOR CARD (3 SUB-TABS + RESET + PREVIOUS BILL IMPORT)     */}
      {/* ============================================================== */}
      <div className="bg-[#121222] border border-white/10 rounded-2xl overflow-hidden">
        {/* Sub-Tabs & Right Utilities */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#18182c] border-b border-white/10">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'info' as EditorSubTab, label: 'তথ্য ও রসিদ', icon: 'fa-file-invoice' },
              { id: 'media' as EditorSubTab, label: 'লোগো ও স্বাক্ষর', icon: 'fa-images' },
              { id: 'theme' as EditorSubTab, label: 'রঙ ও থিম', icon: 'fa-palette' },
            ].map((tab) => {
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#00d2ff] text-[#061524]'
                      : 'bg-[#10101e] text-zinc-300 hover:text-white border border-white/10'
                  }`}
                >
                  <i className={`fa-solid ${tab.icon} text-[11px]`}></i>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {hasPreviousBillData && (
              <button
                type="button"
                onClick={handleImportPreviousBill}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <i className="fa-solid fa-file-import text-[11px]"></i>
                <span>পূর্বের বিল থেকে আনুন</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleResetAll}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="fa-solid fa-rotate-left text-[11px]"></i>
              <span>রিসেট</span>
            </button>
          </div>
        </div>

        {/* Sub-Tab Panel Body */}
        <div className="p-3.5 sm:p-4">
          {/* ---------------- SUB-TAB A: তথ্য ও রসিদ ---------------- */}
          {subTab === 'info' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              {/* Column 1: শিরোনাম ও তারিখ */}
              <div className="bg-[#17172a] border border-white/10 rounded-xl p-3.5 space-y-3">
                <div className="text-[12px] font-extrabold text-cyan-300 border-b border-white/10 pb-2 flex items-center gap-1.5">
                  <i className="fa-solid fa-heading"></i>
                  <span>শিরোনাম ও তারিখ</span>
                </div>

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">মূল শিরোনাম:</label>
                  <input
                    type="text"
                    value={data.mainTitle}
                    onChange={(e) => updateField('mainTitle', e.target.value)}
                    placeholder="মানি রিসিট (MONEY RECEIPT)"
                    className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-cyan-400 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">ব্র্যান্ড / সাবলাইন:</label>
                  <input
                    type="text"
                    value={data.brandSubline}
                    onChange={(e) => updateField('brandSubline', e.target.value)}
                    placeholder="প্রতিষ্ঠানের নাম বা সাবলাইন..."
                    className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-cyan-400 outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">রসিদ নং:</label>
                    <input
                      type="text"
                      value={data.receiptNo}
                      onChange={(e) => updateField('receiptNo', e.target.value)}
                      placeholder="MR-2026-089"
                      className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-white tabular-nums focus:border-cyan-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">তারিখ:</label>
                    <input
                      type="date"
                      value={data.receiptDate}
                      onChange={(e) => updateField('receiptDate', e.target.value)}
                      className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-2.5 py-2 text-white tabular-nums focus:border-cyan-400 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">
                    প্রদানকারী (নাম ও ঠিকানা):
                  </label>
                  <textarea
                    rows={2}
                    value={data.payerInfo}
                    onChange={(e) => updateField('payerInfo', e.target.value)}
                    placeholder="প্রদানকারীর নাম ও ঠিকানা লিখুন..."
                    className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-cyan-400 outline-none resize-none"
                  />
                </div>
              </div>

              {/* Column 2: টাকার হিসাব ও মাধ্যম */}
              <div className="bg-[#17172a] border border-white/10 rounded-xl p-3.5 space-y-3">
                <div className="text-[12px] font-extrabold text-emerald-300 border-b border-white/10 pb-2 flex items-center gap-1.5">
                  <i className="fa-solid fa-bangladeshi-taka-sign"></i>
                  <span>টাকার হিসাব ও মাধ্যম</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">মোট গৃহীত (৳):</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={data.receivedAmount}
                      onChange={(e) => handleReceivedAmountChange(e.target.value)}
                      placeholder="4000"
                      className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-emerald-300 font-bold tabular-nums focus:border-emerald-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">বকেয়া (৳):</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={data.dueAmount}
                      onChange={(e) => handleDueAmountChange(e.target.value)}
                      placeholder="0"
                      className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-amber-300 font-bold tabular-nums focus:border-amber-400 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">বকেয়ার অবস্থা / নোট:</label>
                  <input
                    type="text"
                    value={data.dueStatusNote}
                    onChange={(e) => updateField('dueStatusNote', e.target.value)}
                    placeholder="সম্পূর্ণ পরিশোধিত"
                    className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-emerald-400 outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-zinc-300 font-semibold">কথায়:</label>
                    <button
                      type="button"
                      onClick={handleGenerateWords}
                      className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer flex items-center gap-1"
                    >
                      <i className="fa-solid fa-wand-magic-sparkles text-[10px]"></i>
                      <span>অটো তৈরি</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={data.amountInWords}
                    onChange={(e) => updateField('amountInWords', e.target.value)}
                    placeholder="চার হাজার টাকা মাত্র"
                    className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-emerald-400 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1.5">গ্রহণের মাধ্যম:</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['ক্যাশ', 'চেক', 'ব্যাংক / বিকাশ'] as PaymentMethod[]).map((method) => {
                      const active = data.paymentMethod === method;
                      return (
                        <button
                          key={method}
                          type="button"
                          onClick={() => updateField('paymentMethod', method)}
                          className={`px-2 py-2 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer text-center ${
                            active
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'bg-[#0f0f1d] border-white/15 text-zinc-300 hover:border-white/30'
                          }`}
                        >
                          {method}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">
                    নম্বর / ট্রানজেকশন আইডি (ঐচ্ছিক):
                  </label>
                  <input
                    type="text"
                    value={data.transactionId}
                    onChange={(e) => updateField('transactionId', e.target.value)}
                    placeholder="চেক নং / বিকাশ বা ব্যাংক আইডি..."
                    className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-white tabular-nums focus:border-emerald-400 outline-none"
                  />
                </div>
              </div>

              {/* Column 3: বিবরণ, যোগাযোগ ও স্বাক্ষর */}
              <div className="bg-[#17172a] border border-white/10 rounded-xl p-3.5 space-y-3 md:col-span-2 lg:col-span-1">
                <div className="text-[12px] font-extrabold text-amber-300 border-b border-white/10 pb-2 flex items-center gap-1.5">
                  <i className="fa-solid fa-pen-nib"></i>
                  <span>বিবরণ, যোগাযোগ ও স্বাক্ষর</span>
                </div>

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">যে বাবদ গৃহীত:</label>
                  <textarea
                    rows={3}
                    value={data.purpose}
                    onChange={(e) => updateField('purpose', e.target.value)}
                    placeholder="অনুষ্ঠানের বিবরণ বা যে বাবদ টাকা গ্রহণ করা হলো..."
                    className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none resize-none"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">ফোন:</label>
                  <input
                    type="text"
                    value={data.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    placeholder="+৮৮০১৭XXXXXXXX"
                    className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-white tabular-nums focus:border-amber-400 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">ইমেইল:</label>
                  <input
                    type="email"
                    value={data.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="example@domain.com"
                    className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">
                    স্বাক্ষরকারীর নাম (ঐচ্ছিক):
                  </label>
                  <input
                    type="text"
                    value={data.signatoryName}
                    onChange={(e) => updateField('signatoryName', e.target.value)}
                    placeholder="স্বাক্ষর লাইনের নিচে প্রদর্শিত নাম..."
                    className="w-full bg-[#0f0f1d] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ---------------- SUB-TAB B: লোগো ও স্বাক্ষর ---------------- */}
          {subTab === 'media' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
              {/* Section 1: Logo */}
              <div className="bg-[#17172a] border border-white/10 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <span className="font-extrabold text-cyan-300 flex items-center gap-1.5">
                    <i className="fa-solid fa-image"></i>
                    <span>১) লোগো (উপরে বামে)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => logoFileInputRef.current?.click()}
                    className="bg-cyan-500/20 hover:bg-cyan-500 text-cyan-200 hover:text-black border border-cyan-500/40 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    আপলোড করুন
                  </button>
                </div>

                <div>
                  <label className="block text-zinc-400 font-semibold mb-1">
                    Google Drive লিংক / ইমেজ URL:
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={data.logoUrl.startsWith('data:') ? 'আপলোডকৃত ইমেজ (Data URI)' : data.logoUrl}
                      onChange={(e) => updateField('logoUrl', e.target.value)}
                      readOnly={data.logoUrl.startsWith('data:')}
                      placeholder="https://drive.google.com/file/d/..."
                      className="flex-1 bg-[#0f0f1d] border border-white/15 rounded-xl px-2.5 py-2 text-white text-[11px] focus:border-cyan-400 outline-none"
                    />
                    {data.logoUrl && (
                      <button
                        type="button"
                        onClick={() => updateField('logoUrl', '')}
                        className="px-2.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white cursor-pointer"
                        title="ইমেজ মুছুন"
                      >
                        <i className="fa-solid fa-trash text-[11px]"></i>
                      </button>
                    )}
                  </div>
                  {mediaErrors.logo && (
                    <p className="text-[11px] text-red-300 mt-1">
                      ইমেজ লোড করা যায়নি। শেয়ার লিংক পাবলিক আছে কিনা দেখুন।
                    </p>
                  )}
                </div>

                <div className="space-y-2 bg-[#10101e] p-2.5 rounded-xl border border-white/10">
                  <div className="flex justify-between text-[11px] text-zinc-300">
                    <span>ডানে-বামে (X)</span>
                    <span className="tabular-nums text-cyan-300">{toBanglaDigits(data.logoOffsetX)}px</span>
                  </div>
                  <input
                    type="range"
                    min={-60}
                    max={60}
                    value={data.logoOffsetX}
                    onChange={(e) => updateField('logoOffsetX', Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />

                  <div className="flex justify-between text-[11px] text-zinc-300">
                    <span>উপরে-নিচে (Y)</span>
                    <span className="tabular-nums text-cyan-300">{toBanglaDigits(data.logoOffsetY)}px</span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={data.logoOffsetY}
                    onChange={(e) => updateField('logoOffsetY', Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />

                  <div className="flex justify-between text-[11px] text-zinc-300">
                    <span>জুম / আকার</span>
                    <span className="tabular-nums text-cyan-300">{toBanglaDigits(data.logoZoom)}%</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={200}
                    value={data.logoZoom}
                    onChange={(e) => updateField('logoZoom', Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        logoOffsetX: 0,
                        logoOffsetY: 0,
                        logoZoom: 100,
                      }))
                    }
                    className="w-full mt-1 py-1.5 rounded-lg bg-[#1d1d33] hover:bg-[#272744] text-zinc-200 font-bold text-[11px] cursor-pointer"
                  >
                    অবস্থান রিসেট
                  </button>
                </div>
              </div>

              {/* Section 2: Signature Image */}
              <div className="bg-[#17172a] border border-white/10 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <span className="font-extrabold text-purple-300 flex items-center gap-1.5">
                    <i className="fa-solid fa-signature"></i>
                    <span>২) স্বাক্ষরের ছবি (নিচে ডানে)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => signatureFileInputRef.current?.click()}
                    className="bg-purple-500/20 hover:bg-purple-500 text-purple-200 hover:text-white border border-purple-500/40 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    আপলোড করুন
                  </button>
                </div>

                <div>
                  <label className="block text-zinc-400 font-semibold mb-1">
                    Google Drive লিংক / ইমেজ URL:
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={
                        data.signatureUrl.startsWith('data:')
                          ? 'আপলোডকৃত স্বাক্ষর (Data URI)'
                          : data.signatureUrl
                      }
                      onChange={(e) => updateField('signatureUrl', e.target.value)}
                      readOnly={data.signatureUrl.startsWith('data:')}
                      placeholder="https://drive.google.com/file/d/..."
                      className="flex-1 bg-[#0f0f1d] border border-white/15 rounded-xl px-2.5 py-2 text-white text-[11px] focus:border-purple-400 outline-none"
                    />
                    {data.signatureUrl && (
                      <button
                        type="button"
                        onClick={() => updateField('signatureUrl', '')}
                        className="px-2.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white cursor-pointer"
                        title="ইমেজ মুছুন"
                      >
                        <i className="fa-solid fa-trash text-[11px]"></i>
                      </button>
                    )}
                  </div>
                  {mediaErrors.signature && (
                    <p className="text-[11px] text-red-300 mt-1">
                      স্বাক্ষর ইমেজ লোড করা যায়নি। শেয়ার লিংক পাবলিক আছে কিনা দেখুন।
                    </p>
                  )}
                </div>

                <div className="space-y-2 bg-[#10101e] p-2.5 rounded-xl border border-white/10">
                  <div className="flex justify-between text-[11px] text-zinc-300">
                    <span>ডানে-বামে (X)</span>
                    <span className="tabular-nums text-purple-300">
                      {toBanglaDigits(data.signatureOffsetX)}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-80}
                    max={80}
                    value={data.signatureOffsetX}
                    onChange={(e) => updateField('signatureOffsetX', Number(e.target.value))}
                    className="w-full accent-purple-400 cursor-pointer"
                  />

                  <div className="flex justify-between text-[11px] text-zinc-300">
                    <span>উপরে-নিচে (Y)</span>
                    <span className="tabular-nums text-purple-300">
                      {toBanglaDigits(data.signatureOffsetY)}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={data.signatureOffsetY}
                    onChange={(e) => updateField('signatureOffsetY', Number(e.target.value))}
                    className="w-full accent-purple-400 cursor-pointer"
                  />

                  <div className="flex justify-between text-[11px] text-zinc-300">
                    <span>জুম / আকার</span>
                    <span className="tabular-nums text-purple-300">
                      {toBanglaDigits(data.signatureZoom)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={220}
                    value={data.signatureZoom}
                    onChange={(e) => updateField('signatureZoom', Number(e.target.value))}
                    className="w-full accent-purple-400 cursor-pointer"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        signatureOffsetX: 0,
                        signatureOffsetY: 0,
                        signatureZoom: 100,
                      }))
                    }
                    className="w-full mt-1 py-1.5 rounded-lg bg-[#1d1d33] hover:bg-[#272744] text-zinc-200 font-bold text-[11px] cursor-pointer"
                  >
                    অবস্থান রিসেট
                  </button>
                </div>
              </div>

              {/* Section 3: Watermark */}
              <div className="bg-[#17172a] border border-white/10 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <span className="font-extrabold text-amber-300 flex items-center gap-1.5">
                    <i className="fa-solid fa-stamp"></i>
                    <span>৩) মাঝখানের ওয়াটারমার্ক</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => watermarkFileInputRef.current?.click()}
                    className="bg-amber-500/20 hover:bg-amber-500 text-amber-200 hover:text-black border border-amber-500/40 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    আপলোড করুন
                  </button>
                </div>

                <div>
                  <label className="block text-zinc-400 font-semibold mb-1">
                    Google Drive লিংক / ইমেজ URL:
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={
                        data.watermarkUrl.startsWith('data:')
                          ? 'আপলোডকৃত ওয়াটারমার্ক (Data URI)'
                          : data.watermarkUrl
                      }
                      onChange={(e) => updateField('watermarkUrl', e.target.value)}
                      readOnly={data.watermarkUrl.startsWith('data:')}
                      placeholder="https://drive.google.com/file/d/..."
                      className="flex-1 bg-[#0f0f1d] border border-white/15 rounded-xl px-2.5 py-2 text-white text-[11px] focus:border-amber-400 outline-none"
                    />
                    {data.watermarkUrl && (
                      <button
                        type="button"
                        onClick={() => updateField('watermarkUrl', '')}
                        className="px-2.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white cursor-pointer"
                        title="ইমেজ মুছুন"
                      >
                        <i className="fa-solid fa-trash text-[11px]"></i>
                      </button>
                    )}
                  </div>
                  {mediaErrors.watermark && (
                    <p className="text-[11px] text-red-300 mt-1">
                      ওয়াটারমার্ক লোড করা যায়নি। শেয়ার লিংক পাবলিক আছে কিনা দেখুন।
                    </p>
                  )}
                </div>

                <div className="space-y-2 bg-[#10101e] p-2.5 rounded-xl border border-white/10">
                  <div className="flex justify-between text-[11px] text-zinc-300">
                    <span>ডানে-বামে (X)</span>
                    <span className="tabular-nums text-amber-300">
                      {toBanglaDigits(data.watermarkOffsetX)}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={data.watermarkOffsetX}
                    onChange={(e) => updateField('watermarkOffsetX', Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />

                  <div className="flex justify-between text-[11px] text-zinc-300">
                    <span>উপরে-নিচে (Y)</span>
                    <span className="tabular-nums text-amber-300">
                      {toBanglaDigits(data.watermarkOffsetY)}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    value={data.watermarkOffsetY}
                    onChange={(e) => updateField('watermarkOffsetY', Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />

                  <div className="flex justify-between text-[11px] text-zinc-300">
                    <span>আকার / জুম</span>
                    <span className="tabular-nums text-amber-300">
                      {toBanglaDigits(data.watermarkScale)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={150}
                    value={data.watermarkScale}
                    onChange={(e) => updateField('watermarkScale', Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />

                  <div className="flex justify-between text-[11px] text-zinc-300">
                    <span>স্বচ্ছতা (Opacity)</span>
                    <span className="tabular-nums text-amber-300">
                      {toBanglaDigits(data.watermarkOpacity)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={55}
                    value={data.watermarkOpacity}
                    onChange={(e) => updateField('watermarkOpacity', Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        watermarkOffsetX: 0,
                        watermarkOffsetY: 0,
                        watermarkScale: 55,
                        watermarkOpacity: 10,
                      }))
                    }
                    className="w-full mt-1 py-1.5 rounded-lg bg-[#1d1d33] hover:bg-[#272744] text-zinc-200 font-bold text-[11px] cursor-pointer"
                  >
                    অবস্থান রিসেট
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ---------------- SUB-TAB C: রঙ ও থিম ---------------- */}
          {subTab === 'theme' && (
            <div className="space-y-4 text-xs">
              <div>
                <div className="text-[12px] font-bold text-zinc-300 mb-2">
                  প্রস্তুত থিম প্রিসেট (১ ক্লিকে সেট করুন):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {THEME_PRESETS.map((preset) => {
                    const isSelected =
                      data.pageBgColor.toLowerCase() === preset.pageBgColor.toLowerCase() &&
                      data.accentColor.toLowerCase() === preset.accentColor.toLowerCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setData((prev) => ({
                            ...prev,
                            pageBgColor: preset.pageBgColor,
                            accentColor: preset.accentColor,
                            subtitleColor: preset.subtitleColor,
                            summaryBoxColor: preset.summaryBoxColor,
                            summaryBoxTransparent: preset.summaryBoxTransparent,
                          }));
                          setStatusMessage(`"${preset.name}" থিম প্রয়োগ করা হয়েছে`);
                        }}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#1f1f38] border-cyan-400'
                            : 'bg-[#17172a] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-4 h-4 rounded-full border border-white/20"
                              style={{ backgroundColor: preset.pageBgColor }}
                            />
                            <span
                              className="w-4 h-4 rounded-full border border-white/20"
                              style={{ backgroundColor: preset.accentColor }}
                            />
                            <span
                              className="w-4 h-4 rounded-full border border-white/20"
                              style={{ backgroundColor: preset.summaryBoxColor }}
                            />
                          </div>
                          {isSelected && (
                            <span className="text-[10px] font-bold text-cyan-300">সক্রিয়</span>
                          )}
                        </div>
                        <div className="font-extrabold text-white text-xs">{preset.name}</div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">{preset.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4 Custom Color Pickers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                {/* Page Color */}
                <div className="bg-[#17172a] border border-white/10 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-zinc-200">পৃষ্ঠার রঙ</span>
                    <span className="text-[10px] text-zinc-400">
                      {isPageDark ? 'ডার্ক মোড' : 'লাইট মোড'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="color"
                      value={data.pageBgColor}
                      onChange={(e) => updateField('pageBgColor', e.target.value)}
                      className="w-10 h-9 rounded-lg bg-transparent border border-white/20 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={data.pageBgColor}
                      onChange={(e) => updateField('pageBgColor', e.target.value)}
                      className="flex-1 bg-[#0f0f1d] border border-white/15 rounded-lg px-2.5 py-1.5 text-white font-mono text-[11px] outline-none"
                    />
                  </div>
                </div>

                {/* Border & Title Color */}
                <div className="bg-[#17172a] border border-white/10 rounded-xl p-3 space-y-2">
                  <div className="font-bold text-zinc-200">বর্ডার ও শিরোনাম</div>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="color"
                      value={data.accentColor}
                      onChange={(e) => updateField('accentColor', e.target.value)}
                      className="w-10 h-9 rounded-lg bg-transparent border border-white/20 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={data.accentColor}
                      onChange={(e) => updateField('accentColor', e.target.value)}
                      className="flex-1 bg-[#0f0f1d] border border-white/15 rounded-lg px-2.5 py-1.5 text-white font-mono text-[11px] outline-none"
                    />
                  </div>
                </div>

                {/* Subtitle Color */}
                <div className="bg-[#17172a] border border-white/10 rounded-xl p-3 space-y-2">
                  <div className="font-bold text-zinc-200">সাবটাইটেল রঙ</div>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="color"
                      value={data.subtitleColor}
                      onChange={(e) => updateField('subtitleColor', e.target.value)}
                      className="w-10 h-9 rounded-lg bg-transparent border border-white/20 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={data.subtitleColor}
                      onChange={(e) => updateField('subtitleColor', e.target.value)}
                      className="flex-1 bg-[#0f0f1d] border border-white/15 rounded-lg px-2.5 py-1.5 text-white font-mono text-[11px] outline-none"
                    />
                  </div>
                </div>

                {/* Summary Box Color + স্বচ্ছ Toggle */}
                <div className="bg-[#17172a] border border-white/10 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-zinc-200">হিসাব বক্স রঙ</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateField('summaryBoxTransparent', !data.summaryBoxTransparent)
                      }
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                        data.summaryBoxTransparent
                          ? 'bg-cyan-500 text-[#061524] border-cyan-400'
                          : 'bg-[#0f0f1d] text-zinc-300 border-white/15 hover:border-white/30'
                      }`}
                    >
                      স্বচ্ছ
                    </button>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="color"
                      disabled={data.summaryBoxTransparent}
                      value={data.summaryBoxColor}
                      onChange={(e) => updateField('summaryBoxColor', e.target.value)}
                      className="w-10 h-9 rounded-lg bg-transparent border border-white/20 cursor-pointer disabled:opacity-40"
                    />
                    <input
                      type="text"
                      disabled={data.summaryBoxTransparent}
                      value={data.summaryBoxTransparent ? 'স্বচ্ছ (Transparent)' : data.summaryBoxColor}
                      onChange={(e) => updateField('summaryBoxColor', e.target.value)}
                      className="flex-1 bg-[#0f0f1d] border border-white/15 rounded-lg px-2.5 py-1.5 text-white font-mono text-[11px] outline-none disabled:opacity-55"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. LIVE MONEY RECEIPT PREVIEW (CHECK SIZE 816 x 340)           */}
      {/* ============================================================== */}
      <div className="bg-[#121222] border border-white/10 rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-xs sm:text-sm font-extrabold text-amber-300 flex items-center gap-2">
            <i className="fa-solid fa-eye"></i>
            <span>লাইভ মানি রিসিট প্রিভিউ</span>
          </div>
          <div className="text-[11px] font-bold text-cyan-300 tabular-nums">
            প্রিভিউ স্কেল: {scalePercentBangla}%
          </div>
        </div>

        <div ref={previewWrapperRef} className="w-full overflow-hidden flex justify-center py-1">
          <div
            style={{
              width: `${Math.round(RECEIPT_WIDTH * previewScale)}px`,
              height: `${Math.round(RECEIPT_HEIGHT * previewScale)}px`,
              position: 'relative',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: `${RECEIPT_WIDTH}px`,
                height: `${RECEIPT_HEIGHT}px`,
                transform: `scale(${previewScale})`,
                transformOrigin: 'top left',
                boxShadow: '0 18px 45px rgba(0, 0, 0, 0.5)',
                borderRadius: '8px',
              }}
            >
              <ReceiptSheetCanvas
                data={data}
                resolvedLogoSrc={resolvedImages.logo}
                resolvedSignatureSrc={resolvedImages.signature}
                resolvedWatermarkSrc={resolvedImages.watermark}
                onImageError={handleImageSlotError}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 4. DOWNLOAD & PRINT OPTIONS BAR (2 BUTTONS)                    */}
      {/* ============================================================== */}
      <div className="flex flex-wrap items-center justify-center gap-3 pb-2">
        <button
          type="button"
          disabled={isExportingPng || isExportingPdf}
          onClick={handleDownloadPng}
          className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#041f18] font-extrabold px-5 py-2.5 rounded-xl text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer"
        >
          <i className={`fa-solid ${isExportingPng ? 'fa-spinner fa-spin' : 'fa-image'}`}></i>
          <span>{isExportingPng ? 'PNG তৈরি হচ্ছে...' : 'PNG ইমেজ ডাউনলোড'}</span>
        </button>

        <button
          type="button"
          disabled={isExportingPng || isExportingPdf}
          onClick={handleDownloadPdf}
          className="bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 text-white font-extrabold px-5 py-2.5 rounded-xl text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer"
        >
          <i className={`fa-solid ${isExportingPdf ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`}></i>
          <span>{isExportingPdf ? 'PDF তৈরি হচ্ছে...' : 'A4 লম্বালম্বি (১টি) PDF'}</span>
        </button>
      </div>
    </div>
  );
};
