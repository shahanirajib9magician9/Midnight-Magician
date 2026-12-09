import React, { useState, useEffect, useRef } from 'react';
import {
  formatImageUrl,
  getImageFallbackUrl,
  getImageThirdFallbackUrl,
} from '../utils/urlHelper';

interface BillFormData {
  subHeadline: string;
  billNo: string;
  billDate: string;
  venue: string;
  clientName: string;
  clientMobile: string;
  eventName: string;
  checkedEvents: Record<string, boolean>;
  eventLabels: Record<string, string>;
  otherEventText: string;
  itemDescription: string;
  amount: string;
  amountBanglaDigits: boolean;
  inWords: string;
  paymentMethods: {
    bkash: boolean;
    nagad: boolean;
    rocket: boolean;
    cash: boolean;
    bank: boolean;
  };
  bkashText: string;
  nagadText: string;
  rocketText: string;
  cashText: string;
  cashAutoFill: boolean;
  bankText: string;
  headerBorderColor: string;
  outerBorderColor: string;
  tableHeaderColor: string;
  footerColor: string;
  pageBackgroundColor: string;
  headerLogoUrl: string;
  headerLogoOffsetX: number;
  headerLogoOffsetY: number;
  headerLogoZoom: number;
  qrCodeUrl: string;
  qrCodeLabel: string;
  watermarkUrl: string;
  watermarkOpacity: number;
  watermarkScale: number;
  signatureUrl: string;
  signatureOffsetX: number;
  signatureOffsetY: number;
  signatureZoom: number;
  signerName: string;
  signerTitle: string;
  signerPhone: string;
  footerText: string;
}

const BILL_STORAGE_KEY = 'raj_khosra_bill_data_v1';

const COLOR_PRESETS = [
  { label: 'রয়্যাল নীল', hex: '#1e3a8a' },
  { label: 'আকাশী নীল', hex: '#0284c7' },
  { label: 'গাঢ় সবুজ', hex: '#047857' },
  { label: 'মেরুন / লাল', hex: '#9f1239' },
  { label: 'পার্পল', hex: '#6d28d9' },
  { label: 'সোনালি / অ্যাম্বার', hex: '#b45309' },
  { label: 'চারকোল কালো', hex: '#1e293b' },
];

const PAGE_BG_PRESETS = [
  { label: 'সাদা (ডিফল্ট)', hex: '#ffffff' },
  { label: 'হালকা ক্রিম', hex: '#fefce8' },
  { label: 'হালকা আকাশী', hex: '#f0f9ff' },
  { label: 'হালকা সবুজ', hex: '#f0fdf4' },
  { label: 'হালকা গোলাপি', hex: '#fdf2f8' },
  { label: 'হালকা পার্পল', hex: '#f5f3ff' },
  { label: 'হালকা ধূসর', hex: '#f8fafc' },
];

const EVENT_CHECKBOX_PAIRS: Array<{
  left: { key: string; label: string };
  right?: { key: string; label: string };
}> = [
  {
    left: { key: 'christmas', label: 'ক্রিসমাস ডে' },
    right: { key: 'gala', label: 'গালা শো' },
  },
  {
    left: { key: 'class_party', label: 'ক্লাস পার্টি' },
    right: { key: 'corporate', label: 'কর্পোরেট ইভেন্ট' },
  },
  {
    left: { key: 'trade_show', label: 'ট্রেড শো ম্যাজিক' },
    right: { key: 'social_club', label: 'সোশ্যাল ক্লাব ম্যাজিক' },
  },
  {
    left: { key: 'restaurant', label: 'রেস্টুরেন্ট ম্যাজিক' },
    right: { key: 'night_club', label: 'নাইট ক্লাব ম্যাজিক' },
  },
  {
    left: { key: 'private_party', label: 'প্রাইভেট পার্টি' },
    right: { key: 'childrens_party', label: "চিলড্রেন'স পার্টি" },
  },
  {
    left: { key: 'other', label: 'অন্যান্য:' },
  },
];

const DEFAULT_EVENT_LABELS: Record<string, string> = EVENT_CHECKBOX_PAIRS.reduce(
  (acc, pair) => {
    acc[pair.left.key] = pair.left.label;
    if (pair.right) acc[pair.right.key] = pair.right.label;
    return acc;
  },
  {} as Record<string, string>
);

let cachedSampleQrUrl: string | null = null;
function getSampleQrDataUrl(): string {
  if (cachedSampleQrUrl) return cachedSampleQrUrl;
  if (typeof document === 'undefined') return '';
  try {
    const size = 21;
    const scale = 8;
    const pad = 2;
    const canvas = document.createElement('canvas');
    canvas.width = (size + pad * 2) * scale;
    canvas.height = (size + pad * 2) * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const matrix: boolean[][] = Array.from({ length: size }, () =>
      Array(size).fill(false)
    );

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          matrix[r0 + r][c0 + c] = isBorder || isCenter;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (let i = 8; i < size - 8; i++) {
      matrix[6][i] = i % 2 === 0;
      matrix[i][6] = i % 2 === 0;
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= size - 8;
        const inBottomLeft = r >= size - 8 && c < 8;
        const onTiming = r === 6 || c === 6;
        if (inTopLeft || inTopRight || inBottomLeft || onTiming) continue;
        const hash = (r * 31 + c * 17 + (r ^ c) * 13) % 7;
        matrix[r][c] = hash === 0 || hash === 2 || hash === 5;
      }
    }

    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c]) {
          ctx.fillRect((c + pad) * scale, (r + pad) * scale, scale, scale);
        }
      }
    }

    cachedSampleQrUrl = canvas.toDataURL('image/png');
    return cachedSampleQrUrl;
  } catch {
    return '';
  }
}

const getDefaultBillData = (): BillFormData => ({
  subHeadline: '',
  billNo: '',
  billDate: '',
  venue: '',
  clientName: '',
  clientMobile: '',
  eventName: '',
  checkedEvents: {},
  eventLabels: { ...DEFAULT_EVENT_LABELS },
  otherEventText: '',
  itemDescription: '',
  amount: '',
  amountBanglaDigits: true,
  inWords: '',
  paymentMethods: {
    bkash: false,
    nagad: false,
    rocket: false,
    cash: false,
    bank: false,
  },
  bkashText: '০১৯২৩-৮৬৬২৮৩',
  nagadText: '',
  rocketText: '',
  cashText: '',
  cashAutoFill: true,
  bankText: '139.151.43382 (DBBL)',
  headerBorderColor: '#1e3a8a',
  outerBorderColor: '#1e3a8a',
  tableHeaderColor: '#1e293b',
  footerColor: '#1e3a8a',
  pageBackgroundColor: '#ffffff',
  headerLogoUrl: '',
  headerLogoOffsetX: 0,
  headerLogoOffsetY: 0,
  headerLogoZoom: 100,
  qrCodeUrl: getSampleQrDataUrl(),
  qrCodeLabel: 'স্ক্যান করুন (QR)',
  watermarkUrl: '',
  watermarkOpacity: 12,
  watermarkScale: 62,
  signatureUrl: '',
  signatureOffsetX: 0,
  signatureOffsetY: 0,
  signatureZoom: 100,
  signerName: 'রাজীব শাহানী',
  signerTitle: 'প্রফেশনাল ম্যাজিশিয়ান',
  signerPhone: 'ফোন: +৮৮০১৯২৩-৮৬৬২৮৩',
  footerText: '',
});

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function toBanglaDigits(input: string): string {
  return input.replace(/[0-9]/g, (d) => BANGLA_DIGITS[Number(d)] ?? d);
}

function formatAmountDisplay(raw: string, useBanglaDigits: boolean): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const cleaned = trimmed.replace(/৳/g, '').trim();
  if (!cleaned) return '';
  const formatted = useBanglaDigits ? toBanglaDigits(cleaned) : cleaned;
  return `${formatted} ৳`;
}

function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65 ? '#0f172a' : '#ffffff';
}

function buildUrlCandidates(raw: string): string[] {
  return Array.from(
    new Set(
      [
        formatImageUrl(raw),
        getImageFallbackUrl(raw),
        getImageThirdFallbackUrl(raw),
        raw,
      ].filter((u): u is string => Boolean(u))
    )
  );
}

function useResolvedImageSource(rawUrl: string) {
  const [candidates, setCandidates] = useState<string[]>([]);
  const [candidateIdx, setCandidateIdx] = useState<number>(0);
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    const raw = rawUrl.trim();
    if (!raw) {
      setCandidates([]);
      setCandidateIdx(0);
      setHasError(false);
      return;
    }

    if (raw.startsWith('data:') || raw.startsWith('blob:')) {
      setCandidates([raw]);
      setCandidateIdx(0);
      setHasError(false);
      return;
    }

    let cancelled = false;
    setHasError(false);
    setCandidateIdx(0);

    const list = buildUrlCandidates(raw);
    setCandidates(list);

    const tryCorsFetch = async () => {
      for (const candidate of list) {
        try {
          const res = await fetch(candidate, { mode: 'cors' });
          if (!res.ok) continue;
          const blob = await res.blob();
          if (!blob.type.startsWith('image/')) continue;
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () =>
              typeof reader.result === 'string'
                ? resolve(reader.result)
                : reject(new Error('empty'));
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          if (!cancelled) {
            setCandidates([dataUrl]);
            setCandidateIdx(0);
            setHasError(false);
          }
          return;
        } catch {
          // try next candidate
        }
      }
    };

    tryCorsFetch();

    return () => {
      cancelled = true;
    };
  }, [rawUrl]);

  const src = candidates[candidateIdx] || '';

  const handleImgError = () => {
    if (candidateIdx < candidates.length - 1) {
      setCandidateIdx((idx) => idx + 1);
    } else {
      setHasError(true);
    }
  };

  return { src, hasError, handleImgError };
}

const InvoiceCheckboxIcon: React.FC<{ checked: boolean; accentColor?: string }> = ({
  checked,
  accentColor = '#1e3a8a',
}) => (
  <span
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      width: '15px',
      height: '15px',
      minWidth: '15px',
      border: checked ? `1.5px solid ${accentColor}` : '1.5px solid #475569',
      borderRadius: '3.5px',
      backgroundColor: checked ? accentColor : '#ffffff',
      boxSizing: 'border-box',
    }}
  >
    {checked && (
      <svg
        width="11"
        height="11"
        viewBox="0 0 12 12"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ display: 'block' }}
      >
        <path
          d="M2.2 6.3L4.8 8.9L9.8 3.2"
          stroke="#ffffff"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )}
  </span>
);

interface KhosraBillProps {
  onNotify: (msg: string) => void;
}

export const KhosraBillView: React.FC<KhosraBillProps> = ({ onNotify }) => {
  const [billData, setBillData] = useState<BillFormData>(() => {
    const defaults = getDefaultBillData();
    try {
      const saved = localStorage.getItem(BILL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const autoCash =
          typeof parsed.cashAutoFill === 'boolean' ? parsed.cashAutoFill : true;
        const parsedAmount = typeof parsed.amount === 'string' ? parsed.amount : '';
        return {
          ...defaults,
          ...parsed,
          checkedEvents: parsed.checkedEvents || {},
          eventLabels: {
            ...DEFAULT_EVENT_LABELS,
            ...(parsed.eventLabels && typeof parsed.eventLabels === 'object' ? parsed.eventLabels : {}),
          },
          amountBanglaDigits:
            typeof parsed.amountBanglaDigits === 'boolean' ? parsed.amountBanglaDigits : true,
          cashAutoFill: autoCash,
          cashText: autoCash
            ? formatAmountDisplay(parsedAmount, true)
            : typeof parsed.cashText === 'string'
              ? parsed.cashText
              : '',
          footerColor:
            typeof parsed.footerColor === 'string' && parsed.footerColor
              ? parsed.footerColor
              : defaults.footerColor,
          pageBackgroundColor:
            typeof parsed.pageBackgroundColor === 'string' && parsed.pageBackgroundColor
              ? parsed.pageBackgroundColor
              : defaults.pageBackgroundColor,
          qrCodeUrl:
            typeof parsed.qrCodeUrl === 'string' ? parsed.qrCodeUrl : defaults.qrCodeUrl,
          paymentMethods: {
            bkash: Boolean(parsed?.paymentMethods?.bkash),
            nagad: Boolean(parsed?.paymentMethods?.nagad),
            rocket: Boolean(parsed?.paymentMethods?.rocket),
            cash: Boolean(parsed?.paymentMethods?.cash),
            bank: Boolean(parsed?.paymentMethods?.bank),
          },
        };
      }
    } catch {
      // ignore
    }
    return defaults;
  });

  const signatureImage = useResolvedImageSource(billData.signatureUrl);
  const watermarkImage = useResolvedImageSource(billData.watermarkUrl);
  const qrCodeImage = useResolvedImageSource(billData.qrCodeUrl);
  const headerLogoImage = useResolvedImageSource(billData.headerLogoUrl);

  const [isExportingImage, setIsExportingImage] = useState<boolean>(false);
  const [isExportingPdfMode, setIsExportingPdfMode] = useState<null | 'portrait' | 'landscape'>(null);
  const [fitScale, setFitScale] = useState<number>(1);
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const [sheetHeight, setSheetHeight] = useState<number>(980);
  const signatureFileRef = useRef<HTMLInputElement>(null);
  const watermarkFileRef = useRef<HTMLInputElement>(null);
  const qrFileRef = useRef<HTMLInputElement>(null);
  const headerLogoFileRef = useRef<HTMLInputElement>(null);
  const previewSheetRef = useRef<HTMLDivElement>(null);
  const previewViewportRef = useRef<HTMLDivElement>(null);
  const zoomBoxRef = useRef<HTMLDivElement>(null);
  const zoomLayerRef = useRef<HTMLDivElement>(null);
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);

  const effectiveScale = manualZoom !== null ? manualZoom : fitScale;

  // Measure viewport & invoice height so preview auto-fits device width cleanly
  useEffect(() => {
    const viewportEl = previewViewportRef.current;
    const sheetEl = previewSheetRef.current;
    if (!viewportEl || !sheetEl) return;

    const updateMeasurements = () => {
      const avail = Math.max(240, viewportEl.clientWidth - 4);
      const nextFit = Math.min(1, Math.max(0.28, Number((avail / 760).toFixed(4))));
      setFitScale(nextFit);
      const h = sheetEl.offsetHeight;
      if (h > 200) {
        setSheetHeight(h);
      }
    };

    updateMeasurements();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        updateMeasurements();
      });
      ro.observe(viewportEl);
      ro.observe(sheetEl);
    }
    window.addEventListener('resize', updateMeasurements);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateMeasurements);
    };
  }, []);

  // Persist form data in localStorage automatically
  useEffect(() => {
    try {
      localStorage.setItem(BILL_STORAGE_KEY, JSON.stringify(billData));
    } catch {
      // ignore
    }
  }, [billData]);

  const updateField = <K extends keyof BillFormData>(key: K, value: BillFormData[K]) => {
    setBillData((prev) => ({ ...prev, [key]: value }));
  };

  const handleAmountChange = (newAmount: string) => {
    setBillData((prev) => ({
      ...prev,
      amount: newAmount,
      cashText: prev.cashAutoFill ? formatAmountDisplay(newAmount, true) : prev.cashText,
    }));
  };

  const handleCashTextChange = (newCashText: string) => {
    setBillData((prev) => ({
      ...prev,
      cashText: newCashText,
      cashAutoFill: false,
    }));
  };

  const handleEnableCashAutoFill = () => {
    setBillData((prev) => ({
      ...prev,
      cashAutoFill: true,
      cashText: formatAmountDisplay(prev.amount, true),
    }));
  };

  const toggleEventCheck = (eventKey: string) => {
    setBillData((prev) => ({
      ...prev,
      checkedEvents: {
        ...prev.checkedEvents,
        [eventKey]: !prev.checkedEvents[eventKey],
      },
    }));
  };

  const updateEventLabel = (eventKey: string, value: string) => {
    setBillData((prev) => ({
      ...prev,
      eventLabels: {
        ...prev.eventLabels,
        [eventKey]: value,
      },
    }));
  };

  const resetEventLabels = () => {
    setBillData((prev) => ({
      ...prev,
      eventLabels: { ...DEFAULT_EVENT_LABELS },
    }));
  };

  const togglePaymentMethod = (
    method: 'bkash' | 'nagad' | 'rocket' | 'cash' | 'bank'
  ) => {
    setBillData((prev) => ({
      ...prev,
      paymentMethods: {
        ...prev.paymentMethods,
        [method]: !prev.paymentMethods[method],
      },
    }));
  };

  const handleImageFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'signatureUrl' | 'watermarkUrl' | 'qrCodeUrl' | 'headerLogoUrl',
    successMsg: string
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onNotify('ছবির সাইজ ৫ মেগাবাইটের কম হতে হবে।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateField(field, reader.result);
        onNotify(successMsg);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResetHeaderLogoPosition = () => {
    setBillData((prev) => ({
      ...prev,
      headerLogoOffsetX: 0,
      headerLogoOffsetY: 0,
      headerLogoZoom: 100,
    }));
  };

  const handleResetSignaturePosition = () => {
    setBillData((prev) => ({
      ...prev,
      signatureOffsetX: 0,
      signatureOffsetY: 0,
      signatureZoom: 100,
    }));
  };

  const handleResetBillForm = () => {
    setBillData(getDefaultBillData());
    onNotify('বিল ফর্ম রিসেট করা হয়েছে।');
  };

  // Filename format: <বিল নং>_<ক্লায়েন্ট নাম>
  const getDownloadFilename = () => {
    const sanitize = (str: string) =>
      str
        .trim()
        .replace(/[\\/:*?"<>|]/g, '_')
        .replace(/\s+/g, '_');

    const billPart = sanitize(billData.billNo);
    const clientPart = sanitize(billData.clientName);

    if (billPart && clientPart) return `${billPart}_${clientPart}`;
    if (billPart) return billPart;
    if (clientPart) return clientPart;
    return 'Bill_Invoice';
  };

  const captureBillCanvas = async (scale = 2.2): Promise<HTMLCanvasElement> => {
    const el = previewSheetRef.current;
    if (!el) throw new Error('প্রিভিউ পাওয়া যায়নি');
    const layerEl = zoomLayerRef.current;
    const boxEl = zoomBoxRef.current;
    const prevTransform = layerEl?.style.transform;
    const prevBoxW = boxEl?.style.width;
    const prevBoxH = boxEl?.style.height;
    if (layerEl) layerEl.style.transform = 'none';
    if (boxEl) {
      boxEl.style.width = '760px';
      boxEl.style.height = 'auto';
    }
    try {
      const { captureElementCanvas } = await import('../utils/pdfExport');
      return await captureElementCanvas(el, { scale });
    } finally {
      if (layerEl && prevTransform !== undefined) layerEl.style.transform = prevTransform;
      if (boxEl) {
        if (prevBoxW !== undefined) boxEl.style.width = prevBoxW;
        if (prevBoxH !== undefined) boxEl.style.height = prevBoxH;
      }
    }
  };

  const downscaleCanvas = (src: HTMLCanvasElement, factor: number): HTMLCanvasElement => {
    if (factor >= 0.99) return src;
    const out = document.createElement('canvas');
    out.width = Math.max(400, Math.round(src.width * factor));
    out.height = Math.max(400, Math.round(src.height * factor));
    const ctx = out.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src, 0, 0, out.width, out.height);
    }
    return out;
  };

  const canvasToJpegBlob = (canvas: HTMLCanvasElement, quality: number): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Image blob conversion failed'));
        },
        'image/jpeg',
        quality
      );
    });
  };

  const handleDownloadBillImage = async () => {
    if (!previewSheetRef.current) return;
    setIsExportingImage(true);
    onNotify('বিল ইমেজ (৩০০ KB-এর মধ্যে) তৈরি হচ্ছে, অপেক্ষা করুন...');
    try {
      const rawCanvas = await captureBillCanvas(2.2);
      const MAX_IMAGE_BYTES = 295 * 1024; // Strictly within 300 KB
      const attempts: Array<{ scaleFactor: number; quality: number }> = [
        { scaleFactor: 1.0, quality: 0.9 },
        { scaleFactor: 1.0, quality: 0.8 },
        { scaleFactor: 1.0, quality: 0.68 },
        { scaleFactor: 0.86, quality: 0.76 },
        { scaleFactor: 0.86, quality: 0.64 },
        { scaleFactor: 0.72, quality: 0.66 },
        { scaleFactor: 0.6, quality: 0.58 },
        { scaleFactor: 0.5, quality: 0.52 },
      ];

      let finalBlob: Blob | null = null;
      for (const attempt of attempts) {
        const candidateCanvas = downscaleCanvas(rawCanvas, attempt.scaleFactor);
        const blob = await canvasToJpegBlob(candidateCanvas, attempt.quality);
        finalBlob = blob;
        if (blob.size <= MAX_IMAGE_BYTES) {
          break;
        }
      }

      if (!finalBlob) {
        throw new Error('ইমেজ তৈরি করা যায়নি');
      }

      const sizeKb = Math.max(1, Math.round(finalBlob.size / 1024));
      const url = URL.createObjectURL(finalBlob);
      const link = document.createElement('a');
      link.download = `${getDownloadFilename()}.jpg`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify(`বিল ইমেজ ডাউনলোড সম্পন্ন (${sizeKb} KB)!`);
    } catch (err) {
      console.error('Bill image export failed:', err);
      onNotify('ইমেজ ডাউনলোডে সমস্যা হয়েছে (দয়া করে ছবির লিংক পাবলিক কিনা যাচাই করুন)।');
    } finally {
      setIsExportingImage(false);
    }
  };

  const handleDownloadBillPdf = async (mode: 'portrait' | 'landscape') => {
    if (!previewSheetRef.current) return;
    setIsExportingPdfMode(mode);
    onNotify(
      mode === 'portrait'
        ? 'A4 পোর্ট্রেট PDF (৩০০ KB-এর মধ্যে) তৈরি হচ্ছে, অপেক্ষা করুন...'
        : 'A4 ল্যান্ডস্কেপ (পাশাপাশি ২টি) PDF তৈরি হচ্ছে, অপেক্ষা করুন...'
    );
    try {
      const [{ jsPDF }, rawCanvas] = await Promise.all([
        import('jspdf'),
        captureBillCanvas(2.0),
      ]);

      const MAX_PDF_BYTES = 295 * 1024; // Strictly within 300 KB

      const buildPdfBuffer = (srcCanvas: HTMLCanvasElement, jpegQuality: number): ArrayBuffer => {
        const imgData = srcCanvas.toDataURL('image/jpeg', jpegQuality);
        const ratio = srcCanvas.width / srcCanvas.height;

        if (mode === 'portrait') {
          const pageW = 210;
          const pageH = 297;
          const margin = 6;
          const usableW = pageW - margin * 2;
          const usableH = pageH - margin * 2;

          let drawW = usableW;
          let drawH = drawW / ratio;
          if (drawH > usableH) {
            drawH = usableH;
            drawW = drawH * ratio;
          }
          const x = (pageW - drawW) / 2;
          const y = (pageH - drawH) / 2;

          const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4',
            compress: true,
          });
          pdf.addImage(imgData, 'JPEG', x, y, drawW, drawH, 'BILL_SHEET', 'MEDIUM');
          return pdf.output('arraybuffer');
        } else {
          const pageW = 297;
          const pageH = 210;
          const margin = 6;
          const centerGap = 8;
          const slotW = (pageW - margin * 2 - centerGap) / 2;
          const slotH = pageH - margin * 2;

          let drawW = slotW;
          let drawH = drawW / ratio;
          if (drawH > slotH) {
            drawH = slotH;
            drawW = drawH * ratio;
          }

          const x1 = margin + (slotW - drawW) / 2;
          const x2 = margin + slotW + centerGap + (slotW - drawW) / 2;
          const y = (pageH - drawH) / 2;

          const pdf = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4',
            compress: true,
          });
          // Shared alias 'BILL_SHEET' embeds the image once and reuses it for both copies
          pdf.addImage(imgData, 'JPEG', x1, y, drawW, drawH, 'BILL_SHEET', 'MEDIUM');
          pdf.addImage(imgData, 'JPEG', x2, y, drawW, drawH, 'BILL_SHEET', 'MEDIUM');
          return pdf.output('arraybuffer');
        }
      };

      const attempts: Array<{ scaleFactor: number; quality: number }> = [
        { scaleFactor: 1.0, quality: 0.85 },
        { scaleFactor: 1.0, quality: 0.74 },
        { scaleFactor: 1.0, quality: 0.62 },
        { scaleFactor: 0.82, quality: 0.72 },
        { scaleFactor: 0.82, quality: 0.6 },
        { scaleFactor: 0.68, quality: 0.62 },
        { scaleFactor: 0.56, quality: 0.55 },
      ];

      let finalBuffer: ArrayBuffer | null = null;
      for (const attempt of attempts) {
        const candidateCanvas = downscaleCanvas(rawCanvas, attempt.scaleFactor);
        const buf = buildPdfBuffer(candidateCanvas, attempt.quality);
        finalBuffer = buf;
        if (buf.byteLength <= MAX_PDF_BYTES) {
          break;
        }
      }

      if (!finalBuffer) {
        throw new Error('PDF তৈরি করা যায়নি');
      }

      const sizeKb = Math.max(1, Math.round(finalBuffer.byteLength / 1024));
      const filename =
        mode === 'portrait'
          ? `${getDownloadFilename()}.pdf`
          : `${getDownloadFilename()}_A4_Landscape_2in1.pdf`;

      const blob = new Blob([finalBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      onNotify(
        mode === 'portrait'
          ? `A4 পোর্ট্রেট বিল PDF ডাউনলোড সম্পন্ন (${sizeKb} KB)!`
          : `A4 ল্যান্ডস্কেপ (পাশাপাশি ২টি) PDF ডাউনলোড সম্পন্ন (${sizeKb} KB)!`
      );
    } catch (err) {
      console.warn('Bill PDF export fallback to print:', err);
      window.print();
    } finally {
      setIsExportingPdfMode(null);
    }
  };

  const formattedAmount = formatAmountDisplay(billData.amount, billData.amountBanglaDigits);

  return (
    <div className="space-y-5">
      {/* Hidden File Inputs for Local Signature, Watermark & QR Upload */}
      <input
        ref={signatureFileRef}
        type="file"
        accept="image/*"
        onChange={(e) =>
          handleImageFileUpload(e, 'signatureUrl', 'স্বাক্ষরের ছবি যুক্ত হয়েছে!')
        }
        className="hidden"
      />
      <input
        ref={watermarkFileRef}
        type="file"
        accept="image/*"
        onChange={(e) =>
          handleImageFileUpload(e, 'watermarkUrl', 'ব্যাকগ্রাউন্ড ওয়াটারমার্ক ছবি যুক্ত হয়েছে!')
        }
        className="hidden"
      />
      <input
        ref={qrFileRef}
        type="file"
        accept="image/*"
        onChange={(e) =>
          handleImageFileUpload(e, 'qrCodeUrl', 'QR কোড ছবি যুক্ত হয়েছে!')
        }
        className="hidden"
      />
      <input
        ref={headerLogoFileRef}
        type="file"
        accept="image/*"
        onChange={(e) =>
          handleImageFileUpload(e, 'headerLogoUrl', 'হেডলাইনের লোগো ছবি যুক্ত হয়েছে!')
        }
        className="hidden"
      />

      {/* ============================================================== */}
      {/* ============== FILL-UP & CHECKMARK INPUT SECTION ============= */}
      {/* ============================================================== */}
      <div className="bg-[#18182b] border border-emerald-500/35 rounded-2xl p-3.5 sm:p-5 shadow-xl space-y-4 print:hidden">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10 flex-wrap">
          <div className="flex items-center gap-2">
            <img
              src="/assets/aistudio/Bill_Logo_831f8727.png"
              alt="বিল"
              className="w-9 h-9 object-contain shrink-0 drop-shadow"
            />
            <div>
              <h3 className="text-sm font-bold text-white">বিল (Invoice) তৈরির তথ্য পূরণ করুন</h3>
              <p className="text-[11px] text-zinc-400">
                তথ্য ও টিক মার্ক দিলে নিচে স্বয়ংক্রিয়ভাবে প্রফেশনাল ইনভয়েস তৈরি হয়ে যাবে
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetBillForm}
            className="bg-zinc-800 hover:bg-red-500/20 text-zinc-300 hover:text-red-300 border border-white/10 hover:border-red-500/40 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <i className="fa-solid fa-rotate-left text-[10px]"></i>
            <span>নতুন বিল / রিসেট</span>
          </button>
        </div>

        {/* Section 1: Headline Sub-line & Bill Meta */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="sm:col-span-2">
            <label className="block text-emerald-300 font-semibold mb-1">
              "বিল (Invoice)" শিরোনামের নিচের লাইন (ঐচ্ছিক):
            </label>
            <input
              type="text"
              value={billData.subHeadline}
              onChange={(e) => updateField('subHeadline', e.target.value)}
              placeholder="লিখলে 'বিল (Invoice)' লেখার নিচে দেখাবে, না লিখলে ফাঁকা থাকবে..."
              className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-emerald-400 outline-none"
            />
          </div>

          <div>
            <label className="block text-zinc-300 font-semibold mb-1">বিল নং:</label>
            <input
              type="text"
              value={billData.billNo}
              onChange={(e) => updateField('billNo', e.target.value)}
              placeholder="যেমন: ১০১ বা INV-2026-01"
              className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-emerald-400 outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-zinc-300 font-semibold">তারিখ:</label>
              <button
                type="button"
                onClick={() =>
                  updateField(
                    'billDate',
                    new Date().toLocaleDateString('bn-BD', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })
                  )
                }
                className="text-[10px] text-cyan-300 hover:underline cursor-pointer"
              >
                আজকের তারিখ দিন
              </button>
            </div>
            <input
              type="text"
              value={billData.billDate}
              onChange={(e) => updateField('billDate', e.target.value)}
              placeholder="যেমন: ০৩ ডিসেম্বর ২০২৬"
              className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-emerald-400 outline-none"
            />
          </div>
        </div>

        {/* Color Controls (Header Divider + Outer Sheet Border + Table Headline + Footer Color) */}
        <div className="bg-[#121222] border border-white/10 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {/* Header Bottom Border Color */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-amber-300 font-bold text-[11px] flex items-center gap-1.5">
                <i className="fa-solid fa-minus"></i>
                <span>"বিল (Invoice)" নিচের বর্ডার:</span>
              </span>
              <input
                type="color"
                value={billData.headerBorderColor}
                onChange={(e) => updateField('headerBorderColor', e.target.value)}
                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0"
                title="কালার পরিবর্তন করুন"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={`hdr-${preset.hex}`}
                  type="button"
                  onClick={() => updateField('headerBorderColor', preset.hex)}
                  className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                    billData.headerBorderColor.toLowerCase() === preset.hex.toLowerCase()
                      ? 'border-white scale-115 shadow'
                      : 'border-white/25 hover:scale-110'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                  title={preset.label}
                />
              ))}
            </div>
          </div>

          {/* Outer Sheet Border Color */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-cyan-300 font-bold text-[11px] flex items-center gap-1.5">
                <i className="fa-regular fa-square"></i>
                <span>চারপাশের বর্ডার কালার:</span>
              </span>
              <input
                type="color"
                value={billData.outerBorderColor}
                onChange={(e) => updateField('outerBorderColor', e.target.value)}
                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0"
                title="চারপাশের বর্ডার কালার বেছে নিন"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={`outer-${preset.hex}`}
                  type="button"
                  onClick={() => updateField('outerBorderColor', preset.hex)}
                  className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                    billData.outerBorderColor.toLowerCase() === preset.hex.toLowerCase()
                      ? 'border-white scale-115 shadow'
                      : 'border-white/25 hover:scale-110'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                  title={preset.label}
                />
              ))}
            </div>
          </div>

          {/* Table Headline Color */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-emerald-300 font-bold text-[11px] flex items-center gap-1.5">
                <i className="fa-solid fa-table"></i>
                <span>টেবিলের হেডলাইনের কালার:</span>
              </span>
              <input
                type="color"
                value={billData.tableHeaderColor}
                onChange={(e) => updateField('tableHeaderColor', e.target.value)}
                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0"
                title="টেবিলের হেডলাইনের কালার বেছে নিন"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={`tbl-${preset.hex}`}
                  type="button"
                  onClick={() => updateField('tableHeaderColor', preset.hex)}
                  className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                    billData.tableHeaderColor.toLowerCase() === preset.hex.toLowerCase()
                      ? 'border-white scale-115 shadow'
                      : 'border-white/25 hover:scale-110'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                  title={preset.label}
                />
              ))}
            </div>
          </div>

          {/* Footer Solid Color */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-pink-300 font-bold text-[11px] flex items-center gap-1.5">
                <i className="fa-solid fa-fill-drip"></i>
                <span>ফুটারের কালার:</span>
              </span>
              <input
                type="color"
                value={billData.footerColor}
                onChange={(e) => updateField('footerColor', e.target.value)}
                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0"
                title="ফুটারের কালার পরিবর্তন করুন"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={`ftr-${preset.hex}`}
                  type="button"
                  onClick={() => updateField('footerColor', preset.hex)}
                  className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                    billData.footerColor.toLowerCase() === preset.hex.toLowerCase()
                      ? 'border-white scale-115 shadow'
                      : 'border-white/25 hover:scale-110'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                  title={preset.label}
                />
              ))}
            </div>
          </div>

          {/* Bill Background Page Color */}
          <div className="space-y-1.5 sm:col-span-2 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sky-300 font-bold text-[11px] flex items-center gap-1.5">
                <i className="fa-solid fa-file-invoice"></i>
                <span>বিলের পেজ ব্যাকগ্রাউন্ড কালার:</span>
              </span>
              <input
                type="color"
                value={billData.pageBackgroundColor}
                onChange={(e) => updateField('pageBackgroundColor', e.target.value)}
                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0"
                title="বিলের পেজ ব্যাকগ্রাউন্ড কালার পরিবর্তন করুন"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {PAGE_BG_PRESETS.map((preset) => (
                <button
                  key={`page-bg-${preset.hex}`}
                  type="button"
                  onClick={() => updateField('pageBackgroundColor', preset.hex)}
                  className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                    billData.pageBackgroundColor.toLowerCase() === preset.hex.toLowerCase()
                      ? 'border-amber-400 scale-115 shadow'
                      : 'border-white/30 hover:scale-110'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                  title={preset.label}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Optional Headline Right Logo Image (Drive Link + Position & Zoom Controls) */}
        <div className="bg-[#121222] border border-white/10 rounded-xl p-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
              <i className="fa-solid fa-star"></i>
              <span>বিল হেডলাইনের ডান পাশের লোগো (ঐচ্ছিক):</span>
            </span>
            <button
              type="button"
              onClick={() => headerLogoFileRef.current?.click()}
              className="bg-amber-500/20 hover:bg-amber-500 text-amber-200 hover:text-black border border-amber-500/40 px-2.5 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-all"
            >
              <i className="fa-solid fa-upload"></i>
              <span>ডিভাইস থেকে লোগো</span>
            </button>
          </div>

          <div>
            <label className="block text-zinc-300 font-semibold mb-1">
              লোগো ছবির গুগল ড্রাইভ লিংক (না দিলে ফাঁকা থাকবে):
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={billData.headerLogoUrl}
                onChange={(e) => updateField('headerLogoUrl', e.target.value)}
                placeholder="https://drive.google.com/file/d/... অথবা লোগো ইমেজ লিংক দিন"
                className="flex-1 bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none"
              />
              {billData.headerLogoUrl && (
                <button
                  type="button"
                  onClick={() => updateField('headerLogoUrl', '')}
                  className="px-2.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white text-xs cursor-pointer"
                  title="লোগো মুছুন"
                >
                  <i className="fa-solid fa-trash"></i>
                </button>
              )}
            </div>
          </div>

          {billData.headerLogoUrl.trim() && (
            <div className="bg-[#18182b] border border-amber-500/30 rounded-xl p-2.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-amber-200">
                  হেডলাইন লোগো অ্যাডজাস্ট করুন:
                </span>
                <button
                  type="button"
                  onClick={handleResetHeaderLogoPosition}
                  className="text-[10px] text-cyan-300 hover:underline cursor-pointer"
                >
                  অবস্থান রিসেট
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="bg-[#10101c] p-2 rounded-lg border border-white/10 space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-zinc-300 font-semibold">
                    <span>উপরে / নিচে</span>
                    <span className="font-mono text-amber-300">{billData.headerLogoOffsetY}px</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateField('headerLogoOffsetY', Math.max(-60, billData.headerLogoOffsetY - 3))
                      }
                      className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-white flex items-center justify-center cursor-pointer"
                      title="উপরে"
                    >
                      <i className="fa-solid fa-arrow-up text-[10px]"></i>
                    </button>
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      value={billData.headerLogoOffsetY}
                      onChange={(e) => updateField('headerLogoOffsetY', Number(e.target.value))}
                      className="flex-1 accent-amber-400 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateField('headerLogoOffsetY', Math.min(60, billData.headerLogoOffsetY + 3))
                      }
                      className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-white flex items-center justify-center cursor-pointer"
                      title="নিচে"
                    >
                      <i className="fa-solid fa-arrow-down text-[10px]"></i>
                    </button>
                  </div>
                </div>

                <div className="bg-[#10101c] p-2 rounded-lg border border-white/10 space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-zinc-300 font-semibold">
                    <span>ডানে / বামে</span>
                    <span className="font-mono text-amber-300">{billData.headerLogoOffsetX}px</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateField('headerLogoOffsetX', Math.max(-90, billData.headerLogoOffsetX - 4))
                      }
                      className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-white flex items-center justify-center cursor-pointer"
                      title="বামে"
                    >
                      <i className="fa-solid fa-arrow-left text-[10px]"></i>
                    </button>
                    <input
                      type="range"
                      min={-90}
                      max={90}
                      value={billData.headerLogoOffsetX}
                      onChange={(e) => updateField('headerLogoOffsetX', Number(e.target.value))}
                      className="flex-1 accent-amber-400 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateField('headerLogoOffsetX', Math.min(90, billData.headerLogoOffsetX + 4))
                      }
                      className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-white flex items-center justify-center cursor-pointer"
                      title="ডানে"
                    >
                      <i className="fa-solid fa-arrow-right text-[10px]"></i>
                    </button>
                  </div>
                </div>

                <div className="bg-[#10101c] p-2 rounded-lg border border-white/10 space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-zinc-300 font-semibold">
                    <span>জুম ইন / আউট</span>
                    <span className="font-mono text-amber-300">{billData.headerLogoZoom}%</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateField('headerLogoZoom', Math.max(40, billData.headerLogoZoom - 10))
                      }
                      className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-white flex items-center justify-center cursor-pointer"
                      title="জুম আউট"
                    >
                      <i className="fa-solid fa-magnifying-glass-minus text-[10px]"></i>
                    </button>
                    <input
                      type="range"
                      min={40}
                      max={220}
                      value={billData.headerLogoZoom}
                      onChange={(e) => updateField('headerLogoZoom', Number(e.target.value))}
                      className="flex-1 accent-amber-400 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateField('headerLogoZoom', Math.min(220, billData.headerLogoZoom + 10))
                      }
                      className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-amber-500 hover:text-black text-white flex items-center justify-center cursor-pointer"
                      title="জুম ইন"
                    >
                      <i className="fa-solid fa-magnifying-glass-plus text-[10px]"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Section 2: Client Information (নাম | স্থান, মোবাইল | অনুষ্ঠানের নাম) */}
        <div className="bg-[#121222] border border-white/10 rounded-xl p-3 space-y-3 text-xs">
          <div className="text-center font-bold text-[#00d2ff] text-xs tracking-wide border-b border-white/10 pb-1.5">
            ক্লায়েন্ট ইনফরমেশন
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-zinc-300 font-semibold mb-1">নাম:</label>
              <input
                type="text"
                value={billData.clientName}
                onChange={(e) => updateField('clientName', e.target.value)}
                placeholder="ক্লায়েন্টের নাম..."
                className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
              />
            </div>
            <div>
              <label className="block text-zinc-300 font-semibold mb-1">স্থান:</label>
              <input
                type="text"
                value={billData.venue}
                onChange={(e) => updateField('venue', e.target.value)}
                placeholder="অনুষ্ঠানের স্থান..."
                className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
              />
            </div>
            <div>
              <label className="block text-zinc-300 font-semibold mb-1">মোবাইল:</label>
              <input
                type="tel"
                value={billData.clientMobile}
                onChange={(e) => updateField('clientMobile', e.target.value)}
                placeholder="+8801..."
                className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
              />
            </div>
            <div>
              <label className="block text-zinc-300 font-semibold mb-1">অনুষ্ঠানের নাম:</label>
              <input
                type="text"
                value={billData.eventName}
                onChange={(e) => updateField('eventName', e.target.value)}
                placeholder="অনুষ্ঠানের নাম..."
                className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
              />
            </div>
          </div>

          {/* অনুষ্ঠানের ধরন (Checkboxes + Editable Labels) */}
          <div className="pt-2 border-t border-white/10">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-center font-bold text-amber-300 text-xs flex-1">
                অনুষ্ঠানের ধরন (টিক মার্ক দিন ও চাইলে লেখা এডিট করুন)
              </div>
              <button
                type="button"
                onClick={resetEventLabels}
                className="text-[10px] text-cyan-300 hover:underline shrink-0 cursor-pointer"
                title="অনুষ্ঠানের ধরনের নাম ডিফল্টে ফিরিয়ে নিন"
              >
                নাম রিসেট
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {EVENT_CHECKBOX_PAIRS.map((pair) => (
                <React.Fragment key={pair.left.key}>
                  <div
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-[11px] transition-all ${
                      billData.checkedEvents[pair.left.key]
                        ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200 font-bold'
                        : 'bg-[#18182b] border-white/10 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(billData.checkedEvents[pair.left.key])}
                      onChange={() => toggleEventCheck(pair.left.key)}
                      className="accent-emerald-400 w-3.5 h-3.5 shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={billData.eventLabels[pair.left.key] ?? pair.left.label}
                      onChange={(e) => updateEventLabel(pair.left.key, e.target.value)}
                      className="w-full min-w-0 bg-transparent border-b border-white/10 focus:border-emerald-400 outline-none py-0.5 text-[11px] text-current"
                    />
                  </div>

                  {pair.right ? (
                    <div
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-[11px] transition-all ${
                        billData.checkedEvents[pair.right.key]
                          ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200 font-bold'
                          : 'bg-[#18182b] border-white/10 text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(billData.checkedEvents[pair.right.key])}
                        onChange={() => toggleEventCheck(pair.right!.key)}
                        className="accent-emerald-400 w-3.5 h-3.5 shrink-0 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={billData.eventLabels[pair.right.key] ?? pair.right.label}
                        onChange={(e) => updateEventLabel(pair.right!.key, e.target.value)}
                        className="w-full min-w-0 bg-transparent border-b border-white/10 focus:border-emerald-400 outline-none py-0.5 text-[11px] text-current"
                      />
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={billData.otherEventText}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBillData((prev) => ({
                          ...prev,
                          otherEventText: val,
                          checkedEvents: {
                            ...prev.checkedEvents,
                            other: val.trim() ? true : prev.checkedEvents.other,
                          },
                        }));
                      }}
                      placeholder="অন্যান্য অনুষ্ঠানের নাম লিখুন..."
                      className="w-full bg-[#10101c] border border-white/15 rounded-xl px-2.5 py-1.5 text-[11px] text-white focus:border-emerald-400 outline-none"
                    />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>

        {/* Section 3: Table Details & Payment Methods */}
        <div className="bg-[#121222] border border-white/10 rounded-xl p-3 space-y-3 text-xs">
          <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
            <i className="fa-solid fa-table"></i>
            <span>বিলের বিবরণ ও এমাউন্ট (৩x৩ টেবিল):</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-zinc-300 font-semibold mb-1">বিবরণ (ক্রম ১):</label>
              <textarea
                rows={2}
                value={billData.itemDescription}
                onChange={(e) => updateField('itemDescription', e.target.value)}
                placeholder="ম্যাজিক শো / সার্ভিসের বিবরণ লিখুন..."
                className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none resize-y"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1 gap-1">
                <label className="text-zinc-300 font-semibold">এমাউন্ট (৳):</label>
                <label className="flex items-center gap-1 text-[10px] text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={billData.amountBanglaDigits}
                    onChange={(e) => updateField('amountBanglaDigits', e.target.checked)}
                    className="accent-amber-400 w-3 h-3 cursor-pointer"
                  />
                  <span>বাংলা সংখ্যা (০-৯)</span>
                </label>
              </div>
              <input
                type="text"
                value={billData.amount}
                onChange={(e) => handleAmountChange(e.target.value)}
                placeholder="যেমন: ১৫,০০০"
                className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-zinc-300 font-semibold mb-1">কথায়:</label>
            <input
              type="text"
              value={billData.inWords}
              onChange={(e) => updateField('inWords', e.target.value)}
              placeholder="যেমন: পনেরো হাজার টাকা মাত্র"
              className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none"
            />
          </div>

          {/* Payment Method (বিকাশ, নগদ, রকেট, ক্যাশ, ব্যাংক অ্যাকাউন্ট) */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="text-[11px] font-bold text-cyan-300">পেমেন্ট পদ্ধতি (টিক মার্ক দিন):</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              <div
                className={`p-2 rounded-xl border space-y-1.5 ${
                  billData.paymentMethods.bkash
                    ? 'bg-pink-500/15 border-pink-400/50'
                    : 'bg-[#18182b] border-white/10'
                }`}
              >
                <label className="flex items-center gap-2 font-bold text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={billData.paymentMethods.bkash}
                    onChange={() => togglePaymentMethod('bkash')}
                    className="accent-pink-500 w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>বিকাশ:</span>
                </label>
                <input
                  type="text"
                  value={billData.bkashText}
                  onChange={(e) => updateField('bkashText', e.target.value)}
                  className="w-full bg-[#10101c] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-white outline-none"
                />
              </div>

              <div
                className={`p-2 rounded-xl border space-y-1.5 ${
                  billData.paymentMethods.nagad
                    ? 'bg-orange-500/15 border-orange-400/50'
                    : 'bg-[#18182b] border-white/10'
                }`}
              >
                <label className="flex items-center gap-2 font-bold text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={billData.paymentMethods.nagad}
                    onChange={() => togglePaymentMethod('nagad')}
                    className="accent-orange-500 w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>নগদ:</span>
                </label>
                <input
                  type="text"
                  value={billData.nagadText}
                  onChange={(e) => updateField('nagadText', e.target.value)}
                  placeholder="নগদ নম্বর লিখুন..."
                  className="w-full bg-[#10101c] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-white outline-none"
                />
              </div>

              <div
                className={`p-2 rounded-xl border space-y-1.5 ${
                  billData.paymentMethods.rocket
                    ? 'bg-purple-500/15 border-purple-400/50'
                    : 'bg-[#18182b] border-white/10'
                }`}
              >
                <label className="flex items-center gap-2 font-bold text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={billData.paymentMethods.rocket}
                    onChange={() => togglePaymentMethod('rocket')}
                    className="accent-purple-500 w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>রকেট:</span>
                </label>
                <input
                  type="text"
                  value={billData.rocketText}
                  onChange={(e) => updateField('rocketText', e.target.value)}
                  placeholder="রকেট নম্বর লিখুন..."
                  className="w-full bg-[#10101c] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-white outline-none"
                />
              </div>

              <div
                className={`p-2 rounded-xl border space-y-1.5 ${
                  billData.paymentMethods.cash
                    ? 'bg-emerald-500/15 border-emerald-400/50'
                    : 'bg-[#18182b] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <label className="flex items-center gap-2 font-bold text-zinc-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={billData.paymentMethods.cash}
                      onChange={() => togglePaymentMethod('cash')}
                      className="accent-emerald-500 w-3.5 h-3.5 cursor-pointer"
                    />
                    <span>ক্যাশ:</span>
                  </label>
                  {billData.cashAutoFill ? (
                    <span className="text-[9px] text-emerald-300 font-semibold">অটো-ফিল</span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleEnableCashAutoFill}
                      className="text-[9px] text-cyan-300 hover:underline cursor-pointer"
                    >
                      অটো-ফিল দিন
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={billData.cashText}
                  onChange={(e) => handleCashTextChange(e.target.value)}
                  placeholder="এমাউন্ট লিখলে অটো-ফিল হবে..."
                  className="w-full bg-[#10101c] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-white outline-none"
                />
              </div>

              <div
                className={`p-2 rounded-xl border space-y-1.5 sm:col-span-2 lg:col-span-2 ${
                  billData.paymentMethods.bank
                    ? 'bg-cyan-500/15 border-cyan-400/50'
                    : 'bg-[#18182b] border-white/10'
                }`}
              >
                <label className="flex items-center gap-2 font-bold text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={billData.paymentMethods.bank}
                    onChange={() => togglePaymentMethod('bank')}
                    className="accent-cyan-500 w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>ব্যাংক অ্যাকাউন্ট:</span>
                </label>
                <input
                  type="text"
                  value={billData.bankText}
                  onChange={(e) => updateField('bankText', e.target.value)}
                  className="w-full bg-[#10101c] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-white outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: QR Code Image (Dead-Center Between Payment Method & Signature) */}
        <div className="bg-[#121222] border border-white/10 rounded-xl p-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
              <i className="fa-solid fa-qrcode"></i>
              <span>পেমেন্ট ও স্বাক্ষরের মাঝখানের QR কোড ছবি:</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateField('qrCodeUrl', getSampleQrDataUrl())}
                className="bg-amber-500/20 hover:bg-amber-500 text-amber-200 hover:text-black border border-amber-500/40 px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-all"
              >
                স্যাম্পল QR
              </button>
              <button
                type="button"
                onClick={() => qrFileRef.current?.click()}
                className="bg-emerald-500/20 hover:bg-emerald-500 text-emerald-200 hover:text-black border border-emerald-500/40 px-2.5 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-all"
              >
                <i className="fa-solid fa-upload"></i>
                <span>ডিভাইস থেকে QR</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-zinc-300 font-semibold mb-1">
                QR কোড ছবির গুগল ড্রাইভ লিংক:
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={billData.qrCodeUrl.startsWith('data:image/png;base64') ? '' : billData.qrCodeUrl}
                  onChange={(e) => updateField('qrCodeUrl', e.target.value)}
                  placeholder="গুগল ড্রাইভ QR ছবির লিংক দিন (বর্তমানে স্যাম্পল QR দেওয়া আছে)..."
                  className="flex-1 bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none"
                />
                {billData.qrCodeUrl && (
                  <button
                    type="button"
                    onClick={() => updateField('qrCodeUrl', '')}
                    className="px-2.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white text-xs cursor-pointer"
                    title="QR ছবি মুছুন"
                  >
                    <i className="fa-solid fa-trash"></i>
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-zinc-300 font-semibold mb-1">
                QR ছবির নিচের লেখা (ঐচ্ছিক):
              </label>
              <input
                type="text"
                value={billData.qrCodeLabel}
                onChange={(e) => updateField('qrCodeLabel', e.target.value)}
                placeholder="যেমন: স্ক্যান করুন (QR)"
                className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none"
              />
            </div>
          </div>
        </div>

        {/* Section 5: Center Background Watermark Image (Google Drive Link + Transparency Control) */}
        <div className="bg-[#121222] border border-white/10 rounded-xl p-3 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-cyan-300 flex items-center gap-1.5">
              <i className="fa-solid fa-image"></i>
              <span>বিলের মাঝখানের ব্যাকগ্রাউন্ড ছবি / ওয়াটারমার্ক:</span>
            </span>
            <button
              type="button"
              onClick={() => watermarkFileRef.current?.click()}
              className="bg-cyan-500/20 hover:bg-cyan-500 text-cyan-200 hover:text-black border border-cyan-500/40 px-2.5 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-all"
            >
              <i className="fa-solid fa-upload"></i>
              <span>ডিভাইস থেকে ছবি</span>
            </button>
          </div>

          <div>
            <label className="block text-zinc-300 font-semibold mb-1">
              ব্যাকগ্রাউন্ড ছবির গুগল ড্রাইভ লিংক:
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={billData.watermarkUrl}
                onChange={(e) => updateField('watermarkUrl', e.target.value)}
                placeholder="https://drive.google.com/file/d/... অথবা ইমেজ লিংক দিন"
                className="flex-1 bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-cyan-400 outline-none"
              />
              {billData.watermarkUrl && (
                <button
                  type="button"
                  onClick={() => updateField('watermarkUrl', '')}
                  className="px-2.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white text-xs cursor-pointer"
                  title="ব্যাকগ্রাউন্ড ছবি মুছুন"
                >
                  <i className="fa-solid fa-trash"></i>
                </button>
              )}
            </div>
          </div>

          {billData.watermarkUrl.trim() && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#18182b] border border-cyan-500/30 rounded-xl p-2.5">
              <div className="bg-[#10101c] p-2 rounded-lg border border-white/10 space-y-1">
                <div className="flex items-center justify-between text-[10px] text-zinc-300 font-semibold">
                  <span>ট্রান্সপারেন্ট (স্বচ্ছতা কমানো/বাড়ানো)</span>
                  <span className="font-mono text-cyan-300">{billData.watermarkOpacity}%</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateField('watermarkOpacity', Math.max(2, billData.watermarkOpacity - 2))
                    }
                    className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-cyan-500 hover:text-black text-white flex items-center justify-center cursor-pointer"
                    title="হালকা করুন"
                  >
                    <i className="fa-solid fa-minus text-[10px]"></i>
                  </button>
                  <input
                    type="range"
                    min={2}
                    max={70}
                    value={billData.watermarkOpacity}
                    onChange={(e) => updateField('watermarkOpacity', Number(e.target.value))}
                    className="flex-1 accent-cyan-400 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateField('watermarkOpacity', Math.min(70, billData.watermarkOpacity + 2))
                    }
                    className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-cyan-500 hover:text-black text-white flex items-center justify-center cursor-pointer"
                    title="গাঢ় করুন"
                  >
                    <i className="fa-solid fa-plus text-[10px]"></i>
                  </button>
                </div>
              </div>

              <div className="bg-[#10101c] p-2 rounded-lg border border-white/10 space-y-1">
                <div className="flex items-center justify-between text-[10px] text-zinc-300 font-semibold">
                  <span>ব্যাকগ্রাউন্ড ছবির সাইজ</span>
                  <span className="font-mono text-cyan-300">{billData.watermarkScale}%</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateField('watermarkScale', Math.max(25, billData.watermarkScale - 5))
                    }
                    className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-cyan-500 hover:text-black text-white flex items-center justify-center cursor-pointer"
                    title="ছোট করুন"
                  >
                    <i className="fa-solid fa-magnifying-glass-minus text-[10px]"></i>
                  </button>
                  <input
                    type="range"
                    min={25}
                    max={95}
                    value={billData.watermarkScale}
                    onChange={(e) => updateField('watermarkScale', Number(e.target.value))}
                    className="flex-1 accent-cyan-400 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateField('watermarkScale', Math.min(95, billData.watermarkScale + 5))
                    }
                    className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-cyan-500 hover:text-black text-white flex items-center justify-center cursor-pointer"
                    title="বড় করুন"
                  >
                    <i className="fa-solid fa-magnifying-glass-plus text-[10px]"></i>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Section 6: Signature Image & Editable Signer Details */}
        <div className="bg-[#121222] border border-white/10 rounded-xl p-3 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-purple-300 flex items-center gap-1.5">
              <i className="fa-solid fa-signature"></i>
              <span>স্বাক্ষরের ছবি ও প্রদানকারীর তথ্য (নিচের ডান পাশ):</span>
            </span>
            <button
              type="button"
              onClick={() => signatureFileRef.current?.click()}
              className="bg-purple-500/20 hover:bg-purple-500 text-purple-200 hover:text-white border border-purple-500/40 px-2.5 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-all"
            >
              <i className="fa-solid fa-upload"></i>
              <span>ফোন থেকে স্বাক্ষর আপলোড</span>
            </button>
          </div>

          <div>
            <label className="block text-zinc-300 font-semibold mb-1">
              স্বাক্ষরের ছবির লিংক (গুগল ড্রাইভ ইমেজ লিংক):
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={billData.signatureUrl}
                onChange={(e) => updateField('signatureUrl', e.target.value)}
                placeholder="https://drive.google.com/file/d/... অথবা ছবির লিংক দিন"
                className="flex-1 bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-purple-400 outline-none"
              />
              {billData.signatureUrl && (
                <button
                  type="button"
                  onClick={() => updateField('signatureUrl', '')}
                  className="px-2.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white text-xs cursor-pointer"
                  title="স্বাক্ষর মুছুন"
                >
                  <i className="fa-solid fa-trash"></i>
                </button>
              )}
            </div>
          </div>

          {billData.signatureUrl.trim() && (
            <div className="bg-[#18182b] border border-purple-500/30 rounded-xl p-2.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-purple-200">
                  স্বাক্ষরের ছবি অ্যাডজাস্ট করুন:
                </span>
                <button
                  type="button"
                  onClick={handleResetSignaturePosition}
                  className="text-[10px] text-cyan-300 hover:underline cursor-pointer"
                >
                  অবস্থান রিসেট
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="bg-[#10101c] p-2 rounded-lg border border-white/10 space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-zinc-300 font-semibold">
                    <span>উপরে / নিচে</span>
                    <span className="font-mono text-amber-300">{billData.signatureOffsetY}px</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateField('signatureOffsetY', Math.max(-60, billData.signatureOffsetY - 3))
                      }
                      className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-purple-500 text-white flex items-center justify-center cursor-pointer"
                      title="উপরে"
                    >
                      <i className="fa-solid fa-arrow-up text-[10px]"></i>
                    </button>
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      value={billData.signatureOffsetY}
                      onChange={(e) => updateField('signatureOffsetY', Number(e.target.value))}
                      className="flex-1 accent-purple-400 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateField('signatureOffsetY', Math.min(60, billData.signatureOffsetY + 3))
                      }
                      className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-purple-500 text-white flex items-center justify-center cursor-pointer"
                      title="নিচে"
                    >
                      <i className="fa-solid fa-arrow-down text-[10px]"></i>
                    </button>
                  </div>
                </div>

                <div className="bg-[#10101c] p-2 rounded-lg border border-white/10 space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-zinc-300 font-semibold">
                    <span>ডানে / বামে</span>
                    <span className="font-mono text-amber-300">{billData.signatureOffsetX}px</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateField('signatureOffsetX', Math.max(-90, billData.signatureOffsetX - 4))
                      }
                      className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-purple-500 text-white flex items-center justify-center cursor-pointer"
                      title="বামে"
                    >
                      <i className="fa-solid fa-arrow-left text-[10px]"></i>
                    </button>
                    <input
                      type="range"
                      min={-90}
                      max={90}
                      value={billData.signatureOffsetX}
                      onChange={(e) => updateField('signatureOffsetX', Number(e.target.value))}
                      className="flex-1 accent-purple-400 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateField('signatureOffsetX', Math.min(90, billData.signatureOffsetX + 4))
                      }
                      className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-purple-500 text-white flex items-center justify-center cursor-pointer"
                      title="ডানে"
                    >
                      <i className="fa-solid fa-arrow-right text-[10px]"></i>
                    </button>
                  </div>
                </div>

                <div className="bg-[#10101c] p-2 rounded-lg border border-white/10 space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-zinc-300 font-semibold">
                    <span>জুম ইন / আউট</span>
                    <span className="font-mono text-amber-300">{billData.signatureZoom}%</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateField('signatureZoom', Math.max(40, billData.signatureZoom - 10))
                      }
                      className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-purple-500 text-white flex items-center justify-center cursor-pointer"
                      title="জুম আউট"
                    >
                      <i className="fa-solid fa-magnifying-glass-minus text-[10px]"></i>
                    </button>
                    <input
                      type="range"
                      min={40}
                      max={220}
                      value={billData.signatureZoom}
                      onChange={(e) => updateField('signatureZoom', Number(e.target.value))}
                      className="flex-1 accent-purple-400 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateField('signatureZoom', Math.min(220, billData.signatureZoom + 10))
                      }
                      className="w-7 h-7 rounded-lg bg-[#222238] hover:bg-purple-500 text-white flex items-center justify-center cursor-pointer"
                      title="জুম ইন"
                    >
                      <i className="fa-solid fa-magnifying-glass-plus text-[10px]"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Editable Signer Text */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-zinc-300 font-semibold mb-1">নাম (স্বাক্ষরের নিচে):</label>
              <input
                type="text"
                value={billData.signerName}
                onChange={(e) => updateField('signerName', e.target.value)}
                className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-purple-400 outline-none"
              />
            </div>
            <div>
              <label className="block text-zinc-300 font-semibold mb-1">পদবি / পরিচয়:</label>
              <input
                type="text"
                value={billData.signerTitle}
                onChange={(e) => updateField('signerTitle', e.target.value)}
                className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-purple-400 outline-none"
              />
            </div>
            <div>
              <label className="block text-zinc-300 font-semibold mb-1">ফোন:</label>
              <input
                type="text"
                value={billData.signerPhone}
                onChange={(e) => updateField('signerPhone', e.target.value)}
                className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-purple-400 outline-none"
              />
            </div>
          </div>
        </div>

        {/* Section 7: Footer Text */}
        <div className="bg-[#121222] border border-white/10 rounded-xl p-3 text-xs">
          <label className="block text-pink-300 font-bold mb-1.5 flex items-center gap-1.5">
            <i className="fa-solid fa-window-minimize"></i>
            <span>বিলের নিচের ফুটার লেখা:</span>
          </label>
          <input
            type="text"
            value={billData.footerText}
            onChange={(e) => updateField('footerText', e.target.value)}
            placeholder="ফুটারে যা দেখাতে চান তা লিখুন (যেমন: ধন্যবাদ! আবার দেখা হবে / ঠিকানা / ওয়েবসাইট)..."
            className="w-full bg-[#10101c] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-pink-400 outline-none"
          />
        </div>
      </div>

      {/* ============================================================== */}
      {/* ==================== LIVE BILL PREVIEW ======================= */}
      {/* ============================================================== */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-1 flex-wrap print:hidden">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
            <i className="fa-solid fa-eye"></i>
            <span>বিল (Invoice) প্রিভিউ:</span>
          </div>

          {/* Mobile & Desktop Zoom In / Out + Device Auto-Fit Toolbar */}
          <div className="flex items-center gap-1.5 bg-[#18182b] border border-white/15 rounded-xl px-2 py-1 shadow-md">
            <button
              type="button"
              onClick={() =>
                setManualZoom((prev) => {
                  const base = prev !== null ? prev : fitScale;
                  return Math.max(0.25, Number((base - 0.1).toFixed(2)));
                })
              }
              className="w-7 h-7 rounded-lg bg-[#22223a] hover:bg-amber-500 hover:text-black text-zinc-200 flex items-center justify-center transition-colors cursor-pointer"
              title="জুম আউট (-)"
              aria-label="জুম আউট"
            >
              <i className="fa-solid fa-magnifying-glass-minus text-xs"></i>
            </button>

            <button
              type="button"
              onClick={() => setManualZoom(null)}
              className="px-2 py-1 rounded-lg bg-[#121222] border border-white/10 text-[11px] font-mono font-bold text-cyan-300 hover:border-cyan-400/60 transition-colors cursor-pointer min-w-[50px] text-center"
              title="ডিভাইস স্ক্রিন অনুযায়ী ফিট করুন"
            >
              {Math.round(effectiveScale * 100)}%
            </button>

            <button
              type="button"
              onClick={() =>
                setManualZoom((prev) => {
                  const base = prev !== null ? prev : fitScale;
                  return Math.min(1.8, Number((base + 0.1).toFixed(2)));
                })
              }
              className="w-7 h-7 rounded-lg bg-[#22223a] hover:bg-amber-500 hover:text-black text-zinc-200 flex items-center justify-center transition-colors cursor-pointer"
              title="জুম ইন (+)"
              aria-label="জুম ইন"
            >
              <i className="fa-solid fa-magnifying-glass-plus text-xs"></i>
            </button>

            {manualZoom !== null && (
              <button
                type="button"
                onClick={() => setManualZoom(null)}
                className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-black border border-emerald-500/40 text-[10px] font-bold transition-colors cursor-pointer"
                title="ডিভাইস স্ক্রিনে ফিট করুন"
              >
                অটো ফিট
              </button>
            )}
          </div>
        </div>

        <div
          ref={previewViewportRef}
          onTouchStart={(e) => {
            if (e.touches.length === 2) {
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              pinchStartRef.current = {
                dist: Math.hypot(dx, dy),
                scale: effectiveScale,
              };
            }
          }}
          onTouchMove={(e) => {
            if (e.touches.length === 2 && pinchStartRef.current) {
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              const dist = Math.hypot(dx, dy);
              if (pinchStartRef.current.dist > 10) {
                const ratio = dist / pinchStartRef.current.dist;
                const next = Math.min(1.8, Math.max(0.25, Number((pinchStartRef.current.scale * ratio).toFixed(2))));
                setManualZoom(next);
              }
            }
          }}
          onTouchEnd={() => {
            pinchStartRef.current = null;
          }}
          className="w-full overflow-x-auto pb-2 flex justify-start touch-pan-x touch-pan-y"
        >
          <div
            ref={zoomBoxRef}
            style={{
              width: `${Math.round(760 * effectiveScale)}px`,
              height: `${Math.round(sheetHeight * effectiveScale)}px`,
              flexShrink: 0,
              position: 'relative',
              margin: '0 auto',
            }}
          >
            <div
              ref={zoomLayerRef}
              style={{
                width: '760px',
                transform: `scale(${effectiveScale})`,
                transformOrigin: 'top left',
              }}
            >
              {/* Outer 4px bleed wrapper ensures Image and PDF capture the full thick 4-sided border identically */}
              <div
                ref={previewSheetRef}
                id="khosra-bill-preview-sheet"
                style={{
                  width: '760px',
                  minWidth: '760px',
                  backgroundColor: '#ffffff',
                  padding: '4px',
                  boxSizing: 'border-box',
                  fontFamily: "'Aikya', 'Hind Siliguri', sans-serif",
                  boxShadow: '0 22px 55px rgba(0, 0, 0, 0.38)',
                  borderRadius: '10px',
                }}
              >
            <div
              style={{
                position: 'relative',
                width: '100%',
                backgroundColor: billData.pageBackgroundColor,
                color: '#0f172a',
                border: `8px solid ${billData.outerBorderColor}`,
                borderRadius: '8px',
                overflow: 'hidden',
                boxSizing: 'border-box',
                lineHeight: 1.5,
              }}
            >
              {/* Center Background Watermark Layer */}
              {watermarkImage.src && !watermarkImage.hasError && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none',
                    zIndex: 0,
                    padding: '40px 28px',
                  }}
                >
                  <img
                    src={watermarkImage.src}
                    alt="ব্যাকগ্রাউন্ড ওয়াটারমার্ক"
                    onError={watermarkImage.handleImgError}
                    style={{
                      maxWidth: `${billData.watermarkScale}%`,
                      maxHeight: `${billData.watermarkScale}%`,
                      objectFit: 'contain',
                      opacity: billData.watermarkOpacity / 100,
                      pointerEvents: 'none',
                    }}
                  />
                </div>
              )}

              {/* Main Foreground Content (Compact top header spacing for guaranteed 1-page A4 fit) */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 1,
                  padding: '14px 24px 16px 24px',
                }}
              >
                {/* Big Headline: বিল (Invoice) + Optional Right-side Logo + Optional Line + Single Customizable Color Border */}
                <div style={{ marginBottom: '12px' }}>
                  <div
                    style={{
                      position: 'relative',
                      textAlign: 'center',
                      minHeight:
                        headerLogoImage.src && !headerLogoImage.hasError ? '66px' : undefined,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '31px',
                        fontWeight: 800,
                        color: getContrastTextColor(billData.pageBackgroundColor),
                        letterSpacing: '0.4px',
                        lineHeight: 1.2,
                      }}
                    >
                      বিল (Invoice)
                    </div>
                    {billData.subHeadline.trim() !== '' && (
                      <div
                        style={{
                          fontSize: '15.5px',
                          fontWeight: 600,
                          color:
                            getContrastTextColor(billData.pageBackgroundColor) === '#ffffff'
                              ? '#e2e8f0'
                              : '#334155',
                          marginTop: '3px',
                        }}
                      >
                        {billData.subHeadline}
                      </div>
                    )}

                    {/* Optional Right-Side Header Logo */}
                    {headerLogoImage.src && !headerLogoImage.hasError && (
                      <div
                        style={{
                          position: 'absolute',
                          right: '0px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: '130px',
                          height: '64px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          pointerEvents: 'none',
                        }}
                      >
                        <img
                          src={headerLogoImage.src}
                          alt="হেডলাইন লোগো"
                          onError={headerLogoImage.handleImgError}
                          style={{
                            maxHeight: '60px',
                            maxWidth: '125px',
                            objectFit: 'contain',
                            transform: `translate(${billData.headerLogoOffsetX}px, ${billData.headerLogoOffsetY}px) scale(${
                              billData.headerLogoZoom / 100
                            })`,
                            transformOrigin: 'center center',
                            pointerEvents: 'none',
                          }}
                        />
                      </div>
                    )}
                  </div>
                  <div
                    style={{
                      width: '100%',
                      height: '4px',
                      borderRadius: '999px',
                      backgroundColor: billData.headerBorderColor,
                      marginTop: '9px',
                    }}
                  />
                </div>

                {/* Bill No & Date */}
                <div
                  style={{
                    fontSize: '15.5px',
                    lineHeight: 1.25,
                    color: '#1e293b',
                    marginBottom: '11px',
                    padding: '8px 13px',
                    backgroundColor: 'rgba(241, 245, 249, 0.78)',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <div>
                    <strong style={{ fontWeight: 800, color: '#0f172a' }}>বিল নং:</strong>{' '}
                    <span style={{ fontWeight: 600 }}>{billData.billNo}</span>
                  </div>
                  <div>
                    <strong style={{ fontWeight: 800, color: '#0f172a' }}>তারিখ:</strong>{' '}
                    <span style={{ fontWeight: 600 }}>{billData.billDate}</span>
                  </div>
                </div>

                {/* Client Information Box */}
                <div
                  style={{
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    marginBottom: '11px',
                    backgroundColor: 'rgba(248, 250, 252, 0.78)',
                  }}
                >
                  <div
                    style={{
                      textAlign: 'center',
                      fontWeight: 800,
                      fontSize: '17px',
                      lineHeight: 1.25,
                      color: '#0f172a',
                      backgroundColor: 'rgba(224, 231, 255, 0.85)',
                      padding: '6px 12px',
                      borderBottom: '1px solid #cbd5e1',
                    }}
                  >
                    ক্লায়েন্ট ইনফরমেশন
                  </div>

                  <div
                    style={{
                      padding: '9px 14px',
                      fontSize: '15.5px',
                      lineHeight: 1.35,
                      color: '#1e293b',
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      columnGap: '20px',
                      rowGap: '6px',
                    }}
                  >
                    <div>
                      <strong style={{ fontWeight: 800, color: '#0f172a' }}>নাম:</strong>{' '}
                      <span>{billData.clientName}</span>
                    </div>
                    <div>
                      <strong style={{ fontWeight: 800, color: '#0f172a' }}>স্থান:</strong>{' '}
                      <span>{billData.venue}</span>
                    </div>
                    <div>
                      <strong style={{ fontWeight: 800, color: '#0f172a' }}>মোবাইল:</strong>{' '}
                      <span>{billData.clientMobile}</span>
                    </div>
                    <div>
                      <strong style={{ fontWeight: 800, color: '#0f172a' }}>অনুষ্ঠানের নাম:</strong>{' '}
                      <span>{billData.eventName}</span>
                    </div>
                  </div>
                </div>

                {/* অনুষ্ঠানের ধরন Box */}
                <div
                  style={{
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    marginBottom: '12px',
                    backgroundColor: 'rgba(248, 250, 252, 0.78)',
                  }}
                >
                  <div
                    style={{
                      textAlign: 'center',
                      fontWeight: 800,
                      fontSize: '17px',
                      lineHeight: 1.25,
                      color: '#0f172a',
                      backgroundColor: 'rgba(224, 231, 255, 0.85)',
                      padding: '6px 12px',
                      borderBottom: '1px solid #cbd5e1',
                    }}
                  >
                    অনুষ্ঠানের ধরন
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      rowGap: '7px',
                      columnGap: '16px',
                      fontSize: '14.5px',
                      color: '#1e293b',
                      padding: '9px 14px',
                    }}
                  >
                    {EVENT_CHECKBOX_PAIRS.map((pair) => (
                      <React.Fragment key={pair.left.key}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '20px' }}>
                          <InvoiceCheckboxIcon
                            checked={Boolean(billData.checkedEvents[pair.left.key])}
                            accentColor={billData.headerBorderColor}
                          />
                          <span style={{ display: 'block', lineHeight: 1.25 }}>
                            {billData.eventLabels[pair.left.key] ?? pair.left.label}
                            {pair.left.key === 'other' && billData.otherEventText.trim()
                              ? ` ${billData.otherEventText}`
                              : ''}
                          </span>
                        </div>
                        {pair.right ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '20px' }}>
                            <InvoiceCheckboxIcon
                              checked={Boolean(billData.checkedEvents[pair.right.key])}
                              accentColor={billData.headerBorderColor}
                            />
                            <span style={{ display: 'block', lineHeight: 1.25 }}>
                              {billData.eventLabels[pair.right.key] ?? pair.right.label}
                            </span>
                          </div>
                        ) : (
                          <div />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* 3x3 Professional Table */}
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '15.5px',
                    marginBottom: '10px',
                    backgroundColor: 'rgba(255, 255, 255, 0.78)',
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        backgroundColor: billData.tableHeaderColor,
                        color: getContrastTextColor(billData.tableHeaderColor),
                      }}
                    >
                      <th
                        style={{
                          border: `1px solid ${billData.tableHeaderColor}`,
                          padding: '9px 8px',
                          textAlign: 'center',
                          verticalAlign: 'middle',
                          fontSize: '17.5px',
                          lineHeight: 1.25,
                          fontWeight: 800,
                          width: '66px',
                          color: getContrastTextColor(billData.tableHeaderColor),
                          fontFamily: "'Aikya', 'Hind Siliguri', sans-serif",
                        }}
                      >
                        ক্রম
                      </th>
                      <th
                        style={{
                          border: `1px solid ${billData.tableHeaderColor}`,
                          padding: '9px 12px',
                          textAlign: 'center',
                          verticalAlign: 'middle',
                          fontSize: '17.5px',
                          lineHeight: 1.25,
                          fontWeight: 800,
                          color: getContrastTextColor(billData.tableHeaderColor),
                          fontFamily: "'Aikya', 'Hind Siliguri', sans-serif",
                        }}
                      >
                        বিবরণ
                      </th>
                      <th
                        style={{
                          border: `1px solid ${billData.tableHeaderColor}`,
                          padding: '9px 10px',
                          textAlign: 'center',
                          verticalAlign: 'middle',
                          fontSize: '17.5px',
                          lineHeight: 1.25,
                          fontWeight: 800,
                          width: '150px',
                          color: getContrastTextColor(billData.tableHeaderColor),
                          fontFamily: "'Aikya', 'Hind Siliguri', sans-serif",
                        }}
                      >
                        এমাউন্ট (৳)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td
                        style={{
                          border: '1px solid #64748b',
                          padding: '10px 6px',
                          textAlign: 'center',
                          verticalAlign: 'top',
                          fontWeight: 700,
                          fontSize: '17px',
                          color: '#0f172a',
                          fontFamily: "'Aikya', 'Hind Siliguri', sans-serif",
                        }}
                      >
                        ১.
                      </td>
                      <td
                        style={{
                          border: '1px solid #64748b',
                          padding: '10px 12px',
                          textAlign: 'left',
                          verticalAlign: 'top',
                          fontSize: '19.5px',
                          fontWeight: 600,
                          lineHeight: 1.5,
                          color: '#0f172a',
                        }}
                      >
                        <div style={{ minHeight: '28px', whiteSpace: 'pre-wrap' }}>
                          {billData.itemDescription}
                        </div>
                      </td>
                      <td
                        style={{
                          border: '1px solid #64748b',
                          padding: '10px 10px',
                          textAlign: 'right',
                          verticalAlign: 'top',
                          fontWeight: 700,
                          fontSize: '17.5px',
                          color: '#0f172a',
                          fontFamily: "'Aikya', 'Hind Siliguri', sans-serif",
                        }}
                      >
                        {formattedAmount}
                      </td>
                    </tr>
                    <tr style={{ backgroundColor: 'rgba(241, 245, 249, 0.85)' }}>
                      <td
                        style={{
                          border: '1px solid #64748b',
                          padding: '8px 6px',
                        }}
                      />
                      <td
                        style={{
                          border: '1px solid #64748b',
                          padding: '8px 12px',
                          textAlign: 'right',
                          fontWeight: 800,
                          fontSize: '16.5px',
                          color: '#0f172a',
                        }}
                      >
                        টোটাল এমাউন্ট =
                      </td>
                      <td
                        style={{
                          border: '1px solid #64748b',
                          padding: '8px 10px',
                          textAlign: 'right',
                          fontWeight: 800,
                          fontSize: '17.5px',
                          color: '#0f172a',
                          fontFamily: "'Aikya', 'Hind Siliguri', sans-serif",
                        }}
                      >
                        {formattedAmount}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* In Words (Italic) */}
                <div
                  style={{
                    fontSize: '15.5px',
                    lineHeight: 1.3,
                    fontStyle: 'italic',
                    color: '#0f172a',
                    marginBottom: '12px',
                    padding: '8px 13px',
                    backgroundColor: 'rgba(248, 250, 252, 0.82)',
                    border: '1px dashed #94a3b8',
                    borderRadius: '8px',
                  }}
                >
                  <strong style={{ fontWeight: 800, fontStyle: 'italic' }}>কথায়:</strong>{' '}
                  <span style={{ fontWeight: 600, fontStyle: 'italic' }}>{billData.inWords}</span>
                </div>

                {/* Bottom 3-Column Grid: Equal left & right columns guarantee QR Code sits DEAD-CENTER */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr auto 1fr',
                    alignItems: 'end',
                    gap: '12px',
                    marginTop: '6px',
                  }}
                >
                  {/* Column 1 (Left): Compact Payment Method Box */}
                  <div
                    style={{
                      justifySelf: 'start',
                      width: '100%',
                      maxWidth: '255px',
                      fontSize: '13.5px',
                      color: '#1e293b',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      padding: '9px 11px',
                      backgroundColor: 'rgba(248, 250, 252, 0.84)',
                      boxSizing: 'border-box',
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: '15px',
                        lineHeight: 1.25,
                        color: '#0f172a',
                        marginBottom: '6px',
                        paddingBottom: '4px',
                        borderBottom: '1px solid #cbd5e1',
                      }}
                    >
                      পেমেন্ট পদ্ধতি
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minHeight: '19px' }}>
                        <InvoiceCheckboxIcon
                          checked={billData.paymentMethods.bkash}
                          accentColor={billData.headerBorderColor}
                        />
                        <span style={{ display: 'block', lineHeight: 1.25 }}>
                          <strong>বিকাশ:</strong> {billData.bkashText}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minHeight: '19px' }}>
                        <InvoiceCheckboxIcon
                          checked={billData.paymentMethods.nagad}
                          accentColor={billData.headerBorderColor}
                        />
                        <span style={{ display: 'block', lineHeight: 1.25 }}>
                          <strong>নগদ:</strong>
                          {billData.nagadText.trim() ? ` ${billData.nagadText}` : ''}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minHeight: '19px' }}>
                        <InvoiceCheckboxIcon
                          checked={billData.paymentMethods.rocket}
                          accentColor={billData.headerBorderColor}
                        />
                        <span style={{ display: 'block', lineHeight: 1.25 }}>
                          <strong>রকেট:</strong>
                          {billData.rocketText.trim() ? ` ${billData.rocketText}` : ''}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minHeight: '19px' }}>
                        <InvoiceCheckboxIcon
                          checked={billData.paymentMethods.cash}
                          accentColor={billData.headerBorderColor}
                        />
                        <span style={{ display: 'block', lineHeight: 1.25 }}>
                          <strong>ক্যাশ:</strong>
                          {billData.cashText.trim() ? ` ${billData.cashText}` : ''}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minHeight: '19px' }}>
                        <InvoiceCheckboxIcon
                          checked={billData.paymentMethods.bank}
                          accentColor={billData.headerBorderColor}
                        />
                        <span style={{ display: 'block', lineHeight: 1.25 }}>
                          <strong>ব্যাংক অ্যাকাউন্ট:</strong> {billData.bankText}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Column 2 (Dead Center): QR Code Image */}
                  {qrCodeImage.src && !qrCodeImage.hasError ? (
                    <div
                      style={{
                        justifySelf: 'center',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '7px',
                        backgroundColor: 'rgba(255, 255, 255, 0.94)',
                        border: '1px solid #cbd5e1',
                        borderRadius: '8px',
                      }}
                    >
                      <img
                        src={qrCodeImage.src}
                        alt="পেমেন্ট QR কোড"
                        onError={qrCodeImage.handleImgError}
                        style={{
                          width: '94px',
                          height: '94px',
                          objectFit: 'contain',
                          display: 'block',
                        }}
                      />
                      {billData.qrCodeLabel.trim() !== '' && (
                        <div
                          style={{
                            marginTop: '4px',
                            fontSize: '12px',
                            fontWeight: 700,
                            color: '#334155',
                            textAlign: 'center',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {billData.qrCodeLabel}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div />
                  )}

                  {/* Column 3 (Right): Signature + Signer Details */}
                  <div
                    style={{
                      justifySelf: 'end',
                      textAlign: 'right',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-end',
                      minWidth: '190px',
                      paddingTop: '6px',
                    }}
                  >
                    {signatureImage.src && !signatureImage.hasError && (
                      <div
                        style={{
                          width: '185px',
                          height: '58px',
                          display: 'flex',
                          alignItems: 'flex-end',
                          justifyContent: 'flex-end',
                          overflow: 'visible',
                          marginBottom: '4px',
                          position: 'relative',
                        }}
                      >
                        <img
                          src={signatureImage.src}
                          alt="স্বাক্ষর"
                          onError={signatureImage.handleImgError}
                          style={{
                            maxHeight: '54px',
                            maxWidth: '170px',
                            objectFit: 'contain',
                            transform: `translate(${billData.signatureOffsetX}px, ${billData.signatureOffsetY}px) scale(${
                              billData.signatureZoom / 100
                            })`,
                            transformOrigin: 'center bottom',
                            pointerEvents: 'none',
                          }}
                        />
                      </div>
                    )}

                    <div
                      style={{
                        borderTop:
                          getContrastTextColor(billData.pageBackgroundColor) === '#ffffff'
                            ? '1.5px solid #cbd5e1'
                            : '1.5px solid #334155',
                        paddingTop: '6px',
                        minWidth: '190px',
                        textAlign: 'right',
                        fontSize: '14px',
                        lineHeight: 1.5,
                        color: getContrastTextColor(billData.pageBackgroundColor),
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 800,
                          fontSize: '16.5px',
                          color: getContrastTextColor(billData.pageBackgroundColor),
                        }}
                      >
                        {billData.signerName}
                      </div>
                      <div
                        style={{
                          fontWeight: 600,
                          color:
                            getContrastTextColor(billData.pageBackgroundColor) === '#ffffff'
                              ? '#e2e8f0'
                              : '#334155',
                        }}
                      >
                        {billData.signerTitle}
                      </div>
                      <div
                        style={{
                          fontWeight: 600,
                          color:
                            getContrastTextColor(billData.pageBackgroundColor) === '#ffffff'
                              ? '#e2e8f0'
                              : '#334155',
                        }}
                      >
                        {billData.signerPhone}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Larger Single-Color Customizable Footer Bar (Vertically & Horizontally Middle Aligned) */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 1,
                  width: '100%',
                  backgroundColor: billData.footerColor,
                  color: getContrastTextColor(billData.footerColor),
                  boxSizing: 'border-box',
                  display: 'table',
                  height: '54px',
                }}
              >
                <div
                  style={{
                    display: 'table-cell',
                    verticalAlign: 'middle',
                    textAlign: 'center',
                    padding: '10px 22px',
                    fontSize: '15.5px',
                    fontWeight: 700,
                    letterSpacing: '0.3px',
                    lineHeight: 1.25,
                  }}
                >
                  {billData.footerText.trim() !== '' ? billData.footerText : ''}
                </div>
              </div>
            </div>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* ============== IMAGE & 2 PDF DOWNLOAD BUTTONS ================ */}
        {/* ============================================================== */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1 print:hidden">
          <button
            type="button"
            disabled={isExportingImage || isExportingPdfMode !== null}
            onClick={handleDownloadBillImage}
            className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-60 text-[#041f18] font-extrabold px-4 py-2.5 rounded-xl text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-emerald-500/25 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <i className={`fa-solid ${isExportingImage ? 'fa-spinner fa-spin' : 'fa-image'}`}></i>
            <span>{isExportingImage ? 'ইমেজ তৈরি হচ্ছে...' : 'ইমেজ ডাউনলোড (JPG)'}</span>
          </button>

          <button
            type="button"
            disabled={isExportingImage || isExportingPdfMode !== null}
            onClick={() => handleDownloadBillPdf('portrait')}
            className="bg-gradient-to-r from-purple-500 to-indigo-600 hover:brightness-110 disabled:opacity-60 text-white font-extrabold px-4 py-2.5 rounded-xl text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-purple-500/25 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <i
              className={`fa-solid ${
                isExportingPdfMode === 'portrait' ? 'fa-spinner fa-spin' : 'fa-file-pdf'
              }`}
            ></i>
            <span>
              {isExportingPdfMode === 'portrait'
                ? 'PDF তৈরি হচ্ছে...'
                : 'পিডিএফ ডাউনলোড (A4 লম্বালম্বি)'}
            </span>
          </button>

          <button
            type="button"
            disabled={isExportingImage || isExportingPdfMode !== null}
            onClick={() => handleDownloadBillPdf('landscape')}
            className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 disabled:opacity-60 text-white font-extrabold px-4 py-2.5 rounded-xl text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-cyan-500/25 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <i
              className={`fa-solid ${
                isExportingPdfMode === 'landscape' ? 'fa-spinner fa-spin' : 'fa-copy'
              }`}
            ></i>
            <span>
              {isExportingPdfMode === 'landscape'
                ? 'PDF তৈরি হচ্ছে...'
                : 'পিডিএফ ডাউনলোড (A4 পাশাপাশি ২টি)'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const KhosraMoneyReceiptView: React.FC = () => {
  return (
    <div className="bg-[#18182b] border border-pink-500/35 rounded-2xl p-6 sm:p-8 text-center space-y-3 shadow-xl">
      <img
        src="/assets/aistudio/Money_Logo_2ba717ea.png"
        alt="মানি রিসিট"
        className="w-16 h-16 mx-auto object-contain drop-shadow-lg"
      />
      <h3 className="text-base sm:text-lg font-extrabold text-white">মানি রিসিট (Money Receipt)</h3>
      <p className="text-xs text-zinc-300 max-w-md mx-auto leading-relaxed">
        মানি রিসিট তৈরি ও ডাউনলোডের ফর্ম এবং প্রিভিউ পরবর্তীতে আপনার দেওয়া নির্দেশনা অনুযায়ী এখানে যুক্ত করা হবে।
      </p>
    </div>
  );
};
