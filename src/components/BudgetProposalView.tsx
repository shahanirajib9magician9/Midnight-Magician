import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  compressReceiptImageFile,
  formatBanglaCurrencyNumber,
  getContrastForeground,
  getReceiptImageCandidates,
  getTodayIsoDate,
  inlineImageFromCandidates,
  isDarkColor,
  numberToBanglaWords,
  parseAmountNumber,
  toAppAssetUrl,
  toBanglaDigits,
} from '../utils/moneyReceiptUtils';
import { extractYoutubeId } from '../utils/urlHelper';

type BudgetTab = 'rows' | 'info' | 'terms' | 'brand';
type RecommendedPkg = 'none' | 'A' | 'B';
type SocialIconKey =
  | 'facebook'
  | 'youtube'
  | 'linkedin'
  | 'whatsapp'
  | 'instagram'
  | 'x'
  | 'website'
  | 'email';

interface BudgetPackageRow {
  id: string;
  title: string;
  amountA: string;
  amountB: string;
}

interface ReferenceVideoItem {
  id: string;
  url: string;
  caption?: string;
}

interface SocialLinkItem {
  id: string;
  name: string;
  iconKey: SocialIconKey;
  color: string;
  url: string;
  enabled: boolean;
}

type TextAlignOption = 'left' | 'center' | 'right' | 'justify';

interface FontSizesConfig {
  mainTitle: number;
  brandSubline: number;
  meta: number;
  callout: number;
  intro: number;
  sectionHeading: number;
  table: number;
  list: number;
  signer: number;
  footer: number;
}

type TextSectionKey = keyof FontSizesConfig;

interface TextBlockStyle {
  bold: boolean;
  italic: boolean;
  align: TextAlignOption;
  lineHeight: number;
  letterSpacing: number;
}

type TextStylesConfig = Record<TextSectionKey, TextBlockStyle>;

interface BudgetProposalData {
  mainTitle: string;
  brandSubline: string;
  refNo: string;
  budgetDate: string;
  validityPeriod: string;

  recipientTo: string;
  organizationName: string;
  organizationAddress: string;
  subjectLine: string;
  introParagraph: string;

  section1Title: string;
  includePackageA: boolean;
  includePackageB: boolean;
  recommendedPackage: RecommendedPkg;
  packageAName: string;
  packageBName: string;
  rows: BudgetPackageRow[];
  discountA: string;
  discountB: string;
  showInWords: boolean;

  section2Title: string;
  requirements: string[];

  section3Title: string;
  paymentTerms: string[];
  referenceVideoLabel: string;
  referenceVideos: ReferenceVideoItem[];
  videoThumbWidthPx: number;

  signerName: string;
  signerSubline: string;
  signatureUrl: string;
  signatureZoom: number;

  showLogo: boolean;
  logoUrl: string;
  logoSizePx: number;

  watermarkUrl: string;
  watermarkScale: number;
  watermarkOpacity: number;
  watermarkOffsetX: number;
  watermarkOffsetY: number;

  socialLinks: SocialLinkItem[];
  socialIconSizePx: number;

  footerText: string;
  footerBg: string;
  footerTextColor: string;

  pageBgColor: string;
  accentColor: string;
  highlightColor: string;

  fontSizes: FontSizesConfig;
  textStyles: TextStylesConfig;
}

interface SavedBudgetProposal {
  id: string;
  savedAt: string;
  data: BudgetProposalData;
}

const DRAFT_KEY = 'raj_budget_proposal_draft_v2';
const SAVED_KEY = 'raj_budget_proposal_saved_v2';
const A4_WIDTH = 794;
const A4_MIN_HEIGHT = 1123;
const MAX_SAVED = 5;

const DEFAULT_FONT_SIZES: FontSizesConfig = {
  mainTitle: 26,
  brandSubline: 13,
  meta: 12,
  callout: 13,
  intro: 13,
  sectionHeading: 15,
  table: 13,
  list: 13,
  signer: 13,
  footer: 13,
};

const DEFAULT_TEXT_STYLES: TextStylesConfig = {
  mainTitle: { bold: true, italic: false, align: 'left', lineHeight: 1.2, letterSpacing: 0 },
  brandSubline: { bold: true, italic: false, align: 'left', lineHeight: 1.35, letterSpacing: 0 },
  meta: { bold: false, italic: false, align: 'right', lineHeight: 1.6, letterSpacing: 0 },
  callout: { bold: false, italic: false, align: 'left', lineHeight: 1.65, letterSpacing: 0 },
  intro: { bold: false, italic: false, align: 'justify', lineHeight: 1.7, letterSpacing: 0 },
  sectionHeading: { bold: true, italic: false, align: 'left', lineHeight: 1.35, letterSpacing: 0 },
  table: { bold: false, italic: false, align: 'left', lineHeight: 1.45, letterSpacing: 0 },
  list: { bold: false, italic: false, align: 'left', lineHeight: 1.6, letterSpacing: 0 },
  signer: { bold: true, italic: false, align: 'center', lineHeight: 1.5, letterSpacing: 0 },
  footer: { bold: true, italic: false, align: 'center', lineHeight: 1.4, letterSpacing: 0 },
};

function cloneDefaultTextStyles(): TextStylesConfig {
  return {
    mainTitle: { ...DEFAULT_TEXT_STYLES.mainTitle },
    brandSubline: { ...DEFAULT_TEXT_STYLES.brandSubline },
    meta: { ...DEFAULT_TEXT_STYLES.meta },
    callout: { ...DEFAULT_TEXT_STYLES.callout },
    intro: { ...DEFAULT_TEXT_STYLES.intro },
    sectionHeading: { ...DEFAULT_TEXT_STYLES.sectionHeading },
    table: { ...DEFAULT_TEXT_STYLES.table },
    list: { ...DEFAULT_TEXT_STYLES.list },
    signer: { ...DEFAULT_TEXT_STYLES.signer },
    footer: { ...DEFAULT_TEXT_STYLES.footer },
  };
}

function clampFloat(val: unknown, fallback: number, min: number, max: number, decimals = 1): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(max, Math.max(min, n));
  const factor = Math.pow(10, decimals);
  return Math.round(clamped * factor) / factor;
}

function createDefaultSocialLinks(): SocialLinkItem[] {
  return [
    {
      id: 'soc-facebook',
      name: 'Facebook',
      iconKey: 'facebook',
      color: '#1877F2',
      url: 'https://www.facebook.com/shahani.rajib/',
      enabled: true,
    },
    {
      id: 'soc-youtube',
      name: 'YouTube',
      iconKey: 'youtube',
      color: '#FF0000',
      url: 'https://www.youtube.com/channel/UCgCBzrKC1BvLB5NxVSXw_kA',
      enabled: true,
    },
    {
      id: 'soc-linkedin',
      name: 'LinkedIn',
      iconKey: 'linkedin',
      color: '#0A66C2',
      url: 'https://www.linkedin.com/in/rajib-shahani-131088',
      enabled: true,
    },
    {
      id: 'soc-whatsapp',
      name: 'WhatsApp',
      iconKey: 'whatsapp',
      color: '#25D366',
      url: 'https://chatwith.io/s/raj-5',
      enabled: true,
    },
    {
      id: 'soc-instagram',
      name: 'Instagram',
      iconKey: 'instagram',
      color: '#E4405F',
      url: 'https://www.instagram.com/shahani_rajib/',
      enabled: true,
    },
    {
      id: 'soc-x',
      name: 'Twitter (X)',
      iconKey: 'x',
      color: '#0f172a',
      url: 'https://twitter.com/RajibShahani9',
      enabled: true,
    },
    {
      id: 'soc-website',
      name: 'Website',
      iconKey: 'website',
      color: '#0284c7',
      url: 'https://shahani-rajib.vercel.app/',
      enabled: true,
    },
    {
      id: 'soc-email',
      name: 'Email',
      iconKey: 'email',
      color: '#EA4335',
      url: 'mailto:rajibshahani9@gmail.com',
      enabled: true,
    },
  ];
}

function normalizeSocialHref(rawUrl: string, iconKey: SocialIconKey): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  if (iconKey === 'email' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return `mailto:${trimmed}`;
  }
  return `https://${trimmed}`;
}

function renderSocialVectorIcon(iconKey: SocialIconKey, px: number): React.ReactNode {
  const iconPx = Math.max(12, Math.round(px * 0.54));
  switch (iconKey) {
    case 'facebook':
      return (
        <svg width={iconPx} height={iconPx} viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true">
          <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg width={iconPx} height={iconPx} viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true">
          <path d="M23.5 6.2a3.01 3.01 0 0 0-2.12-2.13C19.5 3.56 12 3.56 12 3.56s-7.5 0-9.38.51A3.01 3.01 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3.01 3.01 0 0 0 2.12 2.13c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.01 3.01 0 0 0 2.12-2.13c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4l6.24 3.6-6.24 3.6z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg width={iconPx} height={iconPx} viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true">
          <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.16 8.22C14.37 8.22 13.48 9.2 13.02 9.93V8.5H9.65C9.7 9.48 9.65 19.5 9.65 19.5H13.02V13.36C13.02 13.02 13.05 12.69 13.15 12.45C13.42 11.78 14.03 11.09 15.07 11.09C16.41 11.09 17.06 12.11 17.06 13.6V19.5H20.44V13.02Z" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg width={iconPx} height={iconPx} viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.8 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.14-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.19-1.18-1.57-1.18-2.99 0-1.42.74-2.12 1.01-2.41.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.65.49.24.58.82 2.01.89 2.16.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.12.59.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.7-.17 1.38z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg
          width={iconPx}
          height={iconPx}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="#ffffff" stroke="none" />
        </svg>
      );
    case 'x':
      return (
        <svg width={iconPx} height={iconPx} viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'website':
      return (
        <svg
          width={iconPx}
          height={iconPx}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
      );
    case 'email':
      return (
        <svg
          width={iconPx}
          height={iconPx}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>
      );
  }
}

const BANGLA_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

function formatBanglaLongDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || '').trim());
  if (!m) return toBanglaDigits(isoDate || '—');
  const year = m[1];
  const monthIdx = Math.max(0, Math.min(11, Number(m[2]) - 1));
  const day = Number(m[3]);
  return `${toBanglaDigits(day)} ${BANGLA_MONTHS[monthIdx]} ${toBanglaDigits(year)}`;
}

function getYoutubeVideoInfo(rawUrl: string): {
  isYoutube: boolean;
  videoId: string;
  watchUrl: string;
  embedUrl: string;
  thumbCandidates: string[];
} {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { isYoutube: false, videoId: '', watchUrl: '', embedUrl: '', thumbCandidates: [] };
  }
  const hasYtDomain = /youtu\.be\/|youtube\.com\//i.test(trimmed) || /^[a-zA-Z0-9_-]{11}$/.test(trimmed);
  const extracted = extractYoutubeId(trimmed);
  const isValidId = hasYtDomain && /^[a-zA-Z0-9_-]{11}$/.test(extracted);
  if (!isValidId) {
    return {
      isYoutube: false,
      videoId: '',
      watchUrl: /^https?:\/\//i.test(trimmed) ? trimmed : '',
      embedUrl: '',
      thumbCandidates: [],
    };
  }
  const hq = `https://img.youtube.com/vi/${extracted}/hqdefault.jpg`;
  const mq = `https://img.youtube.com/vi/${extracted}/mqdefault.jpg`;
  return {
    isYoutube: true,
    videoId: extracted,
    watchUrl: `https://www.youtube.com/watch?v=${extracted}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${extracted}?autoplay=1&rel=0&playsinline=1`,
    thumbCandidates: [
      `/api/image-proxy?url=${encodeURIComponent(hq)}`,
      hq,
      `/api/image-proxy?url=${encodeURIComponent(mq)}`,
      mq,
    ],
  };
}

function createDefaultBudgetProposal(): BudgetProposalData {
  return {
    mainTitle: 'বাজেট প্রোপোজাল',
    brandSubline: 'ম্যাজিক শো পরিবেশনা — শাহানী রাজীব (Midnight Magician)',
    refNo: 'VP-MS-2026/01',
    budgetDate: getTodayIsoDate(),
    validityPeriod: '১৫ দিন',

    recipientTo: 'অধ্যক্ষ / ইভেন্ট কো-অর্ডিনেটর',
    organizationName: 'ভেনাস স্কুল',
    organizationAddress: '[স্কুলের ঠিকানা]',
    subjectLine: 'বার্ষিক/বিশেষ অনুষ্ঠানে ম্যাজিক শো পরিবেশনার বাজেট প্রোপোজাল।',
    introParagraph:
      'ভেনাস স্কুলের আসন্ন অনুষ্ঠানে শিক্ষার্থীদের জন্য একটি আনন্দদায়ক ও শিক্ষণীয় ম্যাজিক শো পরিবেশনার আগ্রহ প্রকাশ করার জন্য আন্তরিক ধন্যবাদ। অনুষ্ঠানের সময়কাল (৪৫–৬০ মিনিট) ও দর্শকদের উপযোগিতা বিবেচনায় নিচে দুটি প্যাকেজের বাজেট প্রস্তাবনা তুলে ধরা হলো:',

    section1Title: '১. প্যাকেজ ও সম্ভাব্য খরচের বিবরণ',
    includePackageA: true,
    includePackageB: true,
    recommendedPackage: 'none',
    packageAName: 'প্যাকেজ এ (স্ট্যান্ডার্ড)',
    packageBName: 'প্যাকেজ বি (প্রিমিয়াম)',
    rows: [
      {
        id: 'br-1',
        title: 'মূল পারফরম্যান্স ও প্রপস ফি (৪৫–৬০ মি.)',
        amountA: '15000',
        amountB: '25000',
      },
      {
        id: 'br-2',
        title: 'অ্যাসিস্ট্যান্ট ও টেকনিক্যাল সাপোর্ট',
        amountA: '3000',
        amountB: '5000',
      },
      {
        id: 'br-3',
        title: 'যাতায়াত ও প্রপস পরিবহন',
        amountA: '2000',
        amountB: '3000',
      },
    ],
    discountA: '0',
    discountB: '0',
    showInWords: false,

    section2Title: '২. স্কুল কর্তৃপক্ষের করণীয়',
    requirements: [
      'পর্যাপ্ত আলোসহ একটি নিরাপদ স্টেজ বা খোলা পরিবেশনা স্থান।',
      'ভালো মানের সাউন্ড সিস্টেম (১টি কর্ডলেস হ্যান্ড/হেডসেট মাইক ও ব্যাকগ্রাউন্ড মিউজিক সংযোগ)।',
    ],

    section3Title: '৩. পেমেন্ট ও বুকিং শর্তাবলি',
    paymentTerms: [
      'তারিখ চূড়ান্ত করার সময় মোট বাজেটের ৫০% অগ্রিম (বুকিং মানি) এবং বাকি ৫০% শো শেষ হওয়ার পরপরই পরিশোধযোগ্য।',
    ],
    referenceVideoLabel: 'পূর্ববর্তী শো-এর ভিডিও লিংক (রেফারেন্স)',
    referenceVideos: [],
    videoThumbWidthPx: 165,

    signerName: 'শাহানী রাজীব',
    signerSubline: 'স্বাক্ষর ও তারিখ',
    signatureUrl: '',
    signatureZoom: 100,

    showLogo: true,
    logoUrl: toAppAssetUrl('/assets/aistudio/Budget_Proposal_81e62bc8.png'),
    logoSizePx: 54,

    watermarkUrl: '',
    watermarkScale: 58,
    watermarkOpacity: 10,
    watermarkOffsetX: 0,
    watermarkOffsetY: 0,

    socialLinks: createDefaultSocialLinks(),
    socialIconSizePx: 28,

    footerText: 'ধন্যবাদ! আপনার অনুষ্ঠানকে স্মরণীয় করে রাখার জন্য আমাদের সাথে থাকার অনুরোধ রইলো।',
    footerBg: '#1e3a8a',
    footerTextColor: '#ffffff',

    pageBgColor: '#ffffff',
    accentColor: '#1e3a8a',
    highlightColor: '#c25e00',

    fontSizes: { ...DEFAULT_FONT_SIZES },
    textStyles: cloneDefaultTextStyles(),
  };
}

function normalizeRow(raw: unknown, idx: number): BudgetPackageRow {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    id: typeof r.id === 'string' && r.id ? r.id : `br-${idx + 1}-${Date.now()}`,
    title: typeof r.title === 'string' ? r.title : '',
    amountA: typeof r.amountA === 'string' ? r.amountA : '0',
    amountB: typeof r.amountB === 'string' ? r.amountB : '0',
  };
}

function clampPx(val: unknown, fallback: number, min = 9, max = 44): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function sanitizeData(rawInput: unknown): BudgetProposalData {
  const def = createDefaultBudgetProposal();
  if (!rawInput || typeof rawInput !== 'object') return def;
  const raw = rawInput as Partial<BudgetProposalData> & {
    packageMode?: 'dual' | 'single';
    referenceVideoUrl?: string;
  };

  let includeA = typeof raw.includePackageA === 'boolean' ? raw.includePackageA : true;
  let includeB = typeof raw.includePackageB === 'boolean' ? raw.includePackageB : true;
  if (raw.packageMode === 'single' && typeof raw.includePackageB !== 'boolean') {
    includeB = false;
  }
  if (!includeA && !includeB) {
    includeA = true;
  }

  let refVideos: ReferenceVideoItem[] = def.referenceVideos;
  if (Array.isArray(raw.referenceVideos)) {
    refVideos = raw.referenceVideos
      .filter((v): v is ReferenceVideoItem => Boolean(v && typeof v === 'object' && typeof v.url === 'string'))
      .map((v, idx) => ({
        id: v.id || `vid-${idx + 1}-${Date.now()}`,
        url: v.url,
        ...(typeof v.caption === 'string' ? { caption: v.caption } : {}),
      }));
  } else if (
    typeof raw.referenceVideoUrl === 'string' &&
    /^https?:\/\//i.test(raw.referenceVideoUrl.trim())
  ) {
    refVideos = [{ id: 'vid-migrated', url: raw.referenceVideoUrl.trim() }];
  }

  const rawRefLabel = typeof raw.referenceVideoLabel === 'string' ? raw.referenceVideoLabel.trim() : '';
  const migratedRefLabel =
    !rawRefLabel || rawRefLabel === 'পূর্ববর্তী শো-এর ভিডিও (রেফারেন্স)'
      ? def.referenceVideoLabel
      : rawRefLabel;

  const defaultSocials = createDefaultSocialLinks();
  let socialLinks: SocialLinkItem[] = defaultSocials;
  if (Array.isArray(raw.socialLinks) && raw.socialLinks.length > 0) {
    socialLinks = defaultSocials.map((baseItem) => {
      const found = raw.socialLinks?.find(
        (s) => s && (s.id === baseItem.id || s.iconKey === baseItem.iconKey)
      );
      if (!found) return baseItem;
      return {
        ...baseItem,
        url: typeof found.url === 'string' ? found.url : baseItem.url,
        enabled: typeof found.enabled === 'boolean' ? found.enabled : baseItem.enabled,
      };
    });
  }

  const rawFs = (raw.fontSizes && typeof raw.fontSizes === 'object' ? raw.fontSizes : {}) as Partial<FontSizesConfig>;
  const rawTs = (raw.textStyles && typeof raw.textStyles === 'object' ? raw.textStyles : {}) as Partial<
    Record<TextSectionKey, Partial<TextBlockStyle>>
  >;

  const sanitizeStyle = (key: TextSectionKey): TextBlockStyle => {
    const base = DEFAULT_TEXT_STYLES[key];
    const incoming = rawTs[key];
    if (!incoming || typeof incoming !== 'object') return { ...base };
    const align: TextAlignOption =
      incoming.align === 'left' ||
      incoming.align === 'center' ||
      incoming.align === 'right' ||
      incoming.align === 'justify'
        ? incoming.align
        : base.align;
    return {
      bold: typeof incoming.bold === 'boolean' ? incoming.bold : base.bold,
      italic: typeof incoming.italic === 'boolean' ? incoming.italic : base.italic,
      align,
      lineHeight: clampFloat(incoming.lineHeight, base.lineHeight, 1.0, 2.6, 1),
      letterSpacing: clampFloat(incoming.letterSpacing, base.letterSpacing, -1, 6, 1),
    };
  };

  return {
    ...def,
    ...raw,
    includePackageA: includeA,
    includePackageB: includeB,
    recommendedPackage:
      raw.recommendedPackage === 'A' || raw.recommendedPackage === 'B'
        ? raw.recommendedPackage
        : 'none',
    rows: Array.isArray(raw.rows) && raw.rows.length > 0 ? raw.rows.map(normalizeRow) : def.rows,
    requirements: Array.isArray(raw.requirements)
      ? raw.requirements.filter((x): x is string => typeof x === 'string')
      : def.requirements,
    paymentTerms: Array.isArray(raw.paymentTerms)
      ? raw.paymentTerms.filter((x): x is string => typeof x === 'string')
      : def.paymentTerms,
    referenceVideoLabel: migratedRefLabel,
    referenceVideos: refVideos,
    videoThumbWidthPx: clampPx(raw.videoThumbWidthPx, def.videoThumbWidthPx, 90, 320),
    logoSizePx: clampPx(raw.logoSizePx, def.logoSizePx, 28, 140),
    signatureZoom: clampPx(raw.signatureZoom, def.signatureZoom, 50, 200),
    watermarkScale: clampPx(raw.watermarkScale, def.watermarkScale, 20, 160),
    watermarkOpacity: clampPx(raw.watermarkOpacity, def.watermarkOpacity, 2, 55),
    watermarkOffsetX: clampPx(raw.watermarkOffsetX, def.watermarkOffsetX, -220, 220),
    watermarkOffsetY: clampPx(raw.watermarkOffsetY, def.watermarkOffsetY, -220, 220),
    socialLinks,
    socialIconSizePx: clampPx(raw.socialIconSizePx, def.socialIconSizePx, 20, 42),
    fontSizes: {
      mainTitle: clampPx(rawFs.mainTitle, def.fontSizes.mainTitle, 16, 42),
      brandSubline: clampPx(rawFs.brandSubline, def.fontSizes.brandSubline, 9, 24),
      meta: clampPx(rawFs.meta, def.fontSizes.meta, 9, 22),
      callout: clampPx(rawFs.callout, def.fontSizes.callout, 10, 24),
      intro: clampPx(rawFs.intro, def.fontSizes.intro, 10, 24),
      sectionHeading: clampPx(rawFs.sectionHeading, def.fontSizes.sectionHeading, 11, 28),
      table: clampPx(rawFs.table, def.fontSizes.table, 10, 22),
      list: clampPx(rawFs.list, def.fontSizes.list, 10, 24),
      signer: clampPx(rawFs.signer, def.fontSizes.signer, 9, 24),
      footer: clampPx(rawFs.footer, def.fontSizes.footer, 9, 24),
    },
    textStyles: {
      mainTitle: sanitizeStyle('mainTitle'),
      brandSubline: sanitizeStyle('brandSubline'),
      meta: sanitizeStyle('meta'),
      callout: sanitizeStyle('callout'),
      intro: sanitizeStyle('intro'),
      sectionHeading: sanitizeStyle('sectionHeading'),
      table: sanitizeStyle('table'),
      list: sanitizeStyle('list'),
      signer: sanitizeStyle('signer'),
      footer: sanitizeStyle('footer'),
    },
  };
}

function loadDraft(): BudgetProposalData {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return createDefaultBudgetProposal();
    return sanitizeData(JSON.parse(raw));
  } catch {
    return createDefaultBudgetProposal();
  }
}

function loadSaved(): SavedBudgetProposal[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_SAVED).map((entry: SavedBudgetProposal) => ({
      ...entry,
      data: sanitizeData(entry?.data),
    }));
  } catch {
    return [];
  }
}

const TextFormatToolbar: React.FC<{
  fontSize: number;
  min?: number;
  max?: number;
  styleValue: TextBlockStyle;
  onFontSizeChange: (next: number) => void;
  onStyleChange: (patch: Partial<TextBlockStyle>) => void;
}> = ({ fontSize, min = 9, max = 36, styleValue, onFontSizeChange, onStyleChange }) => (
  <div className="flex flex-wrap items-center gap-1">
    {/* Font Size */}
    <span className="inline-flex items-center bg-[#18182d] border border-white/15 rounded-lg overflow-hidden shrink-0">
      <button
        type="button"
        onClick={() => onFontSizeChange(Math.max(min, fontSize - 1))}
        title="ফন্ট ছোট করুন"
        className="px-1.5 py-0.5 text-[10px] font-bold text-zinc-200 hover:bg-white/15 cursor-pointer"
      >
        A-
      </button>
      <span className="px-1 text-[10px] font-mono text-cyan-300 tabular-nums border-x border-white/10">
        {toBanglaDigits(fontSize)}
      </span>
      <button
        type="button"
        onClick={() => onFontSizeChange(Math.min(max, fontSize + 1))}
        title="ফন্ট বড় করুন"
        className="px-1.5 py-0.5 text-[10px] font-bold text-zinc-200 hover:bg-white/15 cursor-pointer"
      >
        A+
      </button>
    </span>

    {/* Bold & Italic */}
    <span className="inline-flex items-center bg-[#18182d] border border-white/15 rounded-lg overflow-hidden shrink-0">
      <button
        type="button"
        onClick={() => onStyleChange({ bold: !styleValue.bold })}
        title={styleValue.bold ? 'আনবোল্ড করুন' : 'বোল্ড করুন'}
        className={`px-2 py-0.5 text-[10px] font-black cursor-pointer transition-colors ${
          styleValue.bold
            ? 'bg-violet-500 text-[#111120]'
            : 'text-zinc-300 hover:bg-white/15'
        }`}
      >
        B
      </button>
      <button
        type="button"
        onClick={() => onStyleChange({ italic: !styleValue.italic })}
        title="ইটালিক করুন"
        className={`px-2 py-0.5 text-[10px] italic font-serif font-bold border-l border-white/10 cursor-pointer transition-colors ${
          styleValue.italic
            ? 'bg-cyan-400 text-[#111120]'
            : 'text-zinc-300 hover:bg-white/15'
        }`}
      >
        I
      </button>
    </span>

    {/* Alignment */}
    <span className="inline-flex items-center bg-[#18182d] border border-white/15 rounded-lg overflow-hidden shrink-0">
      {(
        [
          { id: 'left' as TextAlignOption, icon: 'fa-align-left', title: 'বাম এলাইনমেন্ট' },
          { id: 'center' as TextAlignOption, icon: 'fa-align-center', title: 'মাঝে এলাইনমেন্ট' },
          { id: 'right' as TextAlignOption, icon: 'fa-align-right', title: 'ডান এলাইনমেন্ট' },
          { id: 'justify' as TextAlignOption, icon: 'fa-align-justify', title: 'জাস্টিফাই এলাইনমেন্ট' },
        ] as const
      ).map((al, idx) => (
        <button
          key={al.id}
          type="button"
          onClick={() => onStyleChange({ align: al.id })}
          title={al.title}
          className={`px-1.5 py-0.5 text-[10px] cursor-pointer transition-colors ${
            idx > 0 ? 'border-l border-white/10' : ''
          } ${
            styleValue.align === al.id
              ? 'bg-emerald-400 text-[#041f18]'
              : 'text-zinc-300 hover:bg-white/15'
          }`}
        >
          <i className={`fa-solid ${al.icon}`}></i>
        </button>
      ))}
    </span>

    {/* Line Spacing */}
    <span
      className="inline-flex items-center bg-[#18182d] border border-white/15 rounded-lg overflow-hidden shrink-0"
      title="লাইন স্পেসিং (লাইন গ্যাপ)"
    >
      <button
        type="button"
        onClick={() =>
          onStyleChange({
            lineHeight: clampFloat(styleValue.lineHeight - 0.1, styleValue.lineHeight, 1.0, 2.6, 1),
          })
        }
        title="লাইন গ্যাপ কমান"
        className="px-1.5 py-0.5 text-[10px] font-bold text-zinc-200 hover:bg-white/15 cursor-pointer"
      >
        ↕-
      </button>
      <span className="px-1 text-[10px] font-mono text-amber-300 tabular-nums border-x border-white/10">
        {toBanglaDigits(styleValue.lineHeight.toFixed(1))}
      </span>
      <button
        type="button"
        onClick={() =>
          onStyleChange({
            lineHeight: clampFloat(styleValue.lineHeight + 0.1, styleValue.lineHeight, 1.0, 2.6, 1),
          })
        }
        title="লাইন গ্যাপ বাড়ান"
        className="px-1.5 py-0.5 text-[10px] font-bold text-zinc-200 hover:bg-white/15 cursor-pointer"
      >
        ↕+
      </button>
    </span>

    {/* Letter Spacing */}
    <span
      className="inline-flex items-center bg-[#18182d] border border-white/15 rounded-lg overflow-hidden shrink-0"
      title="অক্ষর স্পেসিং (টেক্সট স্পেসিং)"
    >
      <button
        type="button"
        onClick={() =>
          onStyleChange({
            letterSpacing: clampFloat(styleValue.letterSpacing - 0.5, styleValue.letterSpacing, -1, 6, 1),
          })
        }
        title="অক্ষর স্পেস কমান"
        className="px-1.5 py-0.5 text-[10px] font-bold text-zinc-200 hover:bg-white/15 cursor-pointer"
      >
        ↔-
      </button>
      <span className="px-1 text-[10px] font-mono text-violet-300 tabular-nums border-x border-white/10">
        {toBanglaDigits(String(styleValue.letterSpacing))}
      </span>
      <button
        type="button"
        onClick={() =>
          onStyleChange({
            letterSpacing: clampFloat(styleValue.letterSpacing + 0.5, styleValue.letterSpacing, -1, 6, 1),
          })
        }
        title="অক্ষর স্পেস বাড়ান"
        className="px-1.5 py-0.5 text-[10px] font-bold text-zinc-200 hover:bg-white/15 cursor-pointer"
      >
        ↔+
      </button>
    </span>
  </div>
);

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
  const [watermarkAttempt, setWatermarkAttempt] = useState(0);
  const [thumbAttempts, setThumbAttempts] = useState<Record<string, number>>({});
  const [exportInline, setExportInline] = useState<{
    logo: string;
    sig: string;
    watermark: string;
    thumbs: Record<string, string>;
  } | null>(null);

  const [activeVideoPlayer, setActiveVideoPlayer] = useState<{
    title: string;
    embedUrl: string;
    watchUrl: string;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const logoFileRef = useRef<HTMLInputElement | null>(null);
  const sigFileRef = useRef<HTMLInputElement | null>(null);
  const watermarkFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }, [data]);

  useEffect(() => {
    setLogoAttempt(0);
  }, [data.logoUrl]);
  useEffect(() => {
    setSigAttempt(0);
  }, [data.signatureUrl]);
  useEffect(() => {
    setWatermarkAttempt(0);
  }, [data.watermarkUrl]);

  const logoCandidates = useMemo(() => getReceiptImageCandidates(data.logoUrl), [data.logoUrl]);
  const sigCandidates = useMemo(() => getReceiptImageCandidates(data.signatureUrl), [data.signatureUrl]);
  const watermarkCandidates = useMemo(() => getReceiptImageCandidates(data.watermarkUrl), [data.watermarkUrl]);

  const resolvedLogo = logoCandidates[logoAttempt] || '';
  const resolvedSig = sigCandidates[sigAttempt] || '';
  const resolvedWatermark = watermarkCandidates[watermarkAttempt] || '';

  const totals = useMemo(() => {
    const subtotalA = data.rows.reduce((sum, r) => sum + (parseAmountNumber(r.amountA) ?? 0), 0);
    const subtotalB = data.rows.reduce((sum, r) => sum + (parseAmountNumber(r.amountB) ?? 0), 0);
    const discA = Math.min(subtotalA, Math.max(0, parseAmountNumber(data.discountA) ?? 0));
    const discB = Math.min(subtotalB, Math.max(0, parseAmountNumber(data.discountB) ?? 0));
    const totalA = Math.max(0, subtotalA - discA);
    const totalB = Math.max(0, subtotalB - discB);
    return { subtotalA, subtotalB, discA, discB, totalA, totalB };
  }, [data.rows, data.discountA, data.discountB]);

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
  }, [
    data.rows.length,
    data.requirements.length,
    data.paymentTerms.length,
    data.referenceVideos.length,
    data.videoThumbWidthPx,
    data.includePackageA,
    data.includePackageB,
    data.showInWords,
    data.logoSizePx,
    data.socialLinks,
    data.socialIconSizePx,
    data.fontSizes,
    data.textStyles,
    data.footerText,
  ]);

  const updateField = <K extends keyof BudgetProposalData>(key: K, val: BudgetProposalData[K]) => {
    setData((prev) => ({ ...prev, [key]: val }));
  };

  const updateFontSize = <K extends keyof FontSizesConfig>(key: K, nextVal: number) => {
    setData((prev) => ({
      ...prev,
      fontSizes: {
        ...prev.fontSizes,
        [key]: nextVal,
      },
    }));
  };

  const updateTextStyle = <K extends TextSectionKey>(key: K, patch: Partial<TextBlockStyle>) => {
    setData((prev) => ({
      ...prev,
      textStyles: {
        ...prev.textStyles,
        [key]: {
          ...prev.textStyles[key],
          ...patch,
        },
      },
    }));
  };

  const shiftAllFontSizes = (delta: number) => {
    setData((prev) => ({
      ...prev,
      fontSizes: {
        mainTitle: clampPx(prev.fontSizes.mainTitle + delta, 26, 16, 42),
        brandSubline: clampPx(prev.fontSizes.brandSubline + delta, 13, 9, 24),
        meta: clampPx(prev.fontSizes.meta + delta, 12, 9, 22),
        callout: clampPx(prev.fontSizes.callout + delta, 13, 10, 24),
        intro: clampPx(prev.fontSizes.intro + delta, 13, 10, 24),
        sectionHeading: clampPx(prev.fontSizes.sectionHeading + delta, 15, 11, 28),
        table: clampPx(prev.fontSizes.table + delta, 13, 10, 22),
        list: clampPx(prev.fontSizes.list + delta, 13, 10, 24),
        signer: clampPx(prev.fontSizes.signer + delta, 13, 9, 24),
        footer: clampPx(prev.fontSizes.footer + delta, 13, 9, 24),
      },
    }));
  };

  const togglePackageInclude = (pkg: 'A' | 'B') => {
    setData((prev) => {
      if (pkg === 'A') {
        const nextA = !prev.includePackageA;
        if (!nextA && !prev.includePackageB) {
          return { ...prev, includePackageA: false, includePackageB: true };
        }
        return { ...prev, includePackageA: nextA };
      } else {
        const nextB = !prev.includePackageB;
        if (!nextB && !prev.includePackageA) {
          return { ...prev, includePackageA: true, includePackageB: false };
        }
        return { ...prev, includePackageB: nextB };
      }
    });
  };

  const handleUpload = async (file: File | undefined, slot: 'logo' | 'sig' | 'watermark') => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const url = await compressReceiptImageFile(file, slot === 'watermark' ? 900 : 700);
      if (slot === 'logo') {
        setData((prev) => ({ ...prev, logoUrl: url, showLogo: true }));
      } else if (slot === 'sig') {
        updateField('signatureUrl', url);
      } else {
        updateField('watermarkUrl', url);
      }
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
    const next = [entry, ...savedList.filter((s) => s.data.refNo !== data.refNo)].slice(0, MAX_SAVED);
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      setSavedList(next);
      setStatusMessage(`প্রোপোজাল (${toBanglaDigits(data.refNo)}) সংরক্ষিত হয়েছে`);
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
    const thumbPairs = await Promise.all(
      data.referenceVideos.map(async (vid) => {
        const yt = getYoutubeVideoInfo(vid.url);
        if (!yt.isYoutube) return [vid.id, ''] as const;
        for (const cand of yt.thumbCandidates) {
          const inlined = await inlineImageFromCandidates(cand).catch(() => '');
          if (inlined) return [vid.id, inlined] as const;
        }
        return [vid.id, ''] as const;
      })
    );

    const [inlineLogo, inlineSig, inlineWatermark] = await Promise.all([
      data.showLogo && data.logoUrl.trim()
        ? inlineImageFromCandidates(data.logoUrl).catch(() => '')
        : Promise.resolve(''),
      data.signatureUrl.trim()
        ? inlineImageFromCandidates(data.signatureUrl).catch(() => '')
        : Promise.resolve(''),
      data.watermarkUrl.trim()
        ? inlineImageFromCandidates(data.watermarkUrl).catch(() => '')
        : Promise.resolve(''),
    ]);

    const thumbsMap: Record<string, string> = {};
    thumbPairs.forEach(([id, uri]) => {
      if (uri) thumbsMap[id] = uri;
    });

    setExportInline({
      logo: inlineLogo,
      sig: inlineSig,
      watermark: inlineWatermark,
      thumbs: thumbsMap,
    });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if ('fonts' in document) await document.fonts.ready.catch(() => undefined);

    const node = exportRef.current;
    if (!node) throw new Error('ক্যানভাস পাওয়া যায়নি');
    const h = Math.max(A4_MIN_HEIGHT, node.scrollHeight || A4_MIN_HEIGHT);
    try {
      const dataUrl = await toPng(node, {
        pixelRatio: 2.5,
        width: A4_WIDTH,
        height: h,
        cacheBust: true,
      }).catch(() => toPng(node, { pixelRatio: 2.5, width: A4_WIDTH, height: h, skipFonts: true }));
      return { dataUrl, height: h, node };
    } finally {
      setExportInline(null);
    }
  };

  const handleExport = async (mode: 'png' | 'pdf') => {
    setIsExporting(mode);
    setStatusMessage(mode === 'png' ? 'PNG তৈরি হচ্ছে...' : 'A4 PDF তৈরি হচ্ছে...');
    try {
      const { dataUrl, height, node } = await capturePng();
      const safeNo = (data.refNo || 'budget-proposal').replace(/[^a-zA-Z0-9_-]/g, '-');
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
        const offsetX = (210 - wMm) / 2;
        const offsetY = 5;
        pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, wMm, hMm, undefined, 'FAST');

        // Embed real clickable regions onto video thumbnails & social media icons in exported PDF
        const containerRect = node.getBoundingClientRect();
        const linkNodes = node.querySelectorAll<HTMLElement>('[data-pdf-link-url]');
        linkNodes.forEach((el) => {
          const targetUrl = el.dataset.pdfLinkUrl;
          if (!targetUrl) return;
          const r = el.getBoundingClientRect();
          const xMm = offsetX + (r.left - containerRect.left) * ratio;
          const yMm = offsetY + (r.top - containerRect.top) * ratio;
          const linkWMm = r.width * ratio;
          const linkHMm = r.height * ratio;
          if (linkWMm > 0 && linkHMm > 0) {
            pdf.link(xMm, yMm, linkWMm, linkHMm, { url: targetUrl });
          }
        });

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
  const sheetText = darkSheet ? '#f8fafc' : '#1e293b';
  const sheetMuted = darkSheet ? '#cbd5e1' : '#475569';
  const calloutBg = darkSheet ? 'rgba(30, 41, 59, 0.72)' : '#f1f5f9';
  const borderLight = darkSheet ? 'rgba(148, 163, 184, 0.3)' : '#cbd5e1';

  const recipientParts = [
    data.recipientTo.trim(),
    data.organizationName.trim(),
    data.organizationAddress.trim(),
  ].filter(Boolean);
  const recipientDisplay = recipientParts.length > 0 ? `${recipientParts.join(', ')}।` : '—';

  const fs = data.fontSizes;
  const st = data.textStyles;
  const showPkgA = data.includePackageA || !data.includePackageB;
  const showPkgB = data.includePackageB;

  const renderSheet = (
    logoSrc: string,
    sigSrc: string,
    watermarkSrc: string,
    inlineThumbs: Record<string, string> | null,
    isInteractivePreview: boolean
  ) => (
    <div
      style={{
        width: `${A4_WIDTH}px`,
        minHeight: `${A4_MIN_HEIGHT}px`,
        backgroundColor: data.pageBgColor,
        color: sheetText,
        position: 'relative',
        overflow: 'hidden',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        fontFamily: "'Aikya', 'Hind Siliguri', 'Plus Jakarta Sans', sans-serif",
      }}
    >
      {/* Centered Background Watermark */}
      {watermarkSrc && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 0,
            padding: '44px',
          }}
        >
          <img
            src={watermarkSrc}
            alt="ওয়াটারমার্ক"
            onError={() => setWatermarkAttempt((a) => a + 1)}
            style={{
              maxWidth: '460px',
              maxHeight: '460px',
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

      {/* Main Content Area */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          padding: '40px 50px 24px',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        {/* Top Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '18px',
            paddingBottom: '12px',
            borderBottom: `2px solid ${data.accentColor}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
            {data.showLogo && logoSrc && (
              <img
                src={logoSrc}
                alt="লোগো"
                onError={() => setLogoAttempt((a) => a + 1)}
                style={{
                  height: `${data.logoSizePx}px`,
                  width: 'auto',
                  maxWidth: `${Math.round(data.logoSizePx * 2.4)}px`,
                  objectFit: 'contain',
                  flexShrink: 0,
                }}
              />
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: `${fs.mainTitle}px`,
                  fontWeight: st.mainTitle.bold ? 800 : 400,
                  fontStyle: st.mainTitle.italic ? 'italic' : 'normal',
                  textAlign: st.mainTitle.align,
                  color: data.accentColor,
                  lineHeight: st.mainTitle.lineHeight,
                  letterSpacing: `${st.mainTitle.letterSpacing}px`,
                }}
              >
                {data.mainTitle || 'বাজেট প্রোপোজাল'}
              </div>
              {data.brandSubline.trim() && (
                <div
                  style={{
                    fontSize: `${fs.brandSubline}px`,
                    fontWeight: st.brandSubline.bold ? 700 : 400,
                    fontStyle: st.brandSubline.italic ? 'italic' : 'normal',
                    textAlign: st.brandSubline.align,
                    color: data.highlightColor,
                    lineHeight: st.brandSubline.lineHeight,
                    letterSpacing: `${st.brandSubline.letterSpacing}px`,
                    marginTop: '3px',
                  }}
                >
                  {data.brandSubline}
                </div>
              )}
            </div>
          </div>

          <div
            style={{
              textAlign: st.meta.align,
              fontSize: `${fs.meta}px`,
              fontWeight: st.meta.bold ? 700 : 400,
              fontStyle: st.meta.italic ? 'italic' : 'normal',
              lineHeight: st.meta.lineHeight,
              letterSpacing: `${st.meta.letterSpacing}px`,
              fontVariantNumeric: 'tabular-nums',
              color: sheetText,
              flexShrink: 0,
            }}
          >
            <div>
              <strong>তারিখ:</strong> {formatBanglaLongDate(data.budgetDate)}
            </div>
            {data.refNo.trim() && (
              <div>
                <strong>রেফারেন্স নং:</strong> {toBanglaDigits(data.refNo.trim())}
              </div>
            )}
            {data.validityPeriod.trim() && (
              <div>
                <strong>মেয়াদ:</strong> {toBanglaDigits(data.validityPeriod.trim())}
              </div>
            )}
          </div>
        </div>

        {/* Recipient & Subject Callout Box */}
        <div
          style={{
            backgroundColor: calloutBg,
            borderLeft: `4px solid ${data.accentColor}`,
            padding: '11px 15px',
            borderRadius: '4px',
            fontSize: `${fs.callout}px`,
            fontWeight: st.callout.bold ? 700 : 400,
            fontStyle: st.callout.italic ? 'italic' : 'normal',
            textAlign: st.callout.align,
            lineHeight: st.callout.lineHeight,
            letterSpacing: `${st.callout.letterSpacing}px`,
          }}
        >
          <div>
            <strong style={{ color: data.accentColor }}>বরাবর:</strong>{' '}
            <span>{recipientDisplay}</span>
          </div>
          <div>
            <strong style={{ color: data.accentColor }}>বিষয়:</strong>{' '}
            <span>{data.subjectLine.trim() || '—'}</span>
          </div>
        </div>

        {/* Opening Intro Paragraph */}
        {data.introParagraph.trim() && (
          <div
            style={{
              fontSize: `${fs.intro}px`,
              fontWeight: st.intro.bold ? 700 : 400,
              fontStyle: st.intro.italic ? 'italic' : 'normal',
              textAlign: st.intro.align,
              lineHeight: st.intro.lineHeight,
              letterSpacing: `${st.intro.letterSpacing}px`,
              color: sheetText,
              whiteSpace: 'pre-wrap',
            }}
          >
            {toBanglaDigits(data.introParagraph)}
          </div>
        )}

        {/* Section 1: Package & Cost Breakdown */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
          <div
            style={{
              fontSize: `${fs.sectionHeading}px`,
              fontWeight: st.sectionHeading.bold ? 800 : 400,
              fontStyle: st.sectionHeading.italic ? 'italic' : 'normal',
              textAlign: st.sectionHeading.align,
              lineHeight: st.sectionHeading.lineHeight,
              letterSpacing: `${st.sectionHeading.letterSpacing}px`,
              color: data.accentColor,
            }}
          >
            {data.section1Title || '১. প্যাকেজ ও সম্ভাব্য খরচের বিবরণ'}
          </div>

          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: `${fs.table}px`,
              fontStyle: st.table.italic ? 'italic' : 'normal',
              lineHeight: st.table.lineHeight,
              letterSpacing: `${st.table.letterSpacing}px`,
            }}
          >
            <thead>
              <tr
                style={{
                  backgroundColor: data.accentColor,
                  color: getContrastForeground(data.accentColor),
                }}
              >
                <th
                  style={{
                    padding: '9px 12px',
                    textAlign: st.table.align,
                    fontWeight: st.table.bold ? 800 : 700,
                    border: `1px solid ${data.accentColor}`,
                  }}
                >
                  খাতের বিবরণ
                </th>
                {showPkgA && (
                  <th
                    style={{
                      padding: '9px 12px',
                      textAlign: 'right',
                      fontWeight: 700,
                      width: showPkgB ? '190px' : '210px',
                      border: `1px solid ${data.accentColor}`,
                    }}
                  >
                    {data.recommendedPackage === 'A' ? '✓ ' : ''}
                    {data.packageAName || 'প্যাকেজ এ (স্ট্যান্ডার্ড)'}
                  </th>
                )}
                {showPkgB && (
                  <th
                    style={{
                      padding: '9px 12px',
                      textAlign: 'right',
                      fontWeight: 700,
                      width: showPkgA ? '190px' : '210px',
                      border: `1px solid ${data.accentColor}`,
                    }}
                  >
                    {data.recommendedPackage === 'B' ? '✓ ' : ''}
                    {data.packageBName || 'প্যাকেজ বি (প্রিমিয়াম)'}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => {
                const a = parseAmountNumber(row.amountA) ?? 0;
                const b = parseAmountNumber(row.amountB) ?? 0;
                return (
                  <tr key={row.id}>
                    <td
                      style={{
                        padding: '8px 12px',
                        borderBottom: `1px solid ${borderLight}`,
                        textAlign: st.table.align,
                        fontWeight: st.table.bold ? 700 : 400,
                        color: sheetText,
                      }}
                    >
                      {row.title || '—'}
                    </td>
                    {showPkgA && (
                      <td
                        style={{
                          padding: '8px 12px',
                          borderBottom: `1px solid ${borderLight}`,
                          textAlign: 'right',
                          fontWeight: st.table.bold ? 700 : 400,
                          fontVariantNumeric: 'tabular-nums',
                          color: sheetText,
                        }}
                      >
                        {formatBanglaCurrencyNumber(String(a))} টাকা
                      </td>
                    )}
                    {showPkgB && (
                      <td
                        style={{
                          padding: '8px 12px',
                          borderBottom: `1px solid ${borderLight}`,
                          textAlign: 'right',
                          fontWeight: st.table.bold ? 700 : 400,
                          fontVariantNumeric: 'tabular-nums',
                          color: sheetText,
                        }}
                      >
                        {formatBanglaCurrencyNumber(String(b))} টাকা
                      </td>
                    )}
                  </tr>
                );
              })}

              {((showPkgA && totals.discA > 0) || (showPkgB && totals.discB > 0)) && (
                <tr>
                  <td
                    style={{
                      padding: '8px 12px',
                      borderBottom: `1px solid ${borderLight}`,
                      color: sheetMuted,
                      fontWeight: 600,
                    }}
                  >
                    বিশেষ ছাড় / ডিসকাউন্ট (−)
                  </td>
                  {showPkgA && (
                    <td
                      style={{
                        padding: '8px 12px',
                        borderBottom: `1px solid ${borderLight}`,
                        textAlign: 'right',
                        fontVariantNumeric: 'tabular-nums',
                        color: sheetMuted,
                      }}
                    >
                      {totals.discA > 0
                        ? `−${formatBanglaCurrencyNumber(String(totals.discA))} টাকা`
                        : '—'}
                    </td>
                  )}
                  {showPkgB && (
                    <td
                      style={{
                        padding: '8px 12px',
                        borderBottom: `1px solid ${borderLight}`,
                        textAlign: 'right',
                        fontVariantNumeric: 'tabular-nums',
                        color: sheetMuted,
                      }}
                    >
                      {totals.discB > 0
                        ? `−${formatBanglaCurrencyNumber(String(totals.discB))} টাকা`
                        : '—'}
                    </td>
                  )}
                </tr>
              )}

              <tr style={{ backgroundColor: calloutBg }}>
                <td
                  style={{
                    padding: '10px 12px',
                    fontWeight: 800,
                    borderTop: `1.5px solid ${data.accentColor}`,
                    borderBottom: `1.5px solid ${data.accentColor}`,
                    color: data.accentColor,
                  }}
                >
                  সর্বমোট বাজেট
                </td>
                {showPkgA && (
                  <td
                    style={{
                      padding: '10px 12px',
                      textAlign: 'right',
                      fontWeight: 800,
                      fontVariantNumeric: 'tabular-nums',
                      borderTop: `1.5px solid ${data.accentColor}`,
                      borderBottom: `1.5px solid ${data.accentColor}`,
                      color: data.accentColor,
                    }}
                  >
                    {formatBanglaCurrencyNumber(String(totals.totalA))} টাকা
                  </td>
                )}
                {showPkgB && (
                  <td
                    style={{
                      padding: '10px 12px',
                      textAlign: 'right',
                      fontWeight: 800,
                      fontVariantNumeric: 'tabular-nums',
                      borderTop: `1.5px solid ${data.accentColor}`,
                      borderBottom: `1.5px solid ${data.accentColor}`,
                      color: data.accentColor,
                    }}
                  >
                    {formatBanglaCurrencyNumber(String(totals.totalB))} টাকা
                  </td>
                )}
              </tr>
            </tbody>
          </table>

          {data.showInWords && (
            <div
              style={{
                fontSize: `${Math.max(10, fs.table - 1)}px`,
                color: sheetMuted,
                fontStyle: 'italic',
                backgroundColor: calloutBg,
                padding: '7px 12px',
                borderRadius: '4px',
                border: `1px dashed ${borderLight}`,
              }}
            >
              {showPkgA && (
                <>
                  <strong>কথায় ({data.packageAName || 'প্যাকেজ এ'}): </strong>
                  {numberToBanglaWords(totals.totalA) || 'শূন্য টাকা মাত্র'}
                </>
              )}
              {showPkgA && showPkgB && '  |  '}
              {showPkgB && (
                <>
                  <strong>{data.packageBName || 'প্যাকেজ বি'}: </strong>
                  {numberToBanglaWords(totals.totalB) || 'শূন্য টাকা মাত্র'}
                </>
              )}
            </div>
          )}
        </div>

        {/* Section 2: Organizer / School Requirements */}
        {(data.section2Title.trim() || data.requirements.some((x) => x.trim())) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div
              style={{
                fontSize: `${fs.sectionHeading}px`,
                fontWeight: st.sectionHeading.bold ? 800 : 400,
                fontStyle: st.sectionHeading.italic ? 'italic' : 'normal',
                textAlign: st.sectionHeading.align,
                lineHeight: st.sectionHeading.lineHeight,
                letterSpacing: `${st.sectionHeading.letterSpacing}px`,
                color: data.accentColor,
              }}
            >
              {data.section2Title || '২. স্কুল কর্তৃপক্ষের করণীয়'}
            </div>
            <ul
              style={{
                margin: 0,
                paddingLeft: st.list.align === 'center' || st.list.align === 'right' ? '0px' : '22px',
                listStyleType: 'disc',
                listStylePosition:
                  st.list.align === 'center' || st.list.align === 'right' ? 'inside' : 'outside',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                fontSize: `${fs.list}px`,
                fontWeight: st.list.bold ? 700 : 400,
                fontStyle: st.list.italic ? 'italic' : 'normal',
                textAlign: st.list.align,
                lineHeight: st.list.lineHeight,
                letterSpacing: `${st.list.letterSpacing}px`,
                color: sheetText,
              }}
            >
              {data.requirements
                .filter((r) => r.trim().length > 0)
                .map((req, idx) => (
                  <li key={idx}>{toBanglaDigits(req)}</li>
                ))}
            </ul>
          </div>
        )}

        {/* Section 3: Payment & Booking Terms + Clickable Reference Video Thumbnails (No Raw URL shown!) */}
        {(data.section3Title.trim() ||
          data.paymentTerms.some((x) => x.trim()) ||
          data.referenceVideos.some((v) => v.url.trim())) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div
              style={{
                fontSize: `${fs.sectionHeading}px`,
                fontWeight: st.sectionHeading.bold ? 800 : 400,
                fontStyle: st.sectionHeading.italic ? 'italic' : 'normal',
                textAlign: st.sectionHeading.align,
                lineHeight: st.sectionHeading.lineHeight,
                letterSpacing: `${st.sectionHeading.letterSpacing}px`,
                color: data.accentColor,
              }}
            >
              {data.section3Title || '৩. পেমেন্ট ও বুকিং শর্তাবলি'}
            </div>

            {data.paymentTerms.some((x) => x.trim()) && (
              <ul
                style={{
                  margin: 0,
                  paddingLeft: st.list.align === 'center' || st.list.align === 'right' ? '0px' : '22px',
                  listStyleType: 'disc',
                  listStylePosition:
                    st.list.align === 'center' || st.list.align === 'right' ? 'inside' : 'outside',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  fontSize: `${fs.list}px`,
                  fontWeight: st.list.bold ? 700 : 400,
                  fontStyle: st.list.italic ? 'italic' : 'normal',
                  textAlign: st.list.align,
                  lineHeight: st.list.lineHeight,
                  letterSpacing: `${st.list.letterSpacing}px`,
                  color: sheetText,
                }}
              >
                {data.paymentTerms
                  .filter((t) => t.trim().length > 0)
                  .map((term, idx) => (
                    <li key={idx}>{toBanglaDigits(term)}</li>
                  ))}
              </ul>
            )}

            {data.referenceVideos.some((v) => v.url.trim()) && (
              <div style={{ marginTop: '6px' }}>
                <div
                  style={{
                    fontSize: `${fs.list}px`,
                    fontWeight: st.list.bold ? 800 : 700,
                    fontStyle: st.list.italic ? 'italic' : 'normal',
                    lineHeight: st.list.lineHeight,
                    letterSpacing: `${st.list.letterSpacing}px`,
                    color: sheetText,
                    marginBottom: '7px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent:
                      st.list.align === 'center'
                        ? 'center'
                        : st.list.align === 'right'
                        ? 'flex-end'
                        : 'flex-start',
                    gap: '6px',
                  }}
                >
                  <span style={{ fontWeight: 800, color: data.accentColor }}>৪.</span>
                  <span style={{ color: '#dc2626' }}>▶</span>
                  <span>
                    {(data.referenceVideoLabel.trim() || 'পূর্ববর্তী শো-এর ভিডিও লিংক (রেফারেন্স)')
                      .replace(/^[৪4][.\s]*/, '')
                      .replace(/^▶\s*/, '')}
                    :
                  </span>
                </div>

                {/* Multiple thumbnails side by side without printing raw URL text */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '10px',
                    alignItems: 'flex-start',
                  }}
                >
                  {data.referenceVideos
                    .filter((v) => v.url.trim().length > 0)
                    .map((vid, vIdx) => {
                      const yt = getYoutubeVideoInfo(vid.url);
                      const attempt = thumbAttempts[vid.id] || 0;
                      const thumbSrc = inlineThumbs
                        ? inlineThumbs[vid.id] || ''
                        : yt.thumbCandidates[attempt] || '';
                      const thumbW = data.videoThumbWidthPx;
                      const thumbH = Math.round((thumbW * 9) / 16);

                      return (
                        <div
                          key={vid.id}
                          data-pdf-link-url={yt.watchUrl || vid.url.trim()}
                          role={isInteractivePreview ? 'button' : undefined}
                          tabIndex={isInteractivePreview ? 0 : undefined}
                          title={
                            isInteractivePreview
                              ? 'ভিডিও দেখতে ক্লিক করুন'
                              : undefined
                          }
                          onClick={
                            isInteractivePreview
                              ? () => {
                                  if (yt.isYoutube) {
                                    setActiveVideoPlayer({
                                      title:
                                        vid.caption?.trim() ||
                                        `রেফারেন্স শো ভিডিও ${toBanglaDigits(vIdx + 1)}`,
                                      embedUrl: yt.embedUrl,
                                      watchUrl: yt.watchUrl,
                                    });
                                  } else if (yt.watchUrl) {
                                    setActiveVideoPlayer({
                                      title:
                                        vid.caption?.trim() ||
                                        `রেফারেন্স শো ভিডিও ${toBanglaDigits(vIdx + 1)}`,
                                      embedUrl: '',
                                      watchUrl: yt.watchUrl,
                                    });
                                  }
                                }
                              : undefined
                          }
                          onKeyDown={
                            isInteractivePreview
                              ? (e) => {
                                  if (e.key === 'Enter' && yt.isYoutube) {
                                    setActiveVideoPlayer({
                                      title:
                                        vid.caption?.trim() ||
                                        `রেফারেন্স শো ভিডিও ${toBanglaDigits(vIdx + 1)}`,
                                      embedUrl: yt.embedUrl,
                                      watchUrl: yt.watchUrl,
                                    });
                                  }
                                }
                              : undefined
                          }
                          style={{
                            width: `${thumbW}px`,
                            cursor: isInteractivePreview ? 'pointer' : 'default',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            border: `1.5px solid ${data.accentColor}`,
                            backgroundColor: '#0f172a',
                            boxShadow: '0 4px 12px rgba(15, 23, 42, 0.14)',
                            flexShrink: 0,
                          }}
                        >
                          <div
                            style={{
                              position: 'relative',
                              width: '100%',
                              height: `${thumbH}px`,
                              backgroundColor: '#0f172a',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              overflow: 'hidden',
                            }}
                          >
                            {thumbSrc ? (
                              <img
                                src={thumbSrc}
                                alt={vid.caption?.trim() || `শো ভিডিও ${vIdx + 1}`}
                                onError={() => {
                                  if (!inlineThumbs && attempt + 1 < yt.thumbCandidates.length) {
                                    setThumbAttempts((prev) => ({
                                      ...prev,
                                      [vid.id]: attempt + 1,
                                    }));
                                  }
                                }}
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  objectFit: 'cover',
                                  display: 'block',
                                }}
                              />
                            ) : (
                              <div
                                style={{
                                  color: '#e2e8f0',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  textAlign: 'center',
                                  padding: '6px',
                                }}
                              >
                                ভিডিও প্রিভিউ
                              </div>
                            )}

                            {/* Play Overlay Icon */}
                            <div
                              style={{
                                position: 'absolute',
                                width: `${Math.max(26, Math.round(thumbW * 0.22))}px`,
                                height: `${Math.max(19, Math.round(thumbW * 0.15))}px`,
                                borderRadius: '6px',
                                backgroundColor: 'rgba(220, 38, 38, 0.92)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#ffffff',
                                fontSize: `${Math.max(10, Math.round(thumbW * 0.08))}px`,
                                boxShadow: '0 2px 8px rgba(0,0,0,0.45)',
                              }}
                            >
                              ▶
                            </div>
                          </div>

                          {vid.caption?.trim() && (
                            <div
                              style={{
                                padding: '4px 6px',
                                fontSize: '10.5px',
                                fontWeight: 700,
                                color: '#f8fafc',
                                backgroundColor: data.accentColor,
                                textAlign: 'center',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {vid.caption.trim()}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Signatory Block (Right-aligned, with short line directly under signature image) */}
        <div
          style={{
            marginTop: 'auto',
            paddingTop: '14px',
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'flex-end',
            lineHeight: 1.5,
            color: sheetMuted,
          }}
        >
          <div
            style={{
              textAlign: st.signer.align,
              minWidth: '180px',
              flexShrink: 0,
              fontSize: `${fs.signer}px`,
              lineHeight: st.signer.lineHeight,
              letterSpacing: `${st.signer.letterSpacing}px`,
            }}
          >
            {sigSrc && (
              <div
                style={{
                  height: '48px',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  marginBottom: '4px',
                  overflow: 'visible',
                }}
              >
                <img
                  src={sigSrc}
                  alt="স্বাক্ষর"
                  onError={() => setSigAttempt((a) => a + 1)}
                  style={{
                    maxHeight: '44px',
                    maxWidth: '160px',
                    objectFit: 'contain',
                    transform: `scale(${data.signatureZoom / 100})`,
                    transformOrigin: 'center bottom',
                  }}
                />
              </div>
            )}

            {/* Short horizontal line directly beneath the signature image */}
            <div
              style={{
                width: '155px',
                borderTop: `1.5px solid ${sheetText}`,
                margin: `${sigSrc ? '3px' : '26px'} auto 5px auto`,
              }}
            />

            <div>
              <div
                style={{
                  fontSize: `${fs.signer}px`,
                  fontWeight: st.signer.bold ? 800 : 400,
                  fontStyle: st.signer.italic ? 'italic' : 'normal',
                  color: sheetText,
                }}
              >
                {data.signerName || 'শাহানী রাজীব'}
              </div>
              {data.signerSubline.trim() && (
                <div
                  style={{
                    fontSize: `${Math.max(10, fs.signer - 2)}px`,
                    fontWeight: st.signer.bold ? 600 : 400,
                    fontStyle: st.signer.italic ? 'italic' : 'normal',
                    color: sheetMuted,
                  }}
                >
                  {data.signerSubline}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Clickable Social Media Icon Strip Directly Above Footer */}
      {data.socialLinks.some((s) => s.enabled && s.url.trim()) && (
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            padding: '6px 24px 12px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          {data.socialLinks
            .filter((s) => s.enabled && s.url.trim().length > 0)
            .map((soc) => {
              const targetHref = normalizeSocialHref(soc.url, soc.iconKey);
              const badgeSize = data.socialIconSizePx;
              const badgeContent = renderSocialVectorIcon(soc.iconKey, badgeSize);
              const badgeStyle: React.CSSProperties = {
                width: `${badgeSize}px`,
                height: `${badgeSize}px`,
                borderRadius: '9999px',
                backgroundColor: soc.color,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 6px rgba(15, 23, 42, 0.22)',
                textDecoration: 'none',
                flexShrink: 0,
              };

              if (isInteractivePreview) {
                return (
                  <a
                    key={soc.id}
                    href={targetHref}
                    target={soc.iconKey === 'email' ? undefined : '_blank'}
                    rel={soc.iconKey === 'email' ? undefined : 'noopener noreferrer'}
                    title={`${soc.name}: ${soc.url}`}
                    style={badgeStyle}
                  >
                    {badgeContent}
                  </a>
                );
              }

              return (
                <div
                  key={soc.id}
                  data-pdf-link-url={targetHref}
                  style={badgeStyle}
                >
                  {badgeContent}
                </div>
              );
            })}
        </div>
      )}

      {/* Bill-Style Colored Bottom Footer Bar */}
      {data.footerText.trim() && (
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            width: '100%',
            minHeight: '46px',
            backgroundColor: data.footerBg,
            color: data.footerTextColor,
            display: 'flex',
            alignItems: 'center',
            justifyContent:
              st.footer.align === 'left'
                ? 'flex-start'
                : st.footer.align === 'right'
                ? 'flex-end'
                : 'center',
            textAlign: st.footer.align,
            padding: '10px 22px',
            fontSize: `${fs.footer}px`,
            fontWeight: st.footer.bold ? 700 : 400,
            fontStyle: st.footer.italic ? 'italic' : 'normal',
            lineHeight: st.footer.lineHeight,
            letterSpacing: `${st.footer.letterSpacing}px`,
            boxSizing: 'border-box',
          }}
        >
          {data.footerText.trim()}
        </div>
      )}
    </div>
  );

  return (
    <div
      className="space-y-4 text-zinc-100"
      style={{ fontFamily: "'Aikya', 'Hind Siliguri', 'Plus Jakarta Sans', sans-serif" }}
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
      <input
        ref={watermarkFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUpload(e.target.files?.[0], 'watermark');
          e.target.value = '';
        }}
      />

      {/* Offscreen full-resolution render canvas for PNG / PDF export */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-10000px',
          top: '0px',
          width: `${A4_WIDTH}px`,
          pointerEvents: 'none',
          zIndex: -1,
        }}
      >
        <div ref={exportRef} style={{ width: `${A4_WIDTH}px` }}>
          {renderSheet(
            exportInline ? exportInline.logo : resolvedLogo,
            exportInline ? exportInline.sig : resolvedSig,
            exportInline ? exportInline.watermark : resolvedWatermark,
            exportInline ? exportInline.thumbs : null,
            false
          )}
        </div>
      </div>

      {/* Top Action Header */}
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
            {/* Master Font Size Control */}
            <div className="flex items-center gap-1 bg-[#1b1b32] border border-white/10 rounded-xl px-2 py-1">
              <span className="text-[10px] text-zinc-300 font-bold">সব ফন্ট:</span>
              <button
                type="button"
                onClick={() => shiftAllFontSizes(-1)}
                title="সব লেখার ফন্ট ১px ছোট করুন"
                className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15 text-[11px] font-bold cursor-pointer"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => shiftAllFontSizes(1)}
                title="সব লেখার ফন্ট ১px বড় করুন"
                className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15 text-[11px] font-bold cursor-pointer"
              >
                A+
              </button>
            </div>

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
                setStatusMessage('ডিফল্ট প্রোপোজাল ফরম্যাট লোড হয়েছে');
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
                  setData(sanitizeData(item.data));
                  setStatusMessage('সংরক্ষিত প্রোপোজাল লোড হয়েছে');
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setData(sanitizeData(item.data));
                }}
                className="inline-flex items-center gap-2 bg-[#1a1a2e] border border-white/15 rounded-lg pl-2.5 pr-1.5 py-1 text-[11px] cursor-pointer hover:border-violet-400/50"
              >
                <span className="font-bold text-violet-300">{toBanglaDigits(item.data.refNo)}</span>
                <span className="text-zinc-300 truncate max-w-[140px]">
                  {item.data.organizationName || item.data.recipientTo || 'প্রোপোজাল'}
                </span>
                <button
                  type="button"
                  onClick={(e) => handleDeleteSaved(e, item.id)}
                  className="w-5 h-5 rounded hover:bg-red-500/25 text-zinc-400 hover:text-red-300"
                  aria-label="মুছুন"
                >
                  &times;
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 12-Col Builder */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left 5 Cols: Editor Controls */}
        <div className="xl:col-span-5 bg-[#111120] border border-white/10 rounded-2xl overflow-hidden">
          <div className="grid grid-cols-4 gap-1 p-2 bg-[#17172b] border-b border-white/10">
            {[
              { id: 'rows' as BudgetTab, label: 'প্যাকেজ ও খরচ' },
              { id: 'info' as BudgetTab, label: 'প্রাপক ও সূচনা' },
              { id: 'terms' as BudgetTab, label: 'করণীয় ও ভিডিও' },
              { id: 'brand' as BudgetTab, label: 'লোগো, ফুটার ও রঙ' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`py-2 px-1 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                  subTab === t.id
                    ? 'bg-violet-400 text-[#111120]'
                    : 'bg-[#0e0e1b] text-zinc-300 border border-white/10 hover:bg-white/5'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-3.5 space-y-3 text-xs">
            {/* TAB 1: Packages & Expense Rows */}
            {subTab === 'rows' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-zinc-400">
                    সেকশন ১ শিরোনাম (সব সেকশন শিরোনাম ফরম্যাট):
                  </label>
                  <TextFormatToolbar
                    fontSize={fs.sectionHeading}
                    min={11}
                    max={28}
                    styleValue={st.sectionHeading}
                    onFontSizeChange={(v) => updateFontSize('sectionHeading', v)}
                    onStyleChange={(patch) => updateTextStyle('sectionHeading', patch)}
                  />
                  <input
                    type="text"
                    value={data.section1Title}
                    onChange={(e) => updateField('section1Title', e.target.value)}
                    placeholder="১. প্যাকেজ ও সম্ভাব্য খরচের বিবরণ"
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>

                {/* Package Tick Marks (Select which packages show in Live Preview) */}
                <div className="bg-[#0d0d1a] border border-violet-400/30 rounded-xl p-2.5 space-y-2">
                  <span className="block text-[11px] font-bold text-violet-300">
                    প্যাকেজ নির্বাচন ও টেবিল টেক্সট ফরম্যাট:
                  </span>
                  <TextFormatToolbar
                    fontSize={fs.table}
                    min={10}
                    max={22}
                    styleValue={st.table}
                    onFontSizeChange={(v) => updateFontSize('table', v)}
                    onStyleChange={(patch) => updateTextStyle('table', patch)}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Package A with Checkbox + Name Input */}
                    <div
                      className={`rounded-lg border p-2 space-y-1.5 transition-colors ${
                        showPkgA
                          ? 'bg-emerald-500/10 border-emerald-400/45'
                          : 'bg-[#141428] border-white/10 opacity-75'
                      }`}
                    >
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={showPkgA}
                          onChange={() => togglePackageInclude('A')}
                          className="w-4 h-4 accent-emerald-400 rounded cursor-pointer"
                        />
                        <span className="text-[11px] font-extrabold text-emerald-300">
                          প্যাকেজ এ (স্ট্যান্ডার্ড)
                        </span>
                      </label>
                      <input
                        type="text"
                        value={data.packageAName}
                        onChange={(e) => updateField('packageAName', e.target.value)}
                        placeholder="প্যাকেজ এ (স্ট্যান্ডার্ড)"
                        className="w-full bg-[#161628] border border-white/15 rounded-lg px-2 py-1 text-white text-[11px] outline-none"
                      />
                    </div>

                    {/* Package B with Checkbox + Name Input */}
                    <div
                      className={`rounded-lg border p-2 space-y-1.5 transition-colors ${
                        showPkgB
                          ? 'bg-cyan-500/10 border-cyan-400/45'
                          : 'bg-[#141428] border-white/10 opacity-75'
                      }`}
                    >
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={showPkgB}
                          onChange={() => togglePackageInclude('B')}
                          className="w-4 h-4 accent-cyan-400 rounded cursor-pointer"
                        />
                        <span className="text-[11px] font-extrabold text-cyan-300">
                          প্যাকেজ বি (প্রিমিয়াম)
                        </span>
                      </label>
                      <input
                        type="text"
                        value={data.packageBName}
                        onChange={(e) => updateField('packageBName', e.target.value)}
                        placeholder="প্যাকেজ বি (প্রিমিয়াম)"
                        className="w-full bg-[#161628] border border-white/15 rounded-lg px-2 py-1 text-white text-[11px] outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="font-bold text-violet-300">
                    খাতওয়ারি হিসাব ({toBanglaDigits(data.rows.length)}টি)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateField('rows', [
                        ...data.rows,
                        { id: `br-${Date.now()}`, title: '', amountA: '0', amountB: '0' },
                      ])
                    }
                    className="px-2.5 py-1 rounded-lg bg-violet-500/20 text-violet-200 border border-violet-400/30 text-[11px] font-bold cursor-pointer hover:bg-violet-500/30"
                  >
                    + খাত যোগ
                  </button>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {data.rows.map((row, idx) => (
                    <div
                      key={row.id}
                      className="bg-[#0d0d1a] border border-white/10 rounded-xl p-2.5 space-y-1.5"
                    >
                      <div className="flex justify-between items-center">
                        <span className="text-[11px] font-bold text-zinc-400">
                          খাত {toBanglaDigits(idx + 1)}
                        </span>
                        {data.rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'rows',
                                data.rows.filter((x) => x.id !== row.id)
                              )
                            }
                            className="text-red-400 hover:text-red-300 text-[11px] cursor-pointer"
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
                            data.rows.map((x) =>
                              x.id === row.id ? { ...x, title: e.target.value } : x
                            )
                          )
                        }
                        placeholder="খাতের বিবরণ..."
                        className="w-full bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-white outline-none"
                      />
                      <div
                        className={`grid ${
                          showPkgA && showPkgB ? 'grid-cols-2' : 'grid-cols-1'
                        } gap-1.5`}
                      >
                        {showPkgA && (
                          <div>
                            <label className="block text-[10px] text-zinc-400 mb-0.5 truncate">
                              {data.packageAName || 'প্যাকেজ এ'} (৳)
                            </label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={row.amountA}
                              onChange={(e) =>
                                updateField(
                                  'rows',
                                  data.rows.map((x) =>
                                    x.id === row.id ? { ...x, amountA: e.target.value } : x
                                  )
                                )
                              }
                              placeholder="০"
                              className="w-full bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-emerald-300 font-bold tabular-nums outline-none"
                            />
                          </div>
                        )}
                        {showPkgB && (
                          <div>
                            <label className="block text-[10px] text-zinc-400 mb-0.5 truncate">
                              {data.packageBName || 'প্যাকেজ বি'} (৳)
                            </label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={row.amountB}
                              onChange={(e) =>
                                updateField(
                                  'rows',
                                  data.rows.map((x) =>
                                    x.id === row.id ? { ...x, amountB: e.target.value } : x
                                  )
                                )
                              }
                              placeholder="০"
                              className="w-full bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-cyan-300 font-bold tabular-nums outline-none"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Optional Discounts */}
                <div
                  className={`grid ${showPkgA && showPkgB ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}
                >
                  {showPkgA && (
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1 truncate">
                        ছাড় — {data.packageAName || 'প্যাকেজ এ'} (৳)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={data.discountA}
                        onChange={(e) => updateField('discountA', e.target.value)}
                        className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-1.5 text-white tabular-nums outline-none"
                      />
                    </div>
                  )}
                  {showPkgB && (
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1 truncate">
                        ছাড় — {data.packageBName || 'প্যাকেজ বি'} (৳)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={data.discountB}
                        onChange={(e) => updateField('discountB', e.target.value)}
                        className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-1.5 text-white tabular-nums outline-none"
                      />
                    </div>
                  )}
                </div>

                <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={data.showInWords}
                    onChange={(e) => updateField('showInWords', e.target.checked)}
                    className="rounded accent-violet-400 cursor-pointer"
                  />
                  <span>টেবিলের নিচে কথায় মোট বাজেট দেখাও</span>
                </label>

                <div className="bg-[#0d0d1a] border border-violet-400/30 rounded-xl p-2.5 flex justify-between items-center gap-2">
                  {showPkgA && (
                    <div>
                      <div className="text-[10px] text-zinc-400">
                        {data.packageAName || 'প্যাকেজ এ'} মোট
                      </div>
                      <div className="text-sm font-extrabold text-emerald-300 tabular-nums">
                        {formatBanglaCurrencyNumber(String(totals.totalA))} টাকা
                      </div>
                    </div>
                  )}
                  {showPkgB && (
                    <div className={showPkgA ? 'text-right' : 'text-left'}>
                      <div className="text-[10px] text-zinc-400">
                        {data.packageBName || 'প্যাকেজ বি'} মোট
                      </div>
                      <div className="text-sm font-extrabold text-cyan-300 tabular-nums">
                        {formatBanglaCurrencyNumber(String(totals.totalB))} টাকা
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* TAB 2: Header Info, Recipient, Subject & Intro */}
            {subTab === 'info' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[11px] text-zinc-400">শিরোনাম:</label>
                  <TextFormatToolbar
                    fontSize={fs.mainTitle}
                    min={16}
                    max={42}
                    styleValue={st.mainTitle}
                    onFontSizeChange={(v) => updateFontSize('mainTitle', v)}
                    onStyleChange={(patch) => updateTextStyle('mainTitle', patch)}
                  />
                  <input
                    type="text"
                    value={data.mainTitle}
                    onChange={(e) => updateField('mainTitle', e.target.value)}
                    placeholder="বাজেট প্রোপোজাল"
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] text-zinc-400">
                    উপ-শিরোনাম (ম্যাজিক শো / ব্র্যান্ড):
                  </label>
                  <TextFormatToolbar
                    fontSize={fs.brandSubline}
                    min={9}
                    max={24}
                    styleValue={st.brandSubline}
                    onFontSizeChange={(v) => updateFontSize('brandSubline', v)}
                    onStyleChange={(patch) => updateTextStyle('brandSubline', patch)}
                  />
                  <input
                    type="text"
                    value={data.brandSubline}
                    onChange={(e) => updateField('brandSubline', e.target.value)}
                    placeholder="ম্যাজিক শো পরিবেশনা — ..."
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] text-zinc-400">তারিখ, রেফারেন্স নং ও মেয়াদ:</span>
                  <TextFormatToolbar
                    fontSize={fs.meta}
                    min={9}
                    max={22}
                    styleValue={st.meta}
                    onFontSizeChange={(v) => updateFontSize('meta', v)}
                    onStyleChange={(patch) => updateTextStyle('meta', patch)}
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="date"
                      value={data.budgetDate}
                      onChange={(e) => updateField('budgetDate', e.target.value)}
                      className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-2 py-2 text-white outline-none text-[11px]"
                    />
                    <input
                      type="text"
                      value={data.refNo}
                      onChange={(e) => updateField('refNo', e.target.value)}
                      placeholder="VP-MS-2026/01"
                      className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white outline-none"
                    />
                    <input
                      type="text"
                      value={data.validityPeriod}
                      onChange={(e) => updateField('validityPeriod', e.target.value)}
                      placeholder="১৫ দিন"
                      className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white outline-none"
                    />
                  </div>
                </div>

                <div className="pt-1 border-t border-white/10 space-y-2">
                  <span className="block text-[11px] font-bold text-violet-300">বরাবর ও বিষয়:</span>
                  <TextFormatToolbar
                    fontSize={fs.callout}
                    min={10}
                    max={24}
                    styleValue={st.callout}
                    onFontSizeChange={(v) => updateFontSize('callout', v)}
                    onStyleChange={(patch) => updateTextStyle('callout', patch)}
                  />
                  <input
                    type="text"
                    value={data.recipientTo}
                    onChange={(e) => updateField('recipientTo', e.target.value)}
                    placeholder="অধ্যক্ষ / ইভেন্ট কো-অর্ডিনেটর"
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={data.organizationName}
                      onChange={(e) => updateField('organizationName', e.target.value)}
                      placeholder="প্রতিষ্ঠান / স্কুলের নাম"
                      className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                    />
                    <input
                      type="text"
                      value={data.organizationAddress}
                      onChange={(e) => updateField('organizationAddress', e.target.value)}
                      placeholder="ঠিকানা"
                      className="bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    value={data.subjectLine}
                    onChange={(e) => updateField('subjectLine', e.target.value)}
                    placeholder="বিষয়..."
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] text-zinc-400">
                    সূচনা অনুচ্ছেদ (অভিনন্দন ও শোয়ের সময়কাল):
                  </label>
                  <TextFormatToolbar
                    fontSize={fs.intro}
                    min={10}
                    max={24}
                    styleValue={st.intro}
                    onFontSizeChange={(v) => updateFontSize('intro', v)}
                    onStyleChange={(patch) => updateTextStyle('intro', patch)}
                  />
                  <textarea
                    rows={4}
                    value={data.introParagraph}
                    onChange={(e) => updateField('introParagraph', e.target.value)}
                    placeholder="প্রতিষ্ঠানকে ধন্যবাদ ও প্রস্তাবনার ভূমিকা..."
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white outline-none leading-relaxed"
                  />
                </div>
              </>
            )}

            {/* TAB 3: Requirements, Payment Terms & Multi-YouTube Video Reference Thumbnails */}
            {subTab === 'terms' && (
              <>
                <div className="space-y-1.5 pb-2 border-b border-white/10">
                  <span className="block text-[11px] text-zinc-300 font-bold">
                    করণীয় ও শর্তাবলি লেখা ফরম্যাট:
                  </span>
                  <TextFormatToolbar
                    fontSize={fs.list}
                    min={10}
                    max={24}
                    styleValue={st.list}
                    onFontSizeChange={(v) => updateFontSize('list', v)}
                    onStyleChange={(patch) => updateTextStyle('list', patch)}
                  />
                </div>

                {/* Section 2 */}
                <div className="space-y-2 pb-2 border-b border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-violet-300">আয়োজক / কর্তৃপক্ষের করণীয়</span>
                    <button
                      type="button"
                      onClick={() => updateField('requirements', [...data.requirements, ''])}
                      className="px-2 py-1 rounded-lg bg-violet-500/20 text-violet-200 border border-violet-400/30 text-[10px] font-bold cursor-pointer"
                    >
                      + পয়েন্ট যোগ
                    </button>
                  </div>
                  <input
                    type="text"
                    value={data.section2Title}
                    onChange={(e) => updateField('section2Title', e.target.value)}
                    placeholder="২. স্কুল কর্তৃপক্ষের করণীয়"
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-1.5 text-white outline-none"
                  />
                  <div className="space-y-1.5">
                    {data.requirements.map((req, idx) => (
                      <div key={idx} className="flex items-start gap-1.5">
                        <textarea
                          rows={2}
                          value={req}
                          onChange={(e) =>
                            updateField(
                              'requirements',
                              data.requirements.map((r, i) => (i === idx ? e.target.value : r))
                            )
                          }
                          placeholder={`করণীয় ${toBanglaDigits(idx + 1)}...`}
                          className="flex-1 bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-1.5 text-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateField(
                              'requirements',
                              data.requirements.filter((_, i) => i !== idx)
                            )
                          }
                          className="p-2 rounded-lg bg-red-500/15 hover:bg-red-500 text-red-300 hover:text-white cursor-pointer"
                          title="মুছুন"
                        >
                          <i className="fa-solid fa-trash text-[10px]"></i>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Section 3 */}
                <div className="space-y-2 pb-2 border-b border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-cyan-300">পেমেন্ট ও বুকিং শর্তাবলি</span>
                    <button
                      type="button"
                      onClick={() => updateField('paymentTerms', [...data.paymentTerms, ''])}
                      className="px-2 py-1 rounded-lg bg-cyan-500/20 text-cyan-200 border border-cyan-400/30 text-[10px] font-bold cursor-pointer"
                    >
                      + শর্ত যোগ
                    </button>
                  </div>
                  <input
                    type="text"
                    value={data.section3Title}
                    onChange={(e) => updateField('section3Title', e.target.value)}
                    placeholder="৩. পেমেন্ট ও বুকিং শর্তাবলি"
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-1.5 text-white outline-none"
                  />
                  <div className="space-y-1.5">
                    {data.paymentTerms.map((term, idx) => (
                      <div key={idx} className="flex items-start gap-1.5">
                        <textarea
                          rows={2}
                          value={term}
                          onChange={(e) =>
                            updateField(
                              'paymentTerms',
                              data.paymentTerms.map((t, i) => (i === idx ? e.target.value : t))
                            )
                          }
                          placeholder={`শর্ত ${toBanglaDigits(idx + 1)}...`}
                          className="flex-1 bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-1.5 text-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateField(
                              'paymentTerms',
                              data.paymentTerms.filter((_, i) => i !== idx)
                            )
                          }
                          className="p-2 rounded-lg bg-red-500/15 hover:bg-red-500 text-red-300 hover:text-white cursor-pointer"
                          title="মুছুন"
                        >
                          <i className="fa-solid fa-trash text-[10px]"></i>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Reference Video Thumbnails (Multiple + Resizable + Click-to-Play) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-red-300 flex items-center gap-1.5">
                      <i className="fa-brands fa-youtube text-red-400"></i>
                      <span>৪. পূর্ববর্তী শো-এর ভিডিও লিংক (থাম্বনেইল)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateField('referenceVideos', [
                          ...data.referenceVideos,
                          { id: `vid-${Date.now()}`, url: '', caption: '' },
                        ])
                      }
                      className="px-2 py-1 rounded-lg bg-red-500/20 text-red-200 border border-red-400/35 text-[10px] font-bold cursor-pointer hover:bg-red-500/30"
                    >
                      + ভিডিও লিংক যোগ
                    </button>
                  </div>

                  <input
                    type="text"
                    value={data.referenceVideoLabel}
                    onChange={(e) => updateField('referenceVideoLabel', e.target.value)}
                    placeholder="পূর্ববর্তী শো-এর ভিডিও লিংক (রেফারেন্স)"
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-1.5 text-white outline-none"
                  />

                  <div className="bg-[#0d0d1a] border border-white/10 rounded-xl p-2 space-y-1">
                    <div className="flex justify-between text-[10px] text-zinc-400">
                      <span>থাম্বনেইল ছবির সাইজ (ছোট-বড়):</span>
                      <span className="text-cyan-300 font-bold tabular-nums">
                        {toBanglaDigits(data.videoThumbWidthPx)}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={90}
                      max={300}
                      value={data.videoThumbWidthPx}
                      onChange={(e) => updateField('videoThumbWidthPx', Number(e.target.value))}
                      className="w-full accent-red-400 cursor-pointer"
                    />
                  </div>

                  {data.referenceVideos.length === 0 ? (
                    <div className="text-[11px] text-zinc-500 italic bg-[#0d0d1a] border border-dashed border-white/10 rounded-xl p-2.5 text-center">
                      এখনো কোনো ভিডিও লিংক যোগ করা হয়নি — উপরে &ldquo;+ ভিডিও লিংক যোগ&rdquo; ক্লিক করুন (লিংক দেখা যাবে না, শুধু ক্লিকেবল থাম্বনেইল দেখাবে)।
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {data.referenceVideos.map((vid, vIdx) => (
                        <div
                          key={vid.id}
                          className="bg-[#0d0d1a] border border-white/15 rounded-xl p-2 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold text-zinc-400">
                              ভিডিও {toBanglaDigits(vIdx + 1)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateField(
                                  'referenceVideos',
                                  data.referenceVideos.filter((v) => v.id !== vid.id)
                                )
                              }
                              className="text-red-400 hover:text-red-300 text-[10px] cursor-pointer"
                            >
                              মুছুন
                            </button>
                          </div>
                          <input
                            type="text"
                            value={vid.url}
                            onChange={(e) => {
                              setThumbAttempts((prev) => ({ ...prev, [vid.id]: 0 }));
                              updateField(
                                'referenceVideos',
                                data.referenceVideos.map((v) =>
                                  v.id === vid.id ? { ...v, url: e.target.value } : v
                                )
                              );
                            }}
                            placeholder="YouTube ভিডিও লিংক দিন (যেমন: https://youtu.be/...)"
                            className="w-full bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-cyan-300 outline-none"
                          />
                          <input
                            type="text"
                            value={vid.caption || ''}
                            onChange={(e) =>
                              updateField(
                                'referenceVideos',
                                data.referenceVideos.map((v) =>
                                  v.id === vid.id ? { ...v, caption: e.target.value } : v
                                )
                              )
                            }
                            placeholder="ঐচ্ছিক ক্যাপশন (যেমন: স্কুল শো হাইলাইটস)"
                            className="w-full bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1 text-white outline-none text-[11px]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* TAB 4: Logo Resize, Watermark, Signature Link, Footer, Contact & Colors */}
            {subTab === 'brand' && (
              <>
                {/* 1. Top Logo URL + Upload + Size Slider */}
                <div className="bg-[#0d0d1a] border border-cyan-400/25 rounded-xl p-2.5 space-y-2">
                  <div className="flex justify-between items-center gap-2">
                    <label className="flex items-center gap-2 text-[11px] font-bold text-cyan-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.showLogo}
                        onChange={(e) => updateField('showLogo', e.target.checked)}
                        className="rounded accent-cyan-400 cursor-pointer"
                      />
                      <span>উপরের লোগো দেখাও</span>
                    </label>
                    <div className="flex items-center gap-2">
                      {data.logoUrl && (
                        <button
                          type="button"
                          onClick={() => setData((p) => ({ ...p, logoUrl: '', showLogo: false }))}
                          className="text-[10px] text-red-400 cursor-pointer"
                        >
                          মুছুন
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => logoFileRef.current?.click()}
                        className="text-[11px] font-bold text-cyan-300 cursor-pointer"
                      >
                        আপলোড
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={data.logoUrl.startsWith('data:') ? 'আপলোডকৃত লোগো' : data.logoUrl}
                    readOnly={data.logoUrl.startsWith('data:')}
                    onChange={(e) =>
                      setData((p) => ({
                        ...p,
                        logoUrl: e.target.value,
                        ...(e.target.value.trim() ? { showLogo: true } : {}),
                      }))
                    }
                    placeholder="লোগো ইমেজ লিংক বা ড্রাইভ লিংক..."
                    className="w-full bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-white outline-none"
                  />
                  <div>
                    <div className="flex justify-between text-[10px] text-zinc-400 mb-0.5">
                      <span>লোগোর সাইজ (ছোট-বড়):</span>
                      <span className="text-cyan-300 font-bold tabular-nums">
                        {toBanglaDigits(data.logoSizePx)}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={28}
                      max={140}
                      value={data.logoSizePx}
                      onChange={(e) => updateField('logoSizePx', Number(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                </div>

                {/* 2. Center Watermark Logo + Scale + Opacity */}
                <div className="bg-[#0d0d1a] border border-amber-400/25 rounded-xl p-2.5 space-y-2">
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-bold text-amber-300 text-[11px]">
                      মাঝখানে ওয়াটারমার্ক লোগো
                    </span>
                    <div className="flex items-center gap-2">
                      {data.watermarkUrl && (
                        <button
                          type="button"
                          onClick={() => updateField('watermarkUrl', '')}
                          className="text-[10px] text-red-400 cursor-pointer"
                        >
                          মুছুন
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => watermarkFileRef.current?.click()}
                        className="text-[11px] font-bold text-amber-300 cursor-pointer"
                      >
                        আপলোড
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={
                      data.watermarkUrl.startsWith('data:')
                        ? 'আপলোডকৃত ওয়াটারমার্ক'
                        : data.watermarkUrl
                    }
                    readOnly={data.watermarkUrl.startsWith('data:')}
                    onChange={(e) => updateField('watermarkUrl', e.target.value)}
                    placeholder="ওয়াটারমার্ক ইমেজ লিংক দিন বা আপলোড করুন..."
                    className="w-full bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-white outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex justify-between text-[10px] text-zinc-400">
                        <span>স্বচ্ছতা (Opacity):</span>
                        <span className="text-amber-300 font-bold">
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
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-zinc-400">
                        <span>ওয়াটারমার্ক জুম:</span>
                        <span className="text-amber-300 font-bold">
                          {toBanglaDigits(data.watermarkScale)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={160}
                        value={data.watermarkScale}
                        onChange={(e) => updateField('watermarkScale', Number(e.target.value))}
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. Signature Image Link + Upload + Zoom + Name/Subline */}
                <div className="bg-[#0d0d1a] border border-purple-400/25 rounded-xl p-2.5 space-y-2">
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-bold text-purple-300 text-[11px]">
                      স্বাক্ষর (ইমেজ লিংক ও নাম):
                    </span>
                    <div className="flex items-center gap-2">
                      {data.signatureUrl && (
                        <button
                          type="button"
                          onClick={() => updateField('signatureUrl', '')}
                          className="text-[10px] text-red-400 cursor-pointer"
                        >
                          মুছুন
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => sigFileRef.current?.click()}
                        className="text-[11px] font-bold text-purple-300 cursor-pointer"
                      >
                        আপলোড
                      </button>
                    </div>
                  </div>
                  <TextFormatToolbar
                    fontSize={fs.signer}
                    min={9}
                    max={24}
                    styleValue={st.signer}
                    onFontSizeChange={(v) => updateFontSize('signer', v)}
                    onStyleChange={(patch) => updateTextStyle('signer', patch)}
                  />
                  <input
                    type="text"
                    value={
                      data.signatureUrl.startsWith('data:')
                        ? 'আপলোডকৃত স্বাক্ষর'
                        : data.signatureUrl
                    }
                    readOnly={data.signatureUrl.startsWith('data:')}
                    onChange={(e) => updateField('signatureUrl', e.target.value)}
                    placeholder="স্বাক্ষর ইমেজ লিংক দিন বা আপলোড করুন..."
                    className="w-full bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-white outline-none"
                  />
                  {data.signatureUrl && (
                    <div>
                      <div className="flex justify-between text-[10px] text-zinc-400">
                        <span>স্বাক্ষরের সাইজ:</span>
                        <span className="text-purple-300 font-bold">
                          {toBanglaDigits(data.signatureZoom)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={50}
                        max={200}
                        value={data.signatureZoom}
                        onChange={(e) => updateField('signatureZoom', Number(e.target.value))}
                        className="w-full accent-purple-400 cursor-pointer"
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={data.signerName}
                      onChange={(e) => updateField('signerName', e.target.value)}
                      placeholder="স্বাক্ষরকারীর নাম"
                      className="bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-white outline-none"
                    />
                    <input
                      type="text"
                      value={data.signerSubline}
                      onChange={(e) => updateField('signerSubline', e.target.value)}
                      placeholder="স্বাক্ষর ও তারিখ"
                      className="bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-white outline-none"
                    />
                  </div>
                </div>

                {/* Social Media Icons & Editable Links Above Footer */}
                <div className="bg-[#0d0d1a] border border-sky-400/25 rounded-xl p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-sky-300">
                      সোশ্যাল মিডিয়া আইকন ও লিংক (ফুটারের উপরে):
                    </span>
                    <button
                      type="button"
                      onClick={() => updateField('socialLinks', createDefaultSocialLinks())}
                      className="text-[10px] font-bold text-sky-300 hover:text-sky-200 cursor-pointer"
                    >
                      ডিফল্ট লিংক রিসেট
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] text-zinc-400 mb-0.5">
                      <span>আইকন সাইজ (ছোট-বড়):</span>
                      <span className="text-sky-300 font-bold tabular-nums">
                        {toBanglaDigits(data.socialIconSizePx)}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={40}
                      value={data.socialIconSizePx}
                      onChange={(e) => updateField('socialIconSizePx', Number(e.target.value))}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {data.socialLinks.map((soc) => (
                      <div
                        key={soc.id}
                        className="flex items-center gap-2 bg-[#161628] border border-white/10 rounded-lg p-1.5"
                      >
                        <input
                          type="checkbox"
                          checked={soc.enabled}
                          onChange={(e) =>
                            updateField(
                              'socialLinks',
                              data.socialLinks.map((s) =>
                                s.id === soc.id ? { ...s, enabled: e.target.checked } : s
                              )
                            )
                          }
                          title={`${soc.name} প্রিভিউতে দেখাও`}
                          className="accent-sky-400 rounded cursor-pointer shrink-0"
                        />
                        <span
                          className="w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0"
                          style={{ backgroundColor: soc.color }}
                          title={soc.name}
                        >
                          {renderSocialVectorIcon(soc.iconKey, 24)}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] font-bold text-zinc-300 leading-tight mb-0.5">
                            {soc.name}
                          </div>
                          <input
                            type="text"
                            value={soc.url}
                            onChange={(e) =>
                              updateField(
                                'socialLinks',
                                data.socialLinks.map((s) =>
                                  s.id === soc.id ? { ...s, url: e.target.value } : s
                                )
                              )
                            }
                            placeholder={`${soc.name} লিংক দিন...`}
                            className="w-full bg-[#0d0d1a] border border-white/10 rounded px-2 py-1 text-[11px] text-cyan-300 outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Bill-Style Footer Section */}
                <div className="space-y-1.5 pt-1 border-t border-white/10">
                  <span className="block text-[11px] font-bold text-emerald-300">
                    নিচের ফুটার (বিল পেজের মতো):
                  </span>
                  <TextFormatToolbar
                    fontSize={fs.footer}
                    min={9}
                    max={24}
                    styleValue={st.footer}
                    onFontSizeChange={(v) => updateFontSize('footer', v)}
                    onStyleChange={(patch) => updateTextStyle('footer', patch)}
                  />
                  <input
                    type="text"
                    value={data.footerText}
                    onChange={(e) => updateField('footerText', e.target.value)}
                    placeholder="ফুটার বার্তা..."
                    className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-1.5 text-white outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-zinc-400 mb-1">
                        ফুটার ব্যাকগ্রাউন্ড
                      </label>
                      <input
                        type="color"
                        value={data.footerBg}
                        onChange={(e) => updateField('footerBg', e.target.value)}
                        className="w-full h-7 rounded-lg cursor-pointer bg-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-zinc-400 mb-1">
                        ফুটার লেখা রঙ
                      </label>
                      <input
                        type="color"
                        value={data.footerTextColor}
                        onChange={(e) => updateField('footerTextColor', e.target.value)}
                        className="w-full h-7 rounded-lg cursor-pointer bg-transparent"
                      />
                    </div>
                  </div>
                </div>

                {/* Theme Colors */}
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/10">
                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-1">পৃষ্ঠার রঙ</label>
                    <input
                      type="color"
                      value={data.pageBgColor}
                      onChange={(e) => updateField('pageBgColor', e.target.value)}
                      className="w-full h-8 rounded-lg cursor-pointer bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-1">প্রধান রঙ</label>
                    <input
                      type="color"
                      value={data.accentColor}
                      onChange={(e) => updateField('accentColor', e.target.value)}
                      className="w-full h-8 rounded-lg cursor-pointer bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-1">সাব-লাইন রঙ</label>
                    <input
                      type="color"
                      value={data.highlightColor}
                      onChange={(e) => updateField('highlightColor', e.target.value)}
                      className="w-full h-8 rounded-lg cursor-pointer bg-transparent"
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right 7 Cols: Live A4 Preview & Export */}
        <div className="xl:col-span-7 space-y-3">
          <div className="bg-[#111120] border border-white/10 rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-extrabold text-violet-300">
                লাইভ A4 বাজেট প্রোপোজাল প্রিভিউ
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
                    borderRadius: '6px',
                  }}
                >
                  {renderSheet(resolvedLogo, resolvedSig, resolvedWatermark, null, true)}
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
              <i
                className={`fa-solid ${
                  isExporting === 'png' ? 'fa-spinner fa-spin' : 'fa-image'
                } mr-2`}
              ></i>
              PNG ইমেজ ডাউনলোড
            </button>
            <button
              type="button"
              disabled={isExporting !== null}
              onClick={() => handleExport('pdf')}
              className="bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 text-white font-extrabold px-5 py-2.5 rounded-xl text-xs sm:text-sm cursor-pointer"
            >
              <i
                className={`fa-solid ${
                  isExporting === 'pdf' ? 'fa-spinner fa-spin' : 'fa-file-pdf'
                } mr-2`}
              ></i>
              A4 PDF ডাউনলোড
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Video Player Modal when clicking any Reference Video Thumbnail */}
      {activeVideoPlayer && (
        <div
          className="fixed inset-0 z-[10020] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveVideoPlayer(null)}
        >
          <div
            className="w-full max-w-2xl bg-[#121224] border border-white/15 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <i className="fa-brands fa-youtube text-red-500 text-lg shrink-0"></i>
                <h3 className="text-sm font-bold text-white truncate">
                  {activeVideoPlayer.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideoPlayer(null)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200 font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              {activeVideoPlayer.embedUrl ? (
                <iframe
                  src={activeVideoPlayer.embedUrl}
                  title={activeVideoPlayer.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <p className="text-xs text-zinc-300">
                    এই ভিডিও লিংকটি সরাসরি এম্বেড করা যায়নি। নিচের লিংকে গিয়ে দেখুন:
                  </p>
                  <a
                    href={activeVideoPlayer.watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
                  >
                    ভিডিও চালু করুন
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
