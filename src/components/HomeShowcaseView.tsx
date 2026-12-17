import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toAppAssetUrl } from '../utils/moneyReceiptUtils';
import {
  RichFormattedText,
  sanitizeTextStyleConfig,
  stripRichTextTokens,
  TextStyleConfig,
} from '../utils/richTextFormatting';
import {
  CatalogSyncInfo,
  RichTextEditorField,
  SelectionStyleMetrics,
  SyncStatusBadge,
  TextStyleToolbar,
  ToolbarStyleAction,
  WordEditableHandle,
  WordEditableSurface,
} from './RichTextEditorField';

export type ShowcaseTargetTab =
  | 'videos'
  | 'books'
  | 'gimmick'
  | 'portfolio'
  | 'budget'
  | 'bill'
  | 'receipt'
  | 'business';

export interface HomeTabStyles {
  title?: TextStyleConfig;
  subtitle?: TextStyleConfig;
  description?: TextStyleConfig;
  highlights?: TextStyleConfig;
}

export interface HomeTabOverride {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  styles?: HomeTabStyles;
  updatedAt?: string;
}

interface HomeShowcaseViewProps {
  onSelectTab: (tab: ShowcaseTargetTab) => void;
  counts?: {
    videos: number;
    books: number;
    gimmicks?: number;
  };
  isAdmin?: boolean;
  savedOverrides?: HomeTabOverride[];
  onSaveOverrides?: (next: HomeTabOverride[]) => Promise<void> | void;
  onForceSyncServer?: () => Promise<void> | void;
  onConnectCloudSync?: () => Promise<void> | void;
  syncInfo?: CatalogSyncInfo;
  showToast?: (msg: string) => void;
}

interface TabGuideItem {
  id: ShowcaseTargetTab;
  title: string;
  subtitle: string;
  icon: string;
  accentHex: string;
  description: string;
  highlights: string[];
}

type ActiveEditorField = 'title' | 'subtitle' | 'description' | 'highlights';

const FIELD_LABELS: Record<ActiveEditorField, string> = {
  title: 'শিরোনাম',
  subtitle: 'উপ-শিরোনাম',
  description: 'মূল বিবরণ',
  highlights: 'বুলেট পয়েন্ট',
};

const DEFAULT_INTRO = {
  id: 'intro',
  title: 'হোম পেজ — সব ফিচার ও ট্যাব পরিচিতি',
  subtitle:
    'প্রতিটি ট্যাবের কোন অপশন কীভাবে কাজ করে নিচে দেখে নিন; পুরো বিবরণ পড়তে লেখার উপর ক্লিক করুন অথবা সরাসরি ট্যাবে প্রবেশ করুন।',
};

const TAB_GUIDE_ITEMS: TabGuideItem[] = [
  {
    id: 'videos',
    title: 'ভিডিও (টিউটোরিয়াল ও শো)',
    subtitle: 'মাল্টি-প্ল্যাটফর্ম প্লেয়ার ও ফোল্ডার লাইব্রেরি',
    icon: '/assets/aistudio/33333333333333333333333333_1eec2629.png',
    accentHex: '#00d2ff',
    description:
      'এই ট্যাবে ইউটিউব, ফেসবুক ও গুগল ড্রাইভের সমস্ত ম্যাজিক টিউটোরিয়াল এবং স্টেজ শো ভিডিও এক জায়গায় দেখা যায়। ফোল্ডার অনুযায়ী ক্যাটাগরি ফিল্টার ও দ্রুত সার্চের মতো আধুনিক প্লেয়ার সুবিধা রয়েছে। এডমিন লগইন থাকলে নতুন সিঙ্গেল বা বাল্ক ভিডিও ও ফোল্ডার সরাসরি যোগ, এডিট এবং ব্যবস্থাপনা করা যায়। প্রতিটি ভিডিওর সাথে বিস্তারিত নোট ও সরাসরি সোর্স লিংকে দেখার অপশন যুক্ত আছে।',
    highlights: [
      'YouTube, Facebook ও Google Drive ভিডিও সরাসরি প্লেব্যাক',
      'ফোল্ডার ক্যাটাগরি ফিল্টার ও তাৎক্ষণিক সার্চ বক্স',
      'রেসপন্সিভ ও বড় ভিডিও স্ক্রিন ভিউ',
      'এডমিন প্যানেল থেকে ভিডিও ও ফোল্ডার যুক্ত/সম্পাদনা',
    ],
  },
  {
    id: 'books',
    title: 'বই সমগ্র (PDF লাইব্রেরি)',
    subtitle: 'ই-বুক রিডার, কভার গ্যালারি ও ডাউনলোড',
    icon: '/assets/aistudio/Booooooooooooo_cd018c22.png',
    accentHex: '#34d399',
    description:
      'ম্যাজিক, সাইকোলজি, মেন্টালিজম এবং সাহিত্য বিষয়ক সকল পিডিএফ বই কভারসহ এই সেকশনে সাজানো রয়েছে। যেকোনো বইয়ের উপর ক্লিক করলেই বিল্ট-ইন প্রিভিউ ভিউয়ারে পুরো বই পড়া যায় এবং এক ক্লিকে ডাউনলোড করা সম্ভব। ফোল্ডার ও নাম ধরে বই খোঁজার পাশাপাশি এডমিনরা গুগল ড্রাইভ বা সরাসরি PDF লিংক থেকে নতুন বই, কভার ছবি ও বিবরণ আপলোড করতে পারবেন।',
    highlights: [
      'অ্যাপের ভেতরেই স্মুথ PDF ভিউয়ার ও ডাউনলোড বাটন',
      'বইয়ের ফোল্ডার, লেখক ও বিবরণভিত্তিক ফিল্টারিং',
      'নতুন বই ও কভার ইমেজ আপলোডের সহজ ফর্ম',
      'মোবাইল ও ডেস্কটপের জন্য রেসপন্সিভ গ্রিড প্রিভিউ',
    ],
  },
  {
    id: 'gimmick',
    title: 'ম্যাজিক গিমিক (স্টোর ও অর্ডার)',
    subtitle: 'প্রপস ক্যাটালগ, ছবি/ভিডিও ও হোয়াটসঅ্যাপ অর্ডার',
    icon: '/assets/aistudio/111111111111111111_65ba576e.png',
    accentHex: '#f472b6',
    description:
      'পেশাদার ও শৌখিন ম্যাজিশিয়ানদের ব্যবহৃত ম্যাজিক প্রপস ও গিমিক পণ্যের ডিজিটাল শোকেস। প্রতিটি পণ্যের দাম, বিস্তারিত বর্ণনা, ডেমো ছবি ও ভিডিও প্রিভিউ দেখা যায় এবং সরাসরি হোয়াটসঅ্যাপের মাধ্যমে বিক্রেতার সাথে যোগাযোগ করে অর্ডার করা যায়। অ্যাডমিন ও কো-অ্যাডমিন নতুন গিমিক পণ্য ছবি/ভিডিও লিংকসহ তালিকাভুক্ত করতে পারেন এবং গুগল ড্রাইভে সরাসরি ছবি আপলোড সাপোর্টও চালু রয়েছে।',
    highlights: [
      'পণ্যের ছবি, ডেমো ভিডিও ও মূল্য তালিকা প্রিভিউ',
      'এক ক্লিকে হোয়াটসঅ্যাপ অর্ডার ও বিস্তারিত ভিউ',
      'ডিভাইস বা গুগল ড্রাইভ থেকে পণ্যের মিডিয়া যোগ',
      'সার্চ ও ক্যাটাগরি অনুযায়ী দ্রুত পণ্য বাছাই',
    ],
  },
  {
    id: 'portfolio',
    title: 'পোর্টফোলিও (Portfolio)',
    subtitle: 'শিল্পী পরিচিতি, স্টেজ শো গ্যালারি ও প্রোফাইল PDF',
    icon: './assets/aistudio/Portf_c24ea21d.png',
    accentHex: '#38bdf8',
    description:
      'শাহানী রাজীব (Midnight Magician)-এর অফিসিয়াল শিল্পী পোর্টফোলিও, অভিজ্ঞতা, অর্জন এবং উল্লেখযোগ্য স্টেজ ও কর্পোরেট শোয়ের সংগ্রহশালা। ক্লায়েন্ট বা ইভেন্ট অর্গানাইজারদের পাঠানোর জন্য এখানে প্রোফাইল তথ্য, পারফরম্যান্স ক্যাটাগরি এবং নতুন প্রজেক্ট কার্ড যোগ বা সম্পাদনা করা যায়। এক ক্লিকে পুরো পোর্টফোলিওটি হাই-রেজোলিউশন PNG বা প্রিন্ট-রেডি PDF আকারে ডাউনলোড করে শেয়ার করা যাবে।',
    highlights: [
      'শিল্পীর বায়ো, অর্জন ও পারফরম্যান্স পরিসংখ্যান',
      'ছবি, ভেন্যু ও বিবরণসহ শো-গ্যালারি যোগ/এডিট',
      'ক্যাটাগরি ফিল্টার (স্টেজ, কর্পোরেট, মেন্টালিজম)',
      'ক্লায়েন্টকে পাঠানোর জন্য তাৎক্ষণিক PNG ও A4 PDF',
    ],
  },
  {
    id: 'budget',
    title: 'বাজেট প্রোপোজাল (Budget Proposal)',
    subtitle: 'খাতওয়ারি খরচের হিসাব, ডিসকাউন্ট ও প্রাক্কলন শিট',
    icon: './assets/aistudio/Budget_Proposal_81e62bc8.png',
    accentHex: '#a78bfa',
    description:
      'ইভেন্ট বা ম্যাজিক শো আয়োজনের সম্পূর্ণ আর্থিক বাজেট ও কোটেশন শিট তৈরির ডেডিকেটেড মডিউল। পারফরম্যান্স ফি, সাউন্ড ও লাইটিং, স্টেজ প্রপস, যাতায়াত ও টেকনিক্যাল টিম—প্রতিটি খাতের পরিমাণ ও দর বসালেই সাব-টোটাল, ছাড়/ডিসকাউন্ট এবং সর্বমোট বাজেট বাংলা সংখ্যা ও কথায় স্বয়ংক্রিয়ভাবে হিসাব হয়ে যায়। অগ্রিম ও বকেয়া পরিশোধের ধাপ উল্লেখ করে সহজেই ক্লায়েন্ট-রেডি PDF ডাউনলোড করতে পারবেন।',
    highlights: [
      'খাতওয়ারি পরিমাণ, একক দর ও অটো-টোটাল ক্যালকুলেশন',
      'ডিসকাউন্ট, অতিরিক্ত চার্জ ও কথায় মোট বাজেট',
      'অগ্রিম ও পরিশোধের সময়সূচী নোট',
      'সর্বশেষ ৫টি বাজেট সংরক্ষণ ও A4 PDF/PNG এক্সপোর্ট',
    ],
  },
  {
    id: 'bill',
    title: 'বিল (Invoice Builder)',
    subtitle: 'ম্যাজিক শো ও ইভেন্টের প্রফেশনাল বিল জেনারেটর',
    icon: './assets/aistudio/Bill_Logo_831f8727.png',
    accentHex: '#F3D574',
    description:
      'ম্যাজিক শো, কর্পোরেট ইভেন্ট বা ব্যক্তিগত অনুষ্ঠানের জন্য পূর্ণাঙ্গ A4 বাংলা বিল বা ইনভয়েস তৈরি করার স্বয়ংসম্পূর্ণ টুল। এখানে ৪টি আলাদা এডিটর ট্যাব রয়েছে—তথ্য ও অনুষ্ঠানের ধরন চেকবক্স, অটো-যোগফল ও বাংলা কথায় টাকার হিসাবসহ ২০ সারি পর্যন্ত আইটেম টেবিল, লোগো-স্বাক্ষর-ওয়াটারমার্ক কন্ট্রোল (X/Y ও জুম), এবং কাস্টম কালার থিম। সাথে রিয়েল QR কোড, 3x PNG ডাউনলোড, A4 ১-আপ ও ২-আপ PDF এবং ক্লাউড সিঙ্ক/ব্যাকআপ সুবিধা রয়েছে।',
    highlights: [
      'অটোমেটিক বাংলা সংখ্যা (০-৯) ও কথায় টাকার রূপান্তর',
      'QR কোড ও স্বাক্ষর-ওয়াটারমার্ক পজিশন স্লাইডার',
      'PNG এবং A4 লম্বালম্বি/ল্যান্ডস্কেপ PDF ডাউনলোড',
      'সর্বশেষ ৫টি বিল সংরক্ষণ, ক্লাউড সিঙ্ক ও JSON/CSV ব্যাকআপ',
    ],
  },
  {
    id: 'receipt',
    title: 'মানি রিসিট (Money Receipt)',
    subtitle: 'চেক সাইজ রসিদ এডিটর ও লাইভ প্রিভিউ',
    icon: '/assets/aistudio/22222222222222222_5f0d6cdf.png',
    accentHex: '#fb7185',
    description:
      'অগ্রিম বা পূর্ণ টাকা গ্রহণের সাথে সাথে প্রিন্ট-রেডি বাংলা মানি রিসিট তৈরি ও ডাউনলোড করার মডিউল। গৃহীত টাকা লিখলেই স্বয়ংক্রিয়ভাবে বাংলা কথায় রূপান্তর হয় এবং বকেয়া ০ দিলে স্ট্যাটাস "সম্পূর্ণ পরিশোধিত" হয়ে যায়। পূর্বের বিল থেকে ডেটা ইমপোর্ট, ক্যাশ/চেক/বিকাশ সিলেকশন, ট্রান্সপারেন্ট PNG লোগো-স্বাক্ষর-ওয়াটারমার্ক পজিশনিং, শেষ ৫টি রিসিট কুইক-লোড এবং A4 টপ-১/৩ অংশে প্রিন্টযোগ্য PDF এক্সপোর্ট সুবিধা পাবেন।',
    highlights: [
      'সর্বশেষ ৫টি রিসিট চিপ আকারে সংরক্ষণ ও লোড',
      'পূর্বের বিলের তথ্য ১ ক্লিকে রিসিটে ইমপোর্ট',
      'রসিদের লোগো, স্বাক্ষর ও ওয়াটারমার্ক অ্যাডজাস্টমেন্ট',
      'উচ্চমানের PNG ও কাটিং-লাইনসহ A4 PDF ডাউনলোড',
    ],
  },
  {
    id: 'business',
    title: 'বিজনেস প্রোপোজাল (Business Proposal)',
    subtitle: 'কর্পোরেট ও ইভেন্ট প্রস্তাবনা পত্র তৈরি',
    icon: './assets/aistudio/Business_Proposal_dcf72ec7.png',
    accentHex: '#fb923c',
    description:
      'যেকোনো কর্পোরেট ইভেন্ট, ব্র্যান্ড অ্যাক্টিভেশন, বিশ্ববিদ্যালয় ফেস্ট বা বিশেষ অনুষ্ঠানের জন্য পেশাদার বিজনেস প্রোপোজাল ডকুমেন্ট তৈরি করুন। ক্লায়েন্টের নাম ও ঠিকানা, অনুষ্ঠানের মূল ধারণা ও উদ্দেশ্য, শোয়ের ধাপসমূহ, মঞ্চ ও সাউন্ডের প্রয়োজনীয়তা, শর্তাবলী এবং ব্র্যান্ড লোগো-স্বাক্ষর সবই লাইভ এডিট করা যায়। তৈরি করা প্রস্তাবনাটি অটো-সেভ হয়ে থাকে এবং যেকোনো সময় A4 PDF হিসেবে এক্সপোর্ট করা যায়।',
    highlights: [
      'প্রোপোজাল নং, তারিখ ও ক্লায়েন্ট পরিচিতি এডিটর',
      'অনুষ্ঠানের ধাপ, টেকনিক্যাল চাহিদা ও শর্তাবলী তালিকা',
      'লোগো, স্বাক্ষর ও ওয়াটারমার্কসহ A4 লাইভ প্রিভিউ',
      'সর্বশেষ ৫টি প্রস্তাবনা সেভ ও PNG/PDF ডাউনলোড',
    ],
  },
];

function cleanStylesObject(raw: HomeTabStyles): HomeTabStyles | undefined {
  const clean: HomeTabStyles = {};
  const t = sanitizeTextStyleConfig(raw.title);
  const s = sanitizeTextStyleConfig(raw.subtitle);
  const d = sanitizeTextStyleConfig(raw.description);
  const h = sanitizeTextStyleConfig(raw.highlights);
  if (t) clean.title = t;
  if (s) clean.subtitle = s;
  if (d) clean.description = d;
  if (h) clean.highlights = h;
  return Object.keys(clean).length > 0 ? clean : undefined;
}

export const HomeShowcaseView: React.FC<HomeShowcaseViewProps> = ({
  onSelectTab,
  counts,
  isAdmin = false,
  savedOverrides = [],
  onSaveOverrides,
  onForceSyncServer,
  onConnectCloudSync,
  syncInfo,
  showToast,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  // Editor modal state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSubtitle, setDraftSubtitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftHighlights, setDraftHighlights] = useState<string[]>([]);
  const [draftStyles, setDraftStyles] = useState<HomeTabStyles>({});
  const [isSaving, setIsSaving] = useState(false);

  // Auto-sync control & active frozen top toolbar tracking
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
  const [isDirty, setIsDirty] = useState(false);
  const [activeField, setActiveField] = useState<ActiveEditorField>('description');
  const [selStyleByField, setSelStyleByField] = useState<Record<ActiveEditorField, TextStyleConfig | null>>({
    title: null,
    subtitle: null,
    description: null,
    highlights: null,
  });
  const [selMetricsByField, setSelMetricsByField] = useState<
    Record<ActiveEditorField, SelectionStyleMetrics | null>
  >({
    title: null,
    subtitle: null,
    description: null,
    highlights: null,
  });

  const titleFieldRef = useRef<WordEditableHandle | null>(null);
  const subtitleFieldRef = useRef<WordEditableHandle | null>(null);
  const descriptionFieldRef = useRef<WordEditableHandle | null>(null);
  const [activeHighlightIdx, setActiveHighlightIdx] = useState<number>(0);
  const highlightSurfaceRefs = useRef<Record<number, WordEditableHandle | null>>({});

  const overrideMap = useMemo(() => {
    const map = new Map<string, HomeTabOverride>();
    savedOverrides.forEach((ov) => {
      if (ov && typeof ov.id === 'string') {
        map.set(ov.id, ov);
      }
    });
    return map;
  }, [savedOverrides]);

  const resolvedIntro = useMemo(() => {
    const ov = overrideMap.get('intro');
    return {
      title: ov?.title?.trim() ? ov.title : DEFAULT_INTRO.title,
      subtitle: ov?.subtitle?.trim() ? ov.subtitle : DEFAULT_INTRO.subtitle,
      styles: ov?.styles || {},
      hasOverride: Boolean(ov),
    };
  }, [overrideMap]);

  const resolvedItems = useMemo(() => {
    return TAB_GUIDE_ITEMS.map((base) => {
      const ov = overrideMap.get(base.id);
      if (!ov) {
        return {
          ...base,
          styles: {} as HomeTabStyles,
          hasOverride: false,
        };
      }
      return {
        ...base,
        title: ov.title?.trim() ? ov.title : base.title,
        subtitle: ov.subtitle?.trim() ? ov.subtitle : base.subtitle,
        description: ov.description?.trim() ? ov.description : base.description,
        highlights: Array.isArray(ov.highlights) ? ov.highlights : base.highlights,
        styles: ov.styles || {},
        hasOverride: true,
      };
    });
  }, [overrideMap]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openEditor = (targetId: string) => {
    if (!isAdmin) return;
    setIsDirty(false);
    setSelStyleByField({ title: null, subtitle: null, description: null, highlights: null });
    setSelMetricsByField({ title: null, subtitle: null, description: null, highlights: null });
    if (targetId === 'intro') {
      setEditingId('intro');
      setDraftTitle(resolvedIntro.title);
      setDraftSubtitle(resolvedIntro.subtitle);
      setDraftDescription('');
      setDraftHighlights([]);
      setDraftStyles({ ...resolvedIntro.styles });
      setActiveField('title');
      return;
    }
    const item = resolvedItems.find((it) => it.id === targetId);
    if (!item) return;
    setEditingId(item.id);
    setDraftTitle(item.title);
    setDraftSubtitle(item.subtitle);
    setDraftDescription(item.description);
    setDraftHighlights([...item.highlights]);
    setDraftStyles({
      title: item.styles.title ? { ...item.styles.title } : undefined,
      subtitle: item.styles.subtitle ? { ...item.styles.subtitle } : undefined,
      description: item.styles.description ? { ...item.styles.description } : undefined,
      highlights: item.styles.highlights ? { ...item.styles.highlights } : undefined,
    });
    setActiveField('description');
    setActiveHighlightIdx(0);
  };

  const persistCurrentDraft = useCallback(
    async (closeAfter: boolean) => {
      if (!isAdmin || !editingId || !onSaveOverrides) return;
      setIsSaving(true);
      try {
        const cleanedStyles = cleanStylesObject(draftStyles);
        const nextEntry: HomeTabOverride = {
          id: editingId,
          title: draftTitle.trim() ? draftTitle : editingId === 'intro' ? DEFAULT_INTRO.title : '',
          subtitle: draftSubtitle,
          description: draftDescription,
          highlights: draftHighlights.filter((h) => h.trim().length > 0),
          ...(cleanedStyles ? { styles: cleanedStyles } : {}),
          updatedAt: new Date().toLocaleDateString('bn-BD'),
        };
        const remaining = savedOverrides.filter((ov) => ov.id !== editingId);
        await onSaveOverrides([nextEntry, ...remaining]);
        setIsDirty(false);
        if (closeAfter) {
          setEditingId(null);
          showToast?.('হোম পেজের বিবরণ ও ফরম্যাট সংরক্ষণ করা হয়েছে!');
        }
      } catch (err) {
        showToast?.(err instanceof Error ? err.message : 'সংরক্ষণ করতে সমস্যা হয়েছে।');
      } finally {
        setIsSaving(false);
      }
    },
    [
      isAdmin,
      editingId,
      onSaveOverrides,
      draftStyles,
      draftTitle,
      draftSubtitle,
      draftDescription,
      draftHighlights,
      savedOverrides,
      showToast,
    ]
  );

  // Automatic debounced server sync while editing when autoSyncEnabled is ON
  useEffect(() => {
    if (!isAdmin || !editingId || !autoSyncEnabled || !isDirty) return;
    const timer = window.setTimeout(() => {
      void persistCurrentDraft(false);
    }, 900);
    return () => {
      window.clearTimeout(timer);
    };
  }, [
    isAdmin,
    editingId,
    autoSyncEnabled,
    isDirty,
    draftTitle,
    draftSubtitle,
    draftDescription,
    draftHighlights,
    draftStyles,
    persistCurrentDraft,
  ]);

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistCurrentDraft(true);
  };

  const handleCloseModal = async () => {
    if (isSaving) return;
    if (isDirty && autoSyncEnabled) {
      await persistCurrentDraft(true);
      return;
    }
    setIsDirty(false);
    setEditingId(null);
  };

  const handleExportBackup = () => {
    try {
      const payload = {
        type: 'midnight_magician_home_tabs_v1',
        exportedAt: new Date().toISOString(),
        homeTabs: savedOverrides,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `home-text-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast?.('হোম পেজের টেক্সট ব্যাকআপ (JSON) ডাউনলোড হয়েছে!');
    } catch {
      showToast?.('ব্যাকআপ ডাউনলোড করা যায়নি।');
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isAdmin || !onSaveOverrides) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as unknown;
      const candidateList = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { homeTabs?: unknown }).homeTabs)
          ? (parsed as { homeTabs: unknown[] }).homeTabs
          : null;
      if (!candidateList) {
        showToast?.('সঠিক হোম টেক্সট ব্যাকআপ ফাইল নয়।');
        return;
      }
      const cleaned: HomeTabOverride[] = candidateList
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => {
          const id = typeof item.id === 'string' ? item.id.slice(0, 64) : '';
          const title = typeof item.title === 'string' ? item.title.slice(0, 500) : '';
          const subtitle = typeof item.subtitle === 'string' ? item.subtitle.slice(0, 500) : '';
          const description = typeof item.description === 'string' ? item.description.slice(0, 6000) : '';
          const highlights = Array.isArray(item.highlights)
            ? item.highlights.filter((h): h is string => typeof h === 'string').slice(0, 20)
            : [];
          const styles =
            item.styles && typeof item.styles === 'object'
              ? cleanStylesObject(item.styles as HomeTabStyles)
              : undefined;
          return {
            id,
            title,
            subtitle,
            description,
            highlights,
            ...(styles ? { styles } : {}),
            updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toLocaleDateString('bn-BD'),
          };
        })
        .filter((item) => item.id.length > 0);

      await onSaveOverrides(cleaned);
      showToast?.(`${cleaned.length}টি হোম ট্যাবের টেক্সট সফলভাবে রিস্টোর ও সিঙ্ক হয়েছে!`);
    } catch (err) {
      showToast?.(err instanceof Error ? err.message : 'ব্যাকআপ ইমপোর্ট করতে সমস্যা হয়েছে।');
    }
  };

  const handleResetToDefault = async () => {
    if (!isAdmin || !editingId || !onSaveOverrides) return;
    setIsSaving(true);
    setIsDirty(false);
    try {
      const nextList = savedOverrides.filter((ov) => ov.id !== editingId);
      await onSaveOverrides(nextList);
      setEditingId(null);
      showToast?.('ডিফল্ট বিবরণ ফিরিয়ে আনা হয়েছে।');
    } catch (err) {
      showToast?.(err instanceof Error ? err.message : 'রিসেট করতে সমস্যা হয়েছে।');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFrozenToolbarSelectionAction = (action: ToolbarStyleAction): boolean => {
    setIsDirty(true);
    if (activeField === 'title') {
      return titleFieldRef.current?.applyToolbarAction(action) ?? false;
    }
    if (activeField === 'subtitle') {
      return subtitleFieldRef.current?.applyToolbarAction(action) ?? false;
    }
    if (activeField === 'description') {
      return descriptionFieldRef.current?.applyToolbarAction(action) ?? false;
    }
    return highlightSurfaceRefs.current[activeHighlightIdx]?.applyToolbarAction(action) ?? false;
  };

  const activeFieldDefaultPx =
    activeField === 'title' ? 16 : activeField === 'description' ? 13 : 12;

  return (
    <div
      className="space-y-4 text-zinc-100"
      style={{ fontFamily: "'Aikya', 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif" }}
    >
      {/* Compact Intro Strip */}
      <div className="bg-[#121222] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
            <RichFormattedText text={resolvedIntro.title} baseStyle={resolvedIntro.styles.title} />
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed whitespace-pre-wrap">
            <RichFormattedText
              text={resolvedIntro.subtitle}
              baseStyle={resolvedIntro.styles.subtitle}
            />
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {counts && (
            <div className="flex items-center gap-3 text-xs text-zinc-300 tabular-nums">
              <span>ভিডিও: {counts.videos}</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>বই: {counts.books}</span>
              {typeof counts.gimmicks === 'number' && (
                <>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <span>গিমিক: {counts.gimmicks}</span>
                </>
              )}
            </div>
          )}

          {isAdmin && (
            <div className="flex items-center gap-2 flex-wrap">
              <SyncStatusBadge syncInfo={syncInfo} compact />
              {!syncInfo?.cloudConnected && onConnectCloudSync && (
                <button
                  type="button"
                  onClick={() => void onConnectCloudSync()}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-400 text-emerald-200 hover:text-[#051f17] border border-emerald-400/40 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  title="স্থায়ী ক্লাউড ডাটাবেসে সংরক্ষণের জন্য গুগল দিয়ে সংযোগ করুন"
                >
                  <i className="fa-brands fa-google text-[10px]"></i>
                  <span>ক্লাউড সিঙ্ক চালু</span>
                </button>
              )}
              {(syncInfo?.status === 'local_only' || syncInfo?.status === 'error') &&
                onForceSyncServer && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await onForceSyncServer();
                        showToast?.('হোম ও সাইট টেক্সট সার্ভারে/ক্লাউডে সিঙ্ক সম্পন্ন হয়েছে!');
                      } catch (err) {
                        showToast?.(
                          err instanceof Error ? err.message : 'সিঙ্ক ব্যর্থ হয়েছে।'
                        );
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-400 text-cyan-200 hover:text-[#07151f] border border-cyan-400/40 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                    title="এখনই ক্লাউড ডাটাবেস ও সার্ভারে সিঙ্ক করুন"
                  >
                    <i className="fa-solid fa-cloud-arrow-up text-[10px]"></i>
                    <span>এখনই সিঙ্ক</span>
                  </button>
                )}
              <button
                type="button"
                onClick={handleExportBackup}
                className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 text-zinc-200 border border-white/15 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                title="হোম টেক্সট ব্যাকআপ ডাউনলোড (JSON)"
              >
                <i className="fa-solid fa-download text-[10px]"></i>
                <span>ব্যাকআপ</span>
              </button>
              <button
                type="button"
                onClick={() => backupFileInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 text-zinc-200 border border-white/15 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                title="আগের ব্যাকআপ ফাইল (JSON) থেকে রিস্টোর করুন"
              >
                <i className="fa-solid fa-upload text-[10px]"></i>
                <span>রিস্টোর</span>
              </button>
              <input
                ref={backupFileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleImportBackup}
              />
              <button
                type="button"
                onClick={() => openEditor('intro')}
                className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-400 text-amber-300 hover:text-[#171202] border border-amber-400/35 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                title="হোম পরিচিতি টেক্সট এডিট করুন"
              >
                <i className="fa-solid fa-pen text-[10px]"></i>
                <span>পরিচিতি এডিট</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tab Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {resolvedItems.map((item) => {
          const isExpanded = Boolean(expandedIds[item.id]);
          const plainTitle = stripRichTextTokens(item.title);
          return (
            <article
              key={item.id}
              className="bg-[#121222] border border-white/10 hover:border-white/20 rounded-2xl p-4 flex flex-col gap-3 transition-colors"
            >
              {/* Top Row: Tab Icon + Tab Name beside it + Admin Edit & Open buttons */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="flex items-center gap-3 min-w-0 text-left group cursor-pointer flex-1"
                >
                  <img
                    src={toAppAssetUrl(item.icon)}
                    alt={plainTitle}
                    className="w-12 h-12 sm:w-14 sm:h-14 object-contain shrink-0 transition-transform duration-200 group-hover:scale-105"
                  />
                  <div className="min-w-0 flex-1">
                    <h3
                      className="text-sm sm:text-base font-extrabold leading-snug group-hover:underline"
                      style={{ color: item.accentHex }}
                    >
                      <RichFormattedText text={item.title} baseStyle={item.styles.title} />
                    </h3>
                    <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                      <RichFormattedText text={item.subtitle} baseStyle={item.styles.subtitle} />
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openEditor(item.id)}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-400 text-amber-300 hover:text-[#171202] border border-amber-400/35 text-xs font-bold whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1"
                      title="এই ট্যাবের বিবরণ ও স্টাইল এডিট করুন"
                    >
                      <i className="fa-solid fa-pen text-[10px]"></i>
                      <span>এডিট</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-bold text-zinc-100 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    খুলুন <i className="fa-solid fa-arrow-right text-[10px] ml-1"></i>
                  </button>
                </div>
              </div>

              {/* Divider */}
              <div className="border-t border-white/10" />

              {/* Description below icon & title: preserves exact Enter newlines & alignment */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => toggleExpand(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleExpand(item.id);
                  }
                }}
                aria-expanded={isExpanded}
                className="text-left cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 rounded-lg"
              >
                <div
                  className={`text-xs sm:text-[13px] text-zinc-300 leading-relaxed whitespace-pre-wrap break-words ${
                    isExpanded ? '' : 'line-clamp-4'
                  }`}
                >
                  <RichFormattedText
                    text={item.description}
                    baseStyle={item.styles.description}
                  />
                </div>

                {isExpanded && item.highlights.length > 0 && (
                  <ul className="mt-2.5 pt-2.5 border-t border-white/10 space-y-1.5 text-xs text-zinc-300">
                    {item.highlights.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span
                          className="font-bold mt-0.5 shrink-0"
                          style={{ color: item.accentHex }}
                        >
                          •
                        </span>
                        <span className="flex-1 min-w-0 whitespace-pre-wrap break-words">
                          <RichFormattedText
                            text={point}
                            baseStyle={item.styles.highlights}
                          />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-2 flex items-center justify-between text-[11px] font-bold">
                  <span style={{ color: item.accentHex }}>
                    {isExpanded ? 'সংক্ষিপ্ত করুন' : 'পুরো বিবরণ পড়তে ক্লিক করুন...'}
                  </span>
                  <i
                    className={`fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'} text-[10px]`}
                    style={{ color: item.accentHex }}
                  ></i>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Home Tab Description & Formatting Editor Modal with Frozen Top Toolbar */}
      {isAdmin && editingId !== null && (
        <div data-site-editor-ui="true" className="modal-overlay" style={{ zIndex: 10008 }}>
          <form
            onSubmit={handleSaveModal}
            className="modal-card flex flex-col !overflow-hidden"
            style={{ maxWidth: '640px', maxHeight: '92vh' }}
          >
            {/* Frozen Header */}
            <div className="modal-header shrink-0 !mb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h3>
                  <i className="fa-solid fa-pen-to-square text-amber-400"></i>{' '}
                  {editingId === 'intro'
                    ? 'হোম পেজ পরিচিতি এডিট'
                    : 'হোম পেজ ট্যাব বিবরণ এডিট'}
                </h3>
              </div>
              <button
                type="button"
                className="modal-close"
                disabled={isSaving}
                onClick={() => void handleCloseModal()}
              >
                &times;
              </button>
            </div>

            {/* Frozen Formatting Toolbar & Sync Status Bar (Always visible while scrolling!) */}
            <div className="shrink-0 pb-2.5 mb-2.5 border-b border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-zinc-400">সক্রিয় অংশ:</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#00d2ff]/15 border border-[#00d2ff]/35 text-[#00d2ff] font-bold">
                    {FIELD_LABELS[activeField]}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setAutoSyncEnabled((prev) => !prev)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer transition-colors flex items-center gap-1 ${
                      autoSyncEnabled
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : 'bg-zinc-800 border-white/15 text-zinc-400'
                    }`}
                    title="টাইপ করার সাথে সাথে স্বয়ংক্রিয়ভাবে সার্ভারে সেভ ও সিঙ্ক"
                  >
                    <i
                      className={`fa-solid ${
                        autoSyncEnabled ? 'fa-toggle-on text-emerald-400' : 'fa-toggle-off'
                      }`}
                    ></i>
                    <span>অটো-সিঙ্ক: {autoSyncEnabled ? 'চালু' : 'বন্ধ'}</span>
                  </button>

                  {isDirty && autoSyncEnabled ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-amber-500/15 border border-amber-400/35 text-amber-200">
                      <i className="fa-solid fa-hourglass-half text-[9px]"></i>
                      অপেক্ষমাণ...
                    </span>
                  ) : (
                    <SyncStatusBadge syncInfo={syncInfo} compact />
                  )}
                  {!syncInfo?.cloudConnected && onConnectCloudSync && (
                    <button
                      type="button"
                      onClick={() => void onConnectCloudSync()}
                      className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-500/15 hover:bg-emerald-400 text-emerald-200 hover:text-[#051f17] border border-emerald-400/40 cursor-pointer transition-colors flex items-center gap-1"
                    >
                      <i className="fa-brands fa-google text-[9px]"></i>
                      <span>ক্লাউড সংযোগ</span>
                    </button>
                  )}
                </div>
              </div>

              <TextStyleToolbar
                styleConfig={draftStyles[activeField] || {}}
                onChangeStyle={(next) => {
                  setIsDirty(true);
                  setDraftStyles((prev) => ({ ...prev, [activeField]: next }));
                }}
                activeSelectionStyle={selStyleByField[activeField]}
                selectionMetrics={selMetricsByField[activeField]}
                onSelectionAction={handleFrozenToolbarSelectionAction}
                defaultFontSizePx={activeFieldDefaultPx}
                defaultBold={activeField === 'title'}
                compact
              />
            </div>

            {/* Scrollable Editor Fields */}
            <div className="modal-body flex-1 overflow-y-auto min-h-0 pr-1 space-y-4 !mb-3">
              <RichTextEditorField
                ref={titleFieldRef}
                label={editingId === 'intro' ? 'হোম শিরোনাম:' : 'ট্যাবের শিরোনাম:'}
                value={draftTitle}
                onChangeValue={(val) => {
                  setIsDirty(true);
                  setDraftTitle(val);
                }}
                styleConfig={draftStyles.title || {}}
                onChangeStyle={(next) => {
                  setIsDirty(true);
                  setDraftStyles((prev) => ({ ...prev, title: next }));
                }}
                onSelectionStyleChangeExternal={(sel) =>
                  setSelStyleByField((prev) => ({ ...prev, title: sel }))
                }
                onSelectionMetricsChangeExternal={(metrics) =>
                  setSelMetricsByField((prev) => ({ ...prev, title: metrics }))
                }
                onFocusField={() => setActiveField('title')}
                isActiveField={activeField === 'title'}
                hideToolbar
                defaultFontSizePx={16}
                defaultBold
              />

              <RichTextEditorField
                ref={subtitleFieldRef}
                label={editingId === 'intro' ? 'হোম উপ-বিবরণ:' : 'উপ-শিরোনাম:'}
                value={draftSubtitle}
                onChangeValue={(val) => {
                  setIsDirty(true);
                  setDraftSubtitle(val);
                }}
                styleConfig={draftStyles.subtitle || {}}
                onChangeStyle={(next) => {
                  setIsDirty(true);
                  setDraftStyles((prev) => ({ ...prev, subtitle: next }));
                }}
                onSelectionStyleChangeExternal={(sel) =>
                  setSelStyleByField((prev) => ({ ...prev, subtitle: sel }))
                }
                onSelectionMetricsChangeExternal={(metrics) =>
                  setSelMetricsByField((prev) => ({ ...prev, subtitle: metrics }))
                }
                onFocusField={() => setActiveField('subtitle')}
                isActiveField={activeField === 'subtitle'}
                hideToolbar
                multiline={editingId === 'intro'}
                rows={2}
                defaultFontSizePx={12}
              />

              {editingId !== 'intro' && (
                <>
                  <RichTextEditorField
                    ref={descriptionFieldRef}
                    label="মূল বিবরণ (Enter দিয়ে লাইন ও প্যারা সাজাতে পারবেন):"
                    value={draftDescription}
                    onChangeValue={(val) => {
                      setIsDirty(true);
                      setDraftDescription(val);
                    }}
                    styleConfig={draftStyles.description || {}}
                    onChangeStyle={(next) => {
                      setIsDirty(true);
                      setDraftStyles((prev) => ({ ...prev, description: next }));
                    }}
                    onSelectionStyleChangeExternal={(sel) =>
                      setSelStyleByField((prev) => ({ ...prev, description: sel }))
                    }
                    onSelectionMetricsChangeExternal={(metrics) =>
                      setSelMetricsByField((prev) => ({ ...prev, description: metrics }))
                    }
                    onFocusField={() => setActiveField('description')}
                    isActiveField={activeField === 'description'}
                    hideToolbar
                    multiline
                    rows={5}
                    defaultFontSizePx={13}
                  />

                  {/* Highlights / Bullet Points */}
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                        <span>ফিচার বুলেট পয়েন্টসমূহ ({draftHighlights.length}টি):</span>
                        {activeField === 'highlights' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#00d2ff]/20 text-[#00d2ff] font-semibold">
                            সক্রিয়
                          </span>
                        )}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setIsDirty(true);
                          setDraftHighlights((prev) => [...prev, '']);
                          setActiveField('highlights');
                          setActiveHighlightIdx(draftHighlights.length);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#00d2ff]/15 hover:bg-[#00d2ff] text-[#00d2ff] hover:text-[#0d0d17] text-[11px] font-bold cursor-pointer transition-colors"
                      >
                        <i className="fa-solid fa-plus mr-1"></i>পয়েন্ট যোগ
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {draftHighlights.map((point, idx) => (
                        <div key={idx} className="flex items-start gap-1.5">
                          <span className="text-xs text-cyan-400 font-bold w-4 text-center shrink-0 mt-2.5">
                            •
                          </span>
                          <div className="flex-1 min-w-0">
                            <WordEditableSurface
                              ref={(handle) => {
                                highlightSurfaceRefs.current[idx] = handle;
                              }}
                              value={point}
                              onChangeValue={(val) => {
                                setIsDirty(true);
                                setDraftHighlights((prev) =>
                                  prev.map((h, i) => (i === idx ? val : h))
                                );
                              }}
                              styleConfig={draftStyles.highlights || {}}
                              onChangeStyle={(next) => {
                                setIsDirty(true);
                                setDraftStyles((prev) => ({ ...prev, highlights: next }));
                              }}
                              onSelectionStyleChange={(selStyle) => {
                                setSelStyleByField((prev) => ({ ...prev, highlights: selStyle }));
                              }}
                              onSelectionMetricsChange={(metrics) => {
                                setSelMetricsByField((prev) => ({ ...prev, highlights: metrics }));
                              }}
                              onFocusSurface={() => {
                                setActiveField('highlights');
                                setActiveHighlightIdx(idx);
                              }}
                              placeholder={`পয়েন্ট ${idx + 1}...`}
                              defaultFontSizePx={12}
                              className={
                                activeField === 'highlights' && activeHighlightIdx === idx
                                  ? 'border-[#00d2ff]/60'
                                  : ''
                              }
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setIsDirty(true);
                              setDraftHighlights((prev) => prev.filter((_, i) => i !== idx));
                            }}
                            className="p-2 mt-1 rounded-lg bg-red-500/15 hover:bg-red-500 text-red-300 hover:text-white cursor-pointer transition-colors shrink-0"
                            title="মুছে ফেলুন"
                          >
                            <i className="fa-solid fa-trash text-[11px]"></i>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Frozen Footer */}
            <div className="modal-footer shrink-0 justify-between">
              <button
                type="button"
                className="btn-cancel"
                disabled={isSaving}
                onClick={handleResetToDefault}
              >
                ডিফল্ট ফিরিয়ে আনুন
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn-cancel"
                  disabled={isSaving}
                  onClick={() => void handleCloseModal()}
                >
                  {isDirty && autoSyncEnabled ? 'সেভ ও বন্ধ করুন' : 'বন্ধ করুন'}
                </button>
                <button type="submit" className="btn-submit" disabled={isSaving}>
                  {isSaving ? 'সিঙ্ক হচ্ছে...' : 'সংরক্ষণ করুন'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
