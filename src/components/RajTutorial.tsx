import React, { useState, useEffect, useMemo, useRef } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  collection,
  onSnapshot,
  setDoc,
  deleteDoc,
  doc,
  query,
  limit,
  getDocs,
  getDocFromServer,
} from 'firebase/firestore';
import {
  adminAuth,
  adminAuthConfigured,
  db,
  legacyDb,
  testConnection,
  handleFirestoreError,
  OperationType,
  initWorkspaceAuth,
  connectGoogleWorkspace,
  getWorkspaceAccessToken,
  clearWorkspaceAccessToken,
  signInCloudAdminWithGoogle,
  resolveCloudAdminRedirectResult,
} from '../firebase';
import {
  uploadImageToDriveFolder,
  fetchGoogleContacts,
  parseVcfContacts,
  GoogleContactEntry,
} from '../utils/googleWorkspace';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  formatImageUrl,
  getEmbedPdfUrl,
  getDocsViewerEmbedUrl,
  getDownloadPdfUrl,
  getDriveDirectViewUrl,
  extractDriveId,
  extractFacebookHandle,
  detectVideoPlatform,
  getVideoEmbedData,
  extractUrlFromInput,
  extractYoutubeId as extractYoutubeIdFromUrl,
  getYoutubeThumbnailUrl,
} from '../utils/urlHelper';
import { SafeImage } from './SafeImage';
import './RSPlayer.css';

import { KhosraNotepad } from './KhosraNotepad';
import { MoneyReceiptView as KhosraMoneyReceiptView } from './MoneyReceiptView';
import { MagicBillBuilder } from './MagicBillBuilder';
import { GimmickPage, GimmickProduct } from './GimmickPage';
import { HomeShowcaseView, HomeTabOverride } from './HomeShowcaseView';
import { PortfolioView } from './PortfolioView';
import { BusinessProposalView } from './BusinessProposalView';
import { BudgetProposalView } from './BudgetProposalView';
import { SiteTextManager, SiteTextRule } from './SiteTextManager';
import { CatalogSyncInfo } from './RichTextEditorField';
import { sanitizeTextStyleConfig } from '../utils/richTextFormatting';
import {
  DeviceVideoMeta,
  DeviceVideoRecord,
  captureVideoThumbnail,
  deleteDeviceVideo,
  extractFolderNameFromFile,
  formatFileSize,
  getDeviceVideoBlob,
  isSupportedVideoFile,
  listDeviceVideoMetas,
  saveDeviceVideo,
  saveDeviceVideosBatch,
  stripFileExtension,
  updateDeviceVideoMeta,
} from '../utils/deviceVideoStore';
import {
  DevicePdfMeta,
  DevicePdfRecord,
  deleteDevicePdf,
  getDevicePdfBlob,
  isSupportedPdfFile,
  listDevicePdfMetas,
  parsePdfTitleAndAuthor,
  saveDevicePdf,
  saveDevicePdfsBatch,
  updateDevicePdfCover,
  updateDevicePdfMeta,
} from '../utils/devicePdfStore';
import { renderPdfCoverDataUrl } from '../utils/pdfRenderer';
import { DevicePdfCanvasViewer } from './DevicePdfCanvasViewer';
import { DeviceBatchImportModal } from './DeviceBatchImportModal';
import { DeviceImportKind, StagedDeviceItem } from '../utils/deviceArchiveHelper';
import {
  ExcelVideoImportModal,
  type ExcelVideoImportItem,
} from './ExcelVideoImportModal';

export interface TutorialVideo {
  id: string; // doc ID or youtubeId
  name: string;
  youtubeId: string;
  videoUrl?: string;
  platform?: string;
  folder: string;
  description?: string;
  createdAt?: string;
  isDeviceVideo?: boolean;
  deviceMimeType?: string;
  deviceSize?: number;
  thumbnailDataUrl?: string;
  hiddenForUsers?: boolean;
}

export interface FolderItem {
  id: string;
  name: string;
  description?: string;
  createdAt?: string;
  hiddenForUsers?: boolean;
}

export interface TutorialBook {
  id: string;
  name: string;
  author?: string;
  url: string;
  coverImage?: string;
  folder: string;
  description?: string;
  createdAt?: string;
  isDevicePdf?: boolean;
  deviceMimeType?: string;
  deviceSize?: number;
}

export interface CoAdminItem {
  id: string;
  email: string;
  note?: string;
  createdAt?: string;
}

export interface MagicianContact {
  id: string;
  name: string;
  photo: string;
  phone: string;
  email: string;
  facebook: string;
  youtube: string;
  website: string;
  otherInfo: string;
  createdAt?: string;
}

const initialDefaultContacts: MagicianContact[] = [
  {
    id: 'shahani_rajib',
    name: 'শাহানী রাজীব',
    photo: '/assets/aistudio/Raj.T_eaa2791c.png',
    phone: '+8801700000000',
    email: 'rajibshahani9@gmail.com',
    facebook: 'https://www.facebook.com/shahani.rajib/',
    youtube: 'https://www.youtube.com/channel/UCgCBzrKC1BvLB5NxVSXw_kA',
    website: 'https://shahani-rajib.vercel.app/',
    otherInfo: 'প্রখ্যাত ম্যাজিসিয়ান, মেন্টালিস্ট ও লেখক।',
    createdAt: '২০২৬-১১-০৫',
  },
  {
    id: 'jewel_aich',
    name: 'জুয়েল আইচ',
    photo: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
    phone: '+8801800000000',
    email: 'jewelaich@gmail.com',
    facebook: 'https://www.facebook.com/jewelaich.official',
    youtube: 'https://www.youtube.com/results?search_query=jewel+aich',
    website: 'https://en.wikipedia.org/wiki/Jewel_Aich',
    otherInfo: 'বাংলাদেশের কিংবদন্তি ম্যাজিসিয়ান ও সাংস্কৃতিক ব্যক্তিত্ব।',
    createdAt: '২০২৬-১১-০৫',
  },
];

const OWNER_EMAIL = 'shahanirajib9@gmail.com';
const FIREBASE_OWNER_EMAIL = 'rajib.matador@gmail.com';

const initialDefaultVideos: TutorialVideo[] = [
  { id: 'TDK_gm1Flyk', name: 'ব্যাগ', youtubeId: 'TDK_gm1Flyk', folder: 'শাহানী রাজীব' },
  { id: 'g0Bl1WA3BXw', name: 'বুক', youtubeId: 'g0Bl1WA3BXw', folder: 'শাহানী রাজীব' },
];

const initialDefaultFolders: FolderItem[] = [
  { id: 'শাহানী_রাজীব', name: 'শাহানী রাজীব', description: 'শাহানী রাজীব এর বিশেষ উপস্থাপনা ও টিউটোরিয়াল' },
];

const REMOVED_BOOK_IDS = new Set([
  'midnight_magician_rajib',
  'telepathic_sketchbook_rajib',
  'pi_test_rajib',
  '52_amazing_card_tricks',
]);

const REMOVED_BOOK_URLS = new Set([
  '/assets/aistudio/Midnight_Magician_By_Shahani_Rajib_78028e2e.pdf',
  '/assets/aistudio/Telepathic_SketchBook_merged_90dc97ab.pdf',
  '/assets/aistudio/Pi_Test_without_Cover_03d24ca1.pdf',
  '/assets/aistudio/52_amazing_card_tricks_ef84c1e9.pdf',
]);

function isRemovedBook(book: { id?: string; name?: string; author?: string; url?: string }): boolean {
  if (book.id && REMOVED_BOOK_IDS.has(book.id)) return true;
  if (book.url && REMOVED_BOOK_URLS.has(book.url)) return true;
  const name = (book.name || '').trim().toLowerCase();
  const author = (book.author || '').trim().toLowerCase();
  if (name === '52 amazing card tricks' && (!author || author.includes('w.f. steele'))) return true;
  if (name === 'midnight magician' && (!author || author.includes('শাহানী রাজীব'))) return true;
  if (name === 'পাই টেস্ট' && (!author || author.includes('শাহানী রাজীব'))) return true;
  if (name === 'telepathic sketchbook' && (!author || author.includes('শাহানী রাজীব'))) return true;
  return false;
}

const initialDefaultBooks: TutorialBook[] = [];

const initialDefaultBookFolders: FolderItem[] = [
  {
    id: 'শাহানী_রাজীব_বই',
    name: 'শাহানী রাজীব',
    description: 'শাহানী রাজীব রচিত প্রকাশিত ই-বুক ও গবেষণাপত্র সমগ্র',
  },
  {
    id: 'ম্যাজিক_বই',
    name: 'ম্যাজিক বই',
    description: 'বিশ্বখ্যাত ম্যাজিক, কার্ড ট্রিকস ও মেন্টালিজম বই সমগ্র',
  },
];

const SOCIAL_ITEMS: Array<{
  name: string;
  icon: string;
  url: string;
}> = [
  {
    name: 'Facebook',
    icon: 'fa-brands fa-facebook-f',
    url: 'https://www.facebook.com/shahani.rajib/',
  },
  {
    name: 'YouTube',
    icon: 'fa-brands fa-youtube',
    url: 'https://www.youtube.com/channel/UCgCBzrKC1BvLB5NxVSXw_kA',
  },
  {
    name: 'LinkedIn',
    icon: 'fa-brands fa-linkedin-in',
    url: 'http://www.linkedin.com/in/rajib-shahani-131088',
  },
  {
    name: 'WhatsApp',
    icon: 'fa-brands fa-whatsapp',
    url: 'https://chatwith.io/s/raj-5',
  },
  {
    name: 'Instagram',
    icon: 'fa-brands fa-instagram',
    url: 'https://www.instagram.com/shahani_rajib/',
  },
  {
    name: 'Twitter (X)',
    icon: 'fa-brands fa-x-twitter',
    url: 'https://twitter.com/RajibShahani9',
  },
  {
    name: 'Website',
    icon: 'fa-solid fa-globe',
    url: 'https://shahani-rajib.vercel.app/',
  },
  {
    name: 'Email',
    icon: 'fa-solid fa-envelope',
    url: 'mailto:rajibshahani9@gmail.com',
  },
];

type AuthRole = 'none' | 'main_admin' | 'co_admin';
type ActiveTab =
  | 'home'
  | 'videos'
  | 'books'
  | 'bill'
  | 'receipt'
  | 'drafts'
  | 'contacts'
  | 'gimmick'
  | 'portfolio'
  | 'business'
  | 'budget';
type StandaloneApp =
  | null
  | 'videos'
  | 'books'
  | 'khosra'
  | 'contacts'
  | 'gimmick'
  | 'bill'
  | 'receipt'
  | 'portfolio'
  | 'business'
  | 'budget';

const STANDALONE_APP_META: Record<
  Exclude<StandaloneApp, null>,
  { title: string; logo: string; tab: ActiveTab }
> = {
  videos: {
    title: 'Midnight Magician — ভিডিও',
    logo: '/assets/aistudio/33333333333333333333333333_1eec2629.png',
    tab: 'videos',
  },
  books: {
    title: 'Midnight Magician — বই সমগ্র',
    logo: '/assets/aistudio/Booooooooooooo_cd018c22.png',
    tab: 'books',
  },
  khosra: {
    title: 'Midnight Magician — খসড়া নোট',
    logo: './assets/aistudio/Khosra_68959f4b.png',
    tab: 'drafts',
  },
  contacts: {
    title: 'Midnight Magician — যোগাযোগ',
    logo: './assets/aistudio/Contact_Logo_8b0339b1.png',
    tab: 'contacts',
  },
  gimmick: {
    title: 'Midnight Magician — Gimmick',
    logo: '/assets/aistudio/111111111111111111_65ba576e.png',
    tab: 'gimmick',
  },
  bill: {
    title: 'বিল (Invoice) জেনারেটর',
    logo: './assets/aistudio/Bill_Logo_831f8727.png',
    tab: 'bill',
  },
  receipt: {
    title: 'মানি রিসিট (Money Receipt)',
    logo: '/assets/aistudio/22222222222222222_5f0d6cdf.png',
    tab: 'receipt',
  },
  portfolio: {
    title: 'Midnight Magician — পোর্টফোলিও',
    logo: './assets/aistudio/Portf_c24ea21d.png',
    tab: 'portfolio',
  },
  business: {
    title: 'Midnight Magician — বিজনেস প্রোপোজাল',
    logo: './assets/aistudio/Business_Proposal_dcf72ec7.png',
    tab: 'business',
  },
  budget: {
    title: 'Midnight Magician — বাজেট প্রোপোজাল',
    logo: './assets/aistudio/Budget_Proposal_81e62bc8.png',
    tab: 'budget',
  },
};

const getInitialStandaloneApp = (): StandaloneApp => {
  try {
    const params = new URLSearchParams(window.location.search);
    const appParam = (params.get('app') || '').toLowerCase();
    const tabParam = (params.get('tab') || '').toLowerCase();
    const isStandalone = params.get('standalone') === '1' || Boolean(appParam);
    if (!isStandalone) return null;
    const target = appParam || tabParam;
    if (target === 'videos' || target === 'video') return 'videos';
    if (target === 'books' || target === 'book') return 'books';
    if (target === 'khosra' || target === 'drafts' || target === 'notes') return 'khosra';
    if (target === 'contacts' || target === 'contact') return 'contacts';
    if (target === 'gimmick') return 'gimmick';
    if (target === 'bill') return 'bill';
    if (target === 'receipt' || target === 'money-receipt') return 'receipt';
    if (target === 'portfolio') return 'portfolio';
    if (target === 'business' || target === 'business-proposal') return 'business';
    if (target === 'budget' || target === 'budget-proposal') return 'budget';
  } catch {
    // ignore
  }
  return null;
};

const YoutubePlaylistThumb: React.FC<{
  videoInput: string;
  alt: string;
  isActive: boolean;
}> = ({ videoInput, alt, isActive }) => {
  const [stage, setStage] = useState<'mq' | 'hq' | 'error'>('mq');
  const mqUrl = getYoutubeThumbnailUrl(videoInput, 'mqdefault');
  const hqUrl = getYoutubeThumbnailUrl(videoInput, 'hqdefault');

  useEffect(() => {
    setStage('mq');
  }, [mqUrl]);

  if (!mqUrl || stage === 'error') {
    return (
      <i
        className="fa-brands fa-youtube"
        style={{
          fontSize: '22px',
          color: isActive ? '#12121e' : '#ff4b4b',
        }}
      ></i>
    );
  }

  return (
    <div
      className={`w-28 h-[63px] sm:w-40 sm:h-[90px] rounded-xl overflow-hidden flex-shrink-0 border bg-[#10101c] relative select-none ${
        isActive ? 'border-white/80 shadow-sm' : 'border-white/15'
      }`}
    >
      <img
        src={stage === 'mq' ? mqUrl : hqUrl}
        alt={alt}
        className="w-full h-full object-cover block"
        loading="lazy"
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setStage((prev) => (prev === 'mq' ? 'hq' : 'error'))}
      />
    </div>
  );
};

const FacebookPlaylistThumb: React.FC<{
  videoInput: string;
  alt: string;
  isActive: boolean;
}> = ({ videoInput, alt, isActive }) => {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const cleanUrl = (videoInput || '').trim();
  const isValidFbUrl = /^https?:\/\//i.test(cleanUrl) && /facebook\.com|fb\.watch|fb\.com/i.test(cleanUrl);
  const thumbSrc = isValidFbUrl
    ? `/api/facebook-thumbnail?url=${encodeURIComponent(cleanUrl)}`
    : '';

  useEffect(() => {
    setHasError(false);
    setIsLoaded(false);
  }, [thumbSrc]);

  if (!thumbSrc || hasError) {
    return (
      <i
        className="fa-brands fa-facebook"
        style={{
          fontSize: '22px',
          color: isActive ? '#12121e' : '#1877f2',
        }}
      ></i>
    );
  }

  return (
    <div
      className={`w-28 h-[63px] sm:w-40 sm:h-[90px] rounded-xl overflow-hidden flex-shrink-0 border bg-[#10101c] relative select-none ${
        isActive ? 'border-white/80 shadow-sm' : 'border-blue-500/35'
      }`}
    >
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#18182b]">
          <i className="fa-brands fa-facebook text-[11px] text-blue-400/70"></i>
        </div>
      )}
      <img
        src={thumbSrc}
        alt={alt}
        className={`w-full h-full object-cover block transition-opacity duration-200 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        }`}
        loading="lazy"
        draggable={false}
        onLoad={() => setIsLoaded(true)}
        onError={() => setHasError(true)}
      />
    </div>
  );
};

export const RajTutorial: React.FC = () => {
  const [standaloneApp] = useState<StandaloneApp>(() => getInitialStandaloneApp());

  // Main Tab State (Home default unless ?tab= or ?app= specified)
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const initialStandalone = getInitialStandaloneApp();
    if (initialStandalone) {
      return STANDALONE_APP_META[initialStandalone].tab;
    }
    try {
      const params = new URLSearchParams(window.location.search);
      const t = (params.get('tab') || '').toLowerCase();
      if (t === 'videos' || t === 'video') return 'videos';
      if (t === 'bill') return 'bill';
      if (t === 'receipt' || t === 'money-receipt') return 'receipt';
      if (t === 'khosra' || t === 'drafts') return 'drafts';
      if (t === 'books') return 'books';
      if (t === 'contacts') return 'contacts';
      if (t === 'gimmick') return 'gimmick';
      if (t === 'portfolio') return 'portfolio';
      if (t === 'business' || t === 'business-proposal') return 'business';
      if (t === 'budget' || t === 'budget-proposal') return 'budget';
    } catch {
      // ignore
    }
    return 'home';
  });
  const [gimmickAddSignal, setGimmickAddSignal] = useState(0);
  const [isUserPreviewMode, setIsUserPreviewMode] = useState(false);
  const playerScopeRef = useRef<HTMLDivElement | null>(null);
  const [siteTextRules, setSiteTextRules] = useState<SiteTextRule[]>(() => {
    try {
      const saved = localStorage.getItem('raj_site_text_rules_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [homeTabOverrides, setHomeTabOverrides] = useState<HomeTabOverride[]>(() => {
    try {
      const saved = localStorage.getItem('raj_home_tabs_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [isSiteTextEditMode, setIsSiteTextEditMode] = useState(false);
  const [isSiteTextModalOpen, setIsSiteTextModalOpen] = useState(false);
  const [serverGimmicks, setServerGimmicks] = useState<GimmickProduct[] | null>(null);
  const [catalogSyncInfo, setCatalogSyncInfo] = useState<CatalogSyncInfo>({ status: 'idle' });

  useEffect(() => {
    if (standaloneApp) {
      document.title = STANDALONE_APP_META[standaloneApp].title;
      return;
    }
    try {
      const nextUrl = new URL(window.location.href);
      if (activeTab === 'home') {
        nextUrl.searchParams.delete('tab');
      } else {
        nextUrl.searchParams.set('tab', activeTab);
      }
      window.history.replaceState(null, '', nextUrl.toString());
    } catch {
      // ignore
    }
  }, [standaloneApp, activeTab]);

  // Authentication Role State (token held strictly in React memory)
  const [authRole, setAuthRole] = useState<AuthRole>('none');
  const [loggedInEmail, setLoggedInEmail] = useState('');
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [isCloudAdminConnected, setIsCloudAdminConnected] = useState<boolean>(() =>
    Boolean(adminAuth.currentUser?.emailVerified)
  );
  const adminTokenRef = useRef<string | null>(null);
  adminTokenRef.current = adminToken;
  const homeTabOverridesRef = useRef<HomeTabOverride[]>(homeTabOverrides);
  homeTabOverridesRef.current = homeTabOverrides;
  const siteTextRulesRef = useRef<SiteTextRule[]>(siteTextRules);
  siteTextRulesRef.current = siteTextRules;
  const firestoreHomeHasDataRef = useRef(false);
  const firestoreTextsHasDataRef = useRef(false);
  const [adminStatus, setAdminStatus] = useState<{
    adminEmail: string;
    needsSetup: boolean;
    envConfigured: boolean;
    backendAvailable: boolean | null;
  }>({
    adminEmail: OWNER_EMAIL,
    needsSetup: false,
    envConfigured: false,
    backendAvailable: null,
  });

  // Header Dropdown Menu State
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);

  // Login Modal States
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [showPasswordFallbackForm, setShowPasswordFallbackForm] = useState(false);
  const [loginEmail, setLoginEmail] = useState(OWNER_EMAIL);
  const [loginPassword, setLoginPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  // Co-Admin Management Modal States (Main Admin Only)
  const [isCoAdminModalOpen, setIsCoAdminModalOpen] = useState(false);
  const [coAdmins, setCoAdmins] = useState<CoAdminItem[]>([]);
  const [newCoAdminEmail, setNewCoAdminEmail] = useState('');
  const [newCoAdminPassword, setNewCoAdminPassword] = useState('');
  const [newCoAdminNote, setNewCoAdminNote] = useState('');
  const [coAdminFormError, setCoAdminFormError] = useState('');

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // ======================== VIDEO STATES ========================
  const [videos, setVideos] = useState<TutorialVideo[]>(() => {
    try {
      const saved = localStorage.getItem('raj_tutorial_videos');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter(
            (v: TutorialVideo) =>
              v.folder !== 'তারানাথ তান্ত্রিক' &&
              v.name !== 'দেবদর্শন' &&
              v.name !== 'ব্রজভূষণের বিশ্বাস প্রাপ্তি'
          );
        }
      }
    } catch {
      // ignore
    }
    return initialDefaultVideos;
  });

  const [folders, setFolders] = useState<FolderItem[]>(() => {
    try {
      const saved = localStorage.getItem('raj_tutorial_folders_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter((f: FolderItem) => f.name !== 'তারানাথ তান্ত্রিক');
        }
      }
    } catch {
      // ignore
    }
    return initialDefaultFolders;
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const currentVideoIdRef = useRef<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentFilter, setCurrentFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Video Modals
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editFolderName, setEditFolderName] = useState('');
  const [editFolderDesc, setEditFolderDesc] = useState('');

  const [isAddTrackModalOpen, setIsAddTrackModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'single' | 'bulk' | 'device'>('single');
  const [modalSelectedFolder, setModalSelectedFolder] = useState('');
  const [singleTrackName, setSingleTrackName] = useState('');
  const [singleTrackUrl, setSingleTrackUrl] = useState('');
  const [singleTrackDesc, setSingleTrackDesc] = useState('');
  const [bulkTrackText, setBulkTrackText] = useState('');
  const [deviceVideoFile, setDeviceVideoFile] = useState<File | null>(null);
  const [isSavingDeviceVideo, setIsSavingDeviceVideo] = useState(false);
  const [deviceFolderImportProgress, setDeviceFolderImportProgress] = useState<{
    current: number;
    total: number;
    folderName: string;
  } | null>(null);
  const [batchImportModalKind, setBatchImportModalKind] = useState<DeviceImportKind | null>(null);
  const [isExcelVideoModalOpen, setIsExcelVideoModalOpen] = useState(false);
  const [excelImportInitialFolder, setExcelImportInitialFolder] = useState('');
  const deviceFileInputRef = useRef<HTMLInputElement | null>(null);
  const deviceFolderInputRef = useRef<HTMLInputElement | null>(null);

  // Device-local videos (only lightweight metadata kept in memory; active video blob loaded on demand)
  const [deviceVideos, setDeviceVideos] = useState<DeviceVideoMeta[]>([]);
  const [activeDeviceVideoId, setActiveDeviceVideoId] = useState<string | null>(null);
  const [activeDeviceVideoUrl, setActiveDeviceVideoUrl] = useState('');
  const [activeDeviceVideoLoading, setActiveDeviceVideoLoading] = useState(false);
  const activeDeviceVideoUrlRef = useRef<string | null>(null);

  // Edit Video Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editTrackId, setEditTrackId] = useState<string | null>(null);
  const [editTrackIsDevice, setEditTrackIsDevice] = useState(false);
  const [editTrackName, setEditTrackName] = useState('');
  const [editTrackUrl, setEditTrackUrl] = useState('');
  const [editTrackFolder, setEditTrackFolder] = useState('');
  const [editTrackDesc, setEditTrackDesc] = useState('');

  // Delete Video Confirmation Modal (replaces window.confirm which can fail in iframe)
  const [trackToDelete, setTrackToDelete] = useState<TutorialVideo | null>(null);
  const [isDeletingTrack, setIsDeletingTrack] = useState(false);

  // ======================== PWA HOOK & STATES ========================
  const { isInstallable, isInstalled, isIOS, installApp } = usePWAInstall();
  const [isIOSInstallModalOpen, setIsIOSInstallModalOpen] = useState(false);

  // ======================== BOOKS STATES ========================
  const [books, setBooks] = useState<TutorialBook[]>(() => {
    try {
      const saved = localStorage.getItem('raj_tutorial_books_v3');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const cleaned = parsed
            .filter((b: TutorialBook) => !isRemovedBook(b))
            .map((b: TutorialBook) =>
              b.folder === 'শাহানী রাজীব' ? { ...b, folder: 'ম্যাজিক বই' } : b
            );
          try {
            localStorage.setItem('raj_tutorial_books_v3', JSON.stringify(cleaned));
          } catch {
            // ignore
          }
          return cleaned;
        }
      }
    } catch {
      // ignore
    }
    return initialDefaultBooks;
  });

  const [bookFolders, setBookFolders] = useState<FolderItem[]>(() => {
    try {
      const saved = localStorage.getItem('raj_tutorial_book_folders_v3');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const filtered = parsed.filter(
            (bf: FolderItem) =>
              bf.name !== 'শাহানী রাজীব' &&
              bf.id !== 'শাহানী_রাজীব_বই' &&
              bf.id !== 'শাহানী_রাজীব'
          );
          if (filtered.length > 0) return filtered;
        }
      }
    } catch {
      // ignore
    }
    return initialDefaultBookFolders;
  });

  const [currentBookIndex, setCurrentBookIndex] = useState(0);
  const [currentBookFilter, setCurrentBookFilter] = useState('all');
  const [bookSearchQuery, setBookSearchQuery] = useState('');

  // Reader & Cover View Modals
  const [isFullscreenReaderOpen, setIsFullscreenReaderOpen] = useState(false);
  const [bookViewerMode, setBookViewerMode] = useState<'drive' | 'docs'>('drive');
  const [coverPreviewModalImage, setCoverPreviewModalImage] = useState<string | null>(null);

  // Book Modals
  const [isAddBookModalOpen, setIsAddBookModalOpen] = useState(false);
  const [bookAddMode, setBookAddMode] = useState<'cloud' | 'device'>('cloud');
  const [newBookName, setNewBookName] = useState('');
  const [newBookAuthor, setNewBookAuthor] = useState('');
  const [newBookUrl, setNewBookUrl] = useState('');
  const [newBookCoverImage, setNewBookCoverImage] = useState('');
  const [newBookFolder, setNewBookFolder] = useState('');
  const [newBookDesc, setNewBookDesc] = useState('');
  const [devicePdfFile, setDevicePdfFile] = useState<File | null>(null);
  const [isSavingDevicePdf, setIsSavingDevicePdf] = useState(false);
  const [devicePdfFolderProgress, setDevicePdfFolderProgress] = useState<{
    current: number;
    total: number;
    folderName: string;
  } | null>(null);
  const devicePdfFileInputRef = useRef<HTMLInputElement | null>(null);
  const devicePdfFolderInputRef = useRef<HTMLInputElement | null>(null);

  // Device-local PDFs (only lightweight metadata kept in memory; active PDF blob loaded on demand)
  const [devicePdfs, setDevicePdfs] = useState<DevicePdfMeta[]>([]);
  const [activeDevicePdfId, setActiveDevicePdfId] = useState<string | null>(null);
  const [activeDevicePdfBlob, setActiveDevicePdfBlob] = useState<Blob | null>(null);
  const [activeDevicePdfUrl, setActiveDevicePdfUrl] = useState('');
  const [activeDevicePdfLoading, setActiveDevicePdfLoading] = useState(false);
  const activeDevicePdfUrlRef = useRef<string | null>(null);

  const [isEditBookModalOpen, setIsEditBookModalOpen] = useState(false);
  const [editBookId, setEditBookId] = useState<string | null>(null);
  const [editBookIsDevice, setEditBookIsDevice] = useState(false);
  const [editBookName, setEditBookName] = useState('');
  const [editBookAuthor, setEditBookAuthor] = useState('');
  const [editBookUrl, setEditBookUrl] = useState('');
  const [editBookCoverImage, setEditBookCoverImage] = useState('');
  const [editBookFolder, setEditBookFolder] = useState('');
  const [editBookDesc, setEditBookDesc] = useState('');

  const [isBookFolderModalOpen, setIsBookFolderModalOpen] = useState(false);
  const [newBookFolderName, setNewBookFolderName] = useState('');
  const [newBookFolderDesc, setNewBookFolderDesc] = useState('');
  const [editingBookFolderId, setEditingBookFolderId] = useState<string | null>(null);
  const [editingBookFolderOldName, setEditingBookFolderOldName] = useState<string>('');
  const [editBookFolderNameVal, setEditBookFolderNameVal] = useState('');
  const [editBookFolderDescVal, setEditBookFolderDescVal] = useState('');

  // ======================== CONTACTS STATES ========================
  const [contacts, setContacts] = useState<MagicianContact[]>(() => {
    try {
      const saved = localStorage.getItem('raj_tutorial_contacts_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return initialDefaultContacts;
  });

  const [contactSearchQuery, setContactSearchQuery] = useState('');
  const [selectedContactId, setSelectedContactId] = useState<string>('');
  const [activeCardContactId, setActiveCardContactId] = useState<string | null>(null);
  const [isContactDropdownOpen, setIsContactDropdownOpen] = useState(false);

  const [isAddContactModalOpen, setIsAddContactModalOpen] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhoto, setNewContactPhoto] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactEmail, setNewContactEmail] = useState('');
  const [newContactFacebook, setNewContactFacebook] = useState('');
  const [newContactYoutube, setNewContactYoutube] = useState('');
  const [newContactWebsite, setNewContactWebsite] = useState('');
  const [newContactOtherInfo, setNewContactOtherInfo] = useState('');

  const [isEditContactModalOpen, setIsEditContactModalOpen] = useState(false);
  const [editContactId, setEditContactId] = useState<string | null>(null);
  const [editContactName, setEditContactName] = useState('');
  const [editContactPhoto, setEditContactPhoto] = useState('');
  const [editContactPhone, setEditContactPhone] = useState('');
  const [editContactEmail, setEditContactEmail] = useState('');
  const [editContactFacebook, setEditContactFacebook] = useState('');
  const [editContactYoutube, setEditContactYoutube] = useState('');
  const [editContactWebsite, setEditContactWebsite] = useState('');
  const [editContactOtherInfo, setEditContactOtherInfo] = useState('');

  // Google Drive Image Upload & Phone/Google Contact Picker States
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(() => getWorkspaceAccessToken());
  const [workspaceUserEmail, setWorkspaceUserEmail] = useState<string>('');
  const [isConnectingWorkspace, setIsConnectingWorkspace] = useState(false);
  const [isUploadingDrivePhoto, setIsUploadingDrivePhoto] = useState(false);
  const [driveUploadTarget, setDriveUploadTarget] = useState<'add' | 'edit'>('add');
  const [pendingContactDriveFile, setPendingContactDriveFile] = useState<File | null>(null);
  const [contactDriveUploadError, setContactDriveUploadError] = useState<string | null>(null);
  const drivePhotoInputRef = useRef<HTMLInputElement | null>(null);

  const [phoneContactsList, setPhoneContactsList] = useState<GoogleContactEntry[]>([]);
  const [isLoadingPhoneContacts, setIsLoadingPhoneContacts] = useState(false);
  const [isPhonePickerOpen, setIsPhonePickerOpen] = useState<'add' | 'edit' | null>(null);
  const [phonePickerSearch, setPhonePickerSearch] = useState('');
  const vcfInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    message: string;
    confirmLabel?: string;
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (user, token) => {
        setWorkspaceToken(token);
        setWorkspaceUserEmail(user.email || '');
      },
      () => {
        setWorkspaceToken(null);
        setWorkspaceUserEmail('');
      }
    );
    return () => unsub();
  }, []);

  function getFacebookAvatar(fbUrl: string, providedPhoto: string): string {
    if (providedPhoto && providedPhoto.trim().startsWith('http')) {
      return formatImageUrl(providedPhoto.trim());
    }
    const fbHandle = extractFacebookHandle(fbUrl) || extractFacebookHandle(providedPhoto);
    if (fbHandle) {
      return `https://unavatar.io/facebook/${fbHandle}`;
    }
    return providedPhoto ? formatImageUrl(providedPhoto) : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=300&auto=format&fit=crop&q=80';
  }

  // Listen to Firestore 'contacts' collection in real-time
  useEffect(() => {
    const cRef = collection(db, 'contacts');
    const q = query(cRef);
    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        if (serverCatalogLocksRef.current.contacts) return;
        if (!snapshot.empty) {
          const list: MagicianContact[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            list.push({
              id: docSnap.id,
              name: data.name || 'ম্যাজিসিয়ান',
              photo: data.photo || '',
              phone: data.phone || '',
              email: data.email || '',
              facebook: data.facebook || '',
              youtube: data.youtube || '',
              website: data.website || '',
              otherInfo: data.otherInfo || '',
              createdAt: data.createdAt || '',
            });
          });
          if (list.length <= 2 && legacyDb && !serverCatalogLocksRef.current.contacts) {
            try {
              const legacySnap = await getDocs(collection(legacyDb, 'contacts'));
              if (legacySnap.size > list.length) {
                const legacyList: MagicianContact[] = legacySnap.docs.map((docSnap) => {
                  const data = docSnap.data();
                  return {
                    id: docSnap.id,
                    name: data.name || 'ম্যাজিসিয়ান',
                    photo: data.photo || '',
                    phone: data.phone || '',
                    email: data.email || '',
                    facebook: data.facebook || '',
                    youtube: data.youtube || '',
                    website: data.website || '',
                    otherInfo: data.otherInfo || '',
                    createdAt: data.createdAt || '',
                  };
                });
                if (!serverCatalogLocksRef.current.contacts) {
                  setContacts(legacyList);
                  if (legacyList.length > 0 && !selectedContactId) {
                    setSelectedContactId(legacyList[0].id);
                  }
                  try {
                    localStorage.setItem('raj_tutorial_contacts_v1', JSON.stringify(legacyList));
                  } catch {
                    // ignore
                  }
                }
                return;
              }
            } catch {
              // ignore
            }
          }
          setContacts(list);
          if (list.length > 0 && !selectedContactId) {
            setSelectedContactId(list[0].id);
          }
          try {
            localStorage.setItem('raj_tutorial_contacts_v1', JSON.stringify(list));
          } catch {
            // ignore
          }
        } else if (legacyDb && !serverCatalogLocksRef.current.contacts) {
          try {
            const legacySnap = await getDocs(collection(legacyDb, 'contacts'));
            if (!legacySnap.empty && !serverCatalogLocksRef.current.contacts) {
              const legacyList: MagicianContact[] = legacySnap.docs.map((docSnap) => {
                const data = docSnap.data();
                return {
                  id: docSnap.id,
                  name: data.name || 'ম্যাজিসিয়ান',
                  photo: data.photo || '',
                  phone: data.phone || '',
                  email: data.email || '',
                  facebook: data.facebook || '',
                  youtube: data.youtube || '',
                  website: data.website || '',
                  otherInfo: data.otherInfo || '',
                  createdAt: data.createdAt || '',
                };
              });
              setContacts(legacyList);
              if (legacyList.length > 0 && !selectedContactId) {
                setSelectedContactId(legacyList[0].id);
              }
              return;
            }
          } catch {
            // ignore
          }
        } else if (adminAuth.currentUser) {
          try {
            for (const c of initialDefaultContacts) {
              await setDoc(doc(db, 'contacts', c.id), {
                name: c.name,
                photo: c.photo,
                phone: c.phone,
                email: c.email,
                facebook: c.facebook,
                youtube: c.youtube,
                website: c.website,
                otherInfo: c.otherInfo,
                createdAt: c.createdAt,
              });
            }
          } catch {
            // ignore
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'contacts');
      }
    );
    return () => unsubscribe();
  }, []);

  const resetWorkspaceToken = () => {
    clearWorkspaceAccessToken();
    setWorkspaceToken(null);
    setWorkspaceUserEmail('');
  };

  const ensureWorkspaceToken = async (forceRefresh = false): Promise<string | null> => {
    if (forceRefresh) {
      resetWorkspaceToken();
    } else {
      const existing = workspaceToken || getWorkspaceAccessToken();
      if (existing) return existing;
    }
    setIsConnectingWorkspace(true);
    try {
      const { user, accessToken } = await connectGoogleWorkspace();
      setWorkspaceToken(accessToken);
      setWorkspaceUserEmail(user.email || '');
      return accessToken;
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked') {
        console.warn('Google sign-in popup blocked by browser:', code);
        showToast('ব্রাউজারে পপআপ ব্লক করা আছে! পপআপ Allow করে আবার "Sign in with Google" বাটনে ক্লিক করুন।');
      } else if (code === 'auth/unauthorized-domain') {
        console.warn('Unauthorized auth domain:', code);
        showToast('এই ডোমেইনটি Firebase Auth-এ অনুমোদিত নয়।');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        console.warn('Google sign-in popup closed by user:', code);
        showToast('Google সাইন-ইন পপআপ বন্ধ করা হয়েছে।');
      } else {
        console.warn('Google connection failed:', error);
        showToast('Google অ্যাকাউন্ট সংযোগ বাতিল হয়েছে বা ব্যর্থ হয়েছে।');
      }
      return null;
    } finally {
      setIsConnectingWorkspace(false);
    }
  };

  const performContactDriveUpload = async (file: File, token: string, target: 'add' | 'edit') => {
    setIsUploadingDrivePhoto(true);
    setContactDriveUploadError(null);
    try {
      const { shareUrl } = await uploadImageToDriveFolder(file, token);
      if (target === 'add') {
        setNewContactPhoto(shareUrl);
      } else {
        setEditContactPhoto(shareUrl);
      }
      setPendingContactDriveFile(null);
      showToast('ছবি ড্রাইভে আপলোড হয়েছে এবং ছবির লিংক অটোমেটিক যুক্ত হয়েছে!');
    } catch (error) {
      console.error('Drive upload failed:', error);
      const errWithStatus = error as Error & { status?: number };
      if (errWithStatus?.status === 401) {
        resetWorkspaceToken();
        setPendingContactDriveFile(file);
        setContactDriveUploadError('Google সেশন মেয়াদ শেষ হয়েছে। নিচের "Google দিয়ে আপলোড সম্পন্ন করুন" বাটনে ক্লিক করে পুনরায় অনুমোদন দিন।');
      } else if (errWithStatus?.status === 403) {
        setPendingContactDriveFile(file);
        setContactDriveUploadError('Google Drive অনুমতি পাওয়া যায়নি (403)। অনুগ্রহ করে Google সাইন-ইনে Drive অনুমতি টিক দিয়ে আবার চেষ্টা করুন।');
      } else {
        setPendingContactDriveFile(file);
        setContactDriveUploadError('ড্রাইভে ছবি আপলোড ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
      showToast('ড্রাইভে ছবি আপলোড করতে সমস্যা হয়েছে।');
    } finally {
      setIsUploadingDrivePhoto(false);
    }
  };

  const handleConnectAndUploadContactDrive = async (target: 'add' | 'edit') => {
    setDriveUploadTarget(target);
    setContactDriveUploadError(null);
    const shouldForceRefresh = !workspaceToken && !getWorkspaceAccessToken();
    const token = await ensureWorkspaceToken(shouldForceRefresh);
    if (!token) {
      setContactDriveUploadError('Google অ্যাকাউন্ট সংযুক্ত হয়নি। পপআপ ব্লক থাকলে Allow করুন অথবা আবার চেষ্টা করুন।');
      return;
    }
    if (pendingContactDriveFile) {
      await performContactDriveUpload(pendingContactDriveFile, token, target);
    }
  };

  const handleDrivePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setContactDriveUploadError(null);

    const existingToken = workspaceToken || getWorkspaceAccessToken();
    if (existingToken) {
      await performContactDriveUpload(file, existingToken, driveUploadTarget);
      return;
    }

    // Do NOT invoke signInWithPopup inside <input type="file"> onChange — browsers block popups after OS file dialog closes.
    // Queue the file and let the user click the direct "Google দিয়ে আপলোড সম্পন্ন করুন" button cleanly.
    setPendingContactDriveFile(file);
    setContactDriveUploadError(`"${file.name}" নির্বাচিত হয়েছে — আপলোড সম্পন্ন করতে পাশের "Google দিয়ে আপলোড সম্পন্ন করুন" বাটনে ক্লিক করুন।`);
    showToast('ছবি নির্বাচিত হয়েছে! আপলোড করতে Google বাটনে ক্লিক করুন।');
  };

  const handleLoadGoogleContacts = async () => {
    const token = await ensureWorkspaceToken(false);
    if (!token) return;
    setIsLoadingPhoneContacts(true);
    try {
      const list = await fetchGoogleContacts(token);
      setPhoneContactsList(list);
      if (list.length === 0) {
        showToast('গুগল কন্টাক্টে কোনো ফোন নম্বর পাওয়া যায়নি।');
      } else {
        showToast(`${list.length}টি মোবাইল নম্বর লোড হয়েছে!`);
      }
    } catch (error) {
      console.error('Failed to fetch Google contacts:', error);
      if (error instanceof Error && error.message.includes('(401)')) {
        resetWorkspaceToken();
        showToast('Google সেশন মেয়াদ শেষ হয়েছে। আবার Sign in with Google করুন।');
      } else {
        showToast('কন্টাক্ট লিস্ট লোড করতে সমস্যা হয়েছে।');
      }
    } finally {
      setIsLoadingPhoneContacts(false);
    }
  };

  const handleNativeDeviceContactPick = async (target: 'add' | 'edit') => {
    const nav = navigator as unknown as {
      contacts?: {
        select: (props: string[], opts?: { multiple?: boolean }) => Promise<Array<{ name?: string[]; tel?: string[]; email?: string[] }>>;
      };
    };
    if (nav.contacts && typeof nav.contacts.select === 'function') {
      try {
        const picked = await nav.contacts.select(['name', 'tel', 'email'], { multiple: false });
        if (picked && picked[0]) {
          const entry = picked[0];
          const tel = entry.tel?.[0]?.trim() || '';
          const cname = entry.name?.[0]?.trim() || '';
          const cemail = entry.email?.[0]?.trim() || '';
          if (target === 'add') {
            if (tel) setNewContactPhone(tel);
            if (cname && !newContactName.trim()) setNewContactName(cname);
            if (cemail && !newContactEmail.trim()) setNewContactEmail(cemail);
          } else {
            if (tel) setEditContactPhone(tel);
            if (cname && !editContactName.trim()) setEditContactName(cname);
            if (cemail && !editContactEmail.trim()) setEditContactEmail(cemail);
          }
          setIsPhonePickerOpen(null);
          showToast('ফোন কন্টাক্ট থেকে নম্বর যুক্ত হয়েছে!');
          return;
        }
      } catch {
        // User cancelled or browser rejected
      }
    }
    setIsPhonePickerOpen(target);
  };

  const handleVcfFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVcfContacts(text);
      if (parsed.length > 0) {
        setPhoneContactsList((prev) => {
          const merged = [...parsed, ...prev];
          const seen = new Set<string>();
          return merged.filter((item) => {
            const key = `${item.name}|${item.phone}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
        });
        showToast(`${parsed.length}টি নম্বর কন্টাক্ট ফাইল থেকে যুক্ত হয়েছে!`);
      } else {
        showToast('এই ফাইলে কোনো মোবাইল নম্বর পাওয়া যায়নি।');
      }
    } catch {
      showToast('VCF ফাইল পড়তে সমস্যা হয়েছে।');
    }
  };

  const handleSelectPickedContact = (entry: GoogleContactEntry, target: 'add' | 'edit') => {
    if (target === 'add') {
      setNewContactPhone(entry.phone);
      if (!newContactName.trim() && entry.name && entry.name !== entry.phone) {
        setNewContactName(entry.name);
      }
      if (!newContactEmail.trim() && entry.email) {
        setNewContactEmail(entry.email);
      }
    } else {
      setEditContactPhone(entry.phone);
      if (!editContactName.trim() && entry.name && entry.name !== entry.phone) {
        setEditContactName(entry.name);
      }
      if (!editContactEmail.trim() && entry.email) {
        setEditContactEmail(entry.email);
      }
    }
    setIsPhonePickerOpen(null);
    setPhonePickerSearch('');
  };

  const availablePhoneChoices = useMemo(() => {
    const seen = new Set<string>();
    const combined: GoogleContactEntry[] = [];
    phoneContactsList.forEach((item) => {
      const key = item.phone.trim();
      if (key && !seen.has(key)) {
        seen.add(key);
        combined.push(item);
      }
    });
    contacts.forEach((c) => {
      const key = (c.phone || '').trim();
      if (key && !seen.has(key)) {
        seen.add(key);
        combined.push({
          id: `saved_${c.id}`,
          name: c.name,
          phone: key,
          email: c.email || '',
          photo: c.photo || '',
        });
      }
    });
    const q = phonePickerSearch.trim().toLowerCase();
    if (!q) return combined;
    return combined.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)
    );
  }, [phoneContactsList, contacts, phonePickerSearch]);

  const handleAddContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAdminPrivilege) return;
    const name = newContactName.trim();
    if (!name) {
      showToast('ম্যাজিসিয়ানের নাম দিন!');
      return;
    }
    const fb = newContactFacebook.trim();
    const photo = getFacebookAvatar(fb, newContactPhoto.trim());
    const docId = 'contact_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);

    const newContact: MagicianContact = {
      id: docId,
      name,
      photo,
      phone: newContactPhone.trim(),
      email: newContactEmail.trim(),
      facebook: fb,
      youtube: newContactYoutube.trim(),
      website: newContactWebsite.trim(),
      otherInfo: newContactOtherInfo.trim(),
      createdAt: new Date().toLocaleDateString('bn-BD'),
    };

    // Save to server store & localStorage (and Firestore if Firebase Admin signed in)
    setContacts((prev) => {
      const next = [newContact, ...prev];
      void syncCatalogCollection('contacts', next, 'raj_tutorial_contacts_v1');
      return next;
    });
    setSelectedContactId(docId);
    setIsAddContactModalOpen(false);
    setIsPhonePickerOpen(null);
    showToast(`"${name}" কন্টাক্ট দ্রুত সংরক্ষণ করা হয়েছে!`);

    // Reset form
    setNewContactName('');
    setNewContactPhoto('');
    setNewContactPhone('');
    setNewContactEmail('');
    setNewContactFacebook('');
    setNewContactYoutube('');
    setNewContactWebsite('');
    setNewContactOtherInfo('');

    if (adminAuth.currentUser) {
      try {
        await setDoc(doc(db, 'contacts', docId), {
          name: newContact.name,
          photo: newContact.photo,
          phone: newContact.phone,
          email: newContact.email,
          facebook: newContact.facebook,
          youtube: newContact.youtube,
          website: newContact.website,
          otherInfo: newContact.otherInfo,
          createdAt: newContact.createdAt,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'contacts');
      }
    }
  };

  const openEditContactModal = (c: MagicianContact) => {
    if (!hasAdminPrivilege) return;
    setEditContactId(c.id);
    setEditContactName(c.name);
    setEditContactPhoto(c.photo);
    setEditContactPhone(c.phone);
    setEditContactEmail(c.email);
    setEditContactFacebook(c.facebook);
    setEditContactYoutube(c.youtube);
    setEditContactWebsite(c.website);
    setEditContactOtherInfo(c.otherInfo || '');
    setIsEditContactModalOpen(true);
  };

  const handleSaveEditedContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAdminPrivilege || !editContactId) return;
    const name = editContactName.trim();
    if (!name) {
      showToast('নাম দিন!');
      return;
    }
    const fb = editContactFacebook.trim();
    const photo = getFacebookAvatar(fb, editContactPhoto.trim());

    try {
      const nextContacts = contacts.map((item) =>
        item.id === editContactId
          ? {
              ...item,
              name,
              photo,
              phone: editContactPhone.trim(),
              email: editContactEmail.trim(),
              facebook: fb,
              youtube: editContactYoutube.trim(),
              website: editContactWebsite.trim(),
              otherInfo: editContactOtherInfo.trim(),
            }
          : item
      );
      await syncCatalogCollection('contacts', nextContacts, 'raj_tutorial_contacts_v1');
      if (adminAuth.currentUser) {
        await setDoc(
          doc(db, 'contacts', editContactId),
          {
            name,
            photo,
            phone: editContactPhone.trim(),
            email: editContactEmail.trim(),
            facebook: fb,
            youtube: editContactYoutube.trim(),
            website: editContactWebsite.trim(),
            otherInfo: editContactOtherInfo.trim(),
          },
          { merge: true }
        ).catch(() => {});
      }

      setContacts(nextContacts);
      setIsEditContactModalOpen(false);
      showToast('কন্টাক্ট তথ্য আপডেট হয়েছে!');
    } catch {
      showToast('কন্টাক্ট তথ্য আপডেট করতে সমস্যা হয়েছে।');
    }
  };

  const handleDeleteContact = (c: MagicianContact) => {
    if (!isMainAdmin) {
      showToast('কো-এডমিন কন্টাক্ট ডিলিট করতে পারবেন না। শুধুমাত্র মূল এডমিন ডিলিট করতে পারবেন।');
      return;
    }
    setConfirmDialog({
      message: `"${c.name}" কন্টাক্টটি মুছে ফেলতে চান?`,
      confirmLabel: 'মুছে ফেলুন',
      onConfirm: async () => {
        try {
          const nextContacts = contacts.filter((item) => item.id !== c.id);
          await syncCatalogCollection('contacts', nextContacts, 'raj_tutorial_contacts_v1');
          if (adminAuth.currentUser) {
            await deleteDoc(doc(db, 'contacts', c.id)).catch(() => {});
          }
          setContacts(nextContacts);
          if (activeCardContactId === c.id) {
            setActiveCardContactId(null);
          }
          showToast('কন্টাক্ট মুছে ফেলা হয়েছে।');
        } catch {
          showToast('কন্টাক্ট মুছে ফেলতে সমস্যা হয়েছে।');
        }
      },
    });
  };

  // Close header dropdown menu & contact search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const menuEl = document.getElementById('header-dropdown-menu');
      const toggleBtn = document.getElementById('header-menu-toggle-btn');
      if (menuEl && !menuEl.contains(e.target as Node) && toggleBtn && !toggleBtn.contains(e.target as Node)) {
        setIsHeaderMenuOpen(false);
      }
      const contactSearchWrapper = document.getElementById('contact-search-wrapper');
      if (contactSearchWrapper && !contactSearchWrapper.contains(e.target as Node)) {
        setIsContactDropdownOpen(false);
      }
    };
    if (isHeaderMenuOpen || isContactDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isHeaderMenuOpen, isContactDropdownOpen]);

  const sortedContacts = useMemo(() => {
    return [...contacts].sort((a, b) =>
      (a.name || '').trim().localeCompare((b.name || '').trim(), ['en', 'bn'], {
        sensitivity: 'base',
      })
    );
  }, [contacts]);

  const displayedContacts = useMemo(() => {
    if (!contactSearchQuery.trim()) return sortedContacts;
    const q = contactSearchQuery.trim().toLowerCase();
    return sortedContacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.otherInfo || '').toLowerCase().includes(q)
    );
  }, [sortedContacts, contactSearchQuery]);

  const selectedContact = activeCardContactId
    ? contacts.find((c) => c.id === activeCardContactId) || null
    : null;

  const isMainAdmin = authRole === 'main_admin';
  const isCoAdmin = authRole === 'co_admin';
  const hasAdminPrivilege = isMainAdmin || isCoAdmin;
  const effectiveAdminPrivilege = hasAdminPrivilege && !isUserPreviewMode;
  const effectiveMainAdmin = isMainAdmin && !isUserPreviewMode;

  useEffect(() => {
    if (!hasAdminPrivilege) {
      setIsUserPreviewMode(false);
      setIsSiteTextEditMode(false);
      setIsSiteTextModalOpen(false);
    }
  }, [hasAdminPrivilege]);

  const serverCatalogLocksRef = useRef<{
    videos: boolean;
    folders: boolean;
    books: boolean;
    book_folders: boolean;
    contacts: boolean;
    gimmicks: boolean;
    site_texts: boolean;
    home_tabs: boolean;
  }>({
    videos: false,
    folders: false,
    books: false,
    book_folders: false,
    contacts: false,
    gimmicks: false,
    site_texts: false,
    home_tabs: false,
  });

  const serverMissingCollectionsRef = useRef<Set<string>>(new Set());

  const syncCatalogCollection = async (
    collectionName:
      | 'videos'
      | 'folders'
      | 'books'
      | 'book_folders'
      | 'contacts'
      | 'gimmicks'
      | 'site_texts'
      | 'home_tabs',
    items: unknown[],
    localStorageKey: string
  ) => {
    serverCatalogLocksRef.current[collectionName] = true;
    try {
      localStorage.setItem(localStorageKey, JSON.stringify(items));
    } catch {
      // ignore
    }
    const token = adminTokenRef.current;
    if (!token) {
      serverMissingCollectionsRef.current.add(collectionName);
      setCatalogSyncInfo({ status: 'local_only' });
      return;
    }
    setCatalogSyncInfo((prev) => ({ status: 'syncing', lastSyncedAt: prev.lastSyncedAt }));
    try {
      const res = await fetch(`/api/catalog/${collectionName}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ items }),
      });
      if (res.status === 401) {
        serverMissingCollectionsRef.current.add(collectionName);
        setAdminToken(null);
        adminTokenRef.current = null;
        if (!adminAuth.currentUser) {
          setAuthRole('none');
          setLoggedInEmail('');
        }
        setCatalogSyncInfo((prev) => ({
          status: prev.cloudConnected ? 'synced' : 'local_only',
          cloudConnected: prev.cloudConnected,
          lastSyncedAt: prev.lastSyncedAt,
        }));
        if (!adminAuth.currentUser) {
          throw new Error('এডমিন সেশনের মেয়াদ শেষ বা সার্ভার রিস্টার্ট হয়েছে। সার্ভারে সিঙ্ক করতে আবার লগইন করুন।');
        }
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setCatalogSyncInfo((prev) => ({
          status: 'error',
          cloudConnected: prev.cloudConnected,
          lastSyncedAt: prev.lastSyncedAt,
        }));
        throw new Error(errData?.error || 'সার্ভারে সংরক্ষণ ব্যর্থ হয়েছে।');
      }
      serverMissingCollectionsRef.current.delete(collectionName);
      const timeLabel = new Date().toLocaleTimeString('bn-BD', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setCatalogSyncInfo((prev) => ({
        status: 'synced',
        cloudConnected: prev.cloudConnected,
        lastSyncedAt: timeLabel,
      }));
    } catch (err) {
      if (adminTokenRef.current) {
        setCatalogSyncInfo((prev) => ({
          status: 'error',
          cloudConnected: prev.cloudConnected,
          lastSyncedAt: prev.lastSyncedAt,
        }));
      }
      throw err;
    }
  };

  const sanitizeDocSlugId = (rawId: string, maxLen: number) => {
    const cleaned = rawId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, maxLen);
    return cleaned || `item_${Date.now().toString(36)}`;
  };

  const serializeHomeTabForFirestore = (item: HomeTabOverride) => {
    const id = sanitizeDocSlugId(item.id, 64);
    const cleanStyles: Record<string, unknown> = {};
    if (item.styles) {
      for (const k of ['title', 'subtitle', 'description', 'highlights'] as const) {
        const st = sanitizeTextStyleConfig(item.styles[k]);
        if (st) cleanStyles[k] = st;
      }
    }
    const cleanHighlights = Array.isArray(item.highlights)
      ? item.highlights
          .filter((h): h is string => typeof h === 'string')
          .slice(0, 20)
          .map((h) => h.slice(0, 1000))
      : [];
    return {
      id,
      title: String(item.title || '').slice(0, 500),
      subtitle: String(item.subtitle || '').slice(0, 500),
      description: String(item.description || '').slice(0, 6000),
      highlights: cleanHighlights,
      ...(Object.keys(cleanStyles).length > 0 ? { styles: cleanStyles } : {}),
      ...(item.updatedAt ? { updatedAt: String(item.updatedAt).slice(0, 100) } : {}),
    };
  };

  const serializeSiteTextForFirestore = (rule: SiteTextRule) => {
    const id = sanitizeDocSlugId(rule.id, 128);
    const cleanStyle = sanitizeTextStyleConfig(rule.style);
    return {
      id,
      original: String(rule.original || '').trim().slice(0, 4000) || '_',
      replacement: String(rule.replacement || '').slice(0, 4000),
      ...(cleanStyle ? { style: cleanStyle } : {}),
      ...(rule.updatedAt ? { updatedAt: String(rule.updatedAt).slice(0, 100) } : {}),
    };
  };

  const writeHomeTabsToFirestore = async (
    prevList: HomeTabOverride[],
    nextList: HomeTabOverride[]
  ): Promise<boolean> => {
    if (!adminAuth.currentUser?.emailVerified) return false;
    const prevById = new Map(prevList.map((it) => [sanitizeDocSlugId(it.id, 64), serializeHomeTabForFirestore(it)]));
    const nextIds = new Set<string>();
    try {
      for (const item of nextList) {
        const payload = serializeHomeTabForFirestore(item);
        nextIds.add(payload.id);
        const prevSerialized = prevById.get(payload.id);
        if (!prevSerialized || JSON.stringify(prevSerialized) !== JSON.stringify(payload)) {
          await setDoc(doc(db, 'home_tabs', payload.id), payload);
        }
      }
      for (const oldId of prevById.keys()) {
        if (!nextIds.has(oldId)) {
          await deleteDoc(doc(db, 'home_tabs', oldId));
        }
      }
      firestoreHomeHasDataRef.current = nextList.length > 0;
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'home_tabs');
      throw error;
    }
  };

  const writeSiteTextsToFirestore = async (
    prevList: SiteTextRule[],
    nextList: SiteTextRule[]
  ): Promise<boolean> => {
    if (!adminAuth.currentUser?.emailVerified) return false;
    const prevById = new Map(prevList.map((it) => [sanitizeDocSlugId(it.id, 128), serializeSiteTextForFirestore(it)]));
    const nextIds = new Set<string>();
    try {
      for (const rule of nextList) {
        if (!rule.original?.trim()) continue;
        const payload = serializeSiteTextForFirestore(rule);
        nextIds.add(payload.id);
        const prevSerialized = prevById.get(payload.id);
        if (!prevSerialized || JSON.stringify(prevSerialized) !== JSON.stringify(payload)) {
          await setDoc(doc(db, 'site_texts', payload.id), payload);
        }
      }
      for (const oldId of prevById.keys()) {
        if (!nextIds.has(oldId)) {
          await deleteDoc(doc(db, 'site_texts', oldId));
        }
      }
      firestoreTextsHasDataRef.current = nextList.length > 0;
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'site_texts');
      throw error;
    }
  };

  const persistHomeTabOverrides = async (nextOverrides: HomeTabOverride[]) => {
    const prevOverrides = homeTabOverridesRef.current;
    setHomeTabOverrides(nextOverrides);
    try {
      localStorage.setItem('raj_home_tabs_v1', JSON.stringify(nextOverrides));
    } catch {
      // ignore
    }

    let savedToCloud = false;
    if (isCloudAdminConnected && adminAuth.currentUser?.emailVerified) {
      setCatalogSyncInfo((prev) => ({
        status: 'syncing',
        cloudConnected: true,
        lastSyncedAt: prev.lastSyncedAt,
      }));
      try {
        savedToCloud = await writeHomeTabsToFirestore(prevOverrides, nextOverrides);
      } catch {
        setCatalogSyncInfo((prev) => ({
          status: 'error',
          cloudConnected: true,
          lastSyncedAt: prev.lastSyncedAt,
        }));
        throw new Error('ক্লাউড ডাটাবেসে সেভ করতে সমস্যা হয়েছে। গুগল অ্যাডমিন অ্যাকাউন্ট যাচাই করুন।');
      }
    }

    if (adminTokenRef.current) {
      try {
        await syncCatalogCollection('home_tabs', nextOverrides, 'raj_home_tabs_v1');
      } catch (err) {
        if (!savedToCloud) throw err;
      }
    }

    if (savedToCloud) {
      const timeLabel = new Date().toLocaleTimeString('bn-BD', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setCatalogSyncInfo({ status: 'synced', cloudConnected: true, lastSyncedAt: timeLabel });
    } else if (!adminTokenRef.current) {
      setCatalogSyncInfo({ status: 'local_only', cloudConnected: false });
    }
  };

  const persistSiteTextRules = async (nextRules: SiteTextRule[]) => {
    const prevRules = siteTextRulesRef.current;
    setSiteTextRules(nextRules);
    try {
      localStorage.setItem('raj_site_text_rules_v1', JSON.stringify(nextRules));
    } catch {
      // ignore
    }

    let savedToCloud = false;
    if (isCloudAdminConnected && adminAuth.currentUser?.emailVerified) {
      setCatalogSyncInfo((prev) => ({
        status: 'syncing',
        cloudConnected: true,
        lastSyncedAt: prev.lastSyncedAt,
      }));
      try {
        savedToCloud = await writeSiteTextsToFirestore(prevRules, nextRules);
      } catch {
        setCatalogSyncInfo((prev) => ({
          status: 'error',
          cloudConnected: true,
          lastSyncedAt: prev.lastSyncedAt,
        }));
        throw new Error('ক্লাউড ডাটাবেসে সাইট টেক্সট সেভ করতে সমস্যা হয়েছে।');
      }
    }

    if (adminTokenRef.current) {
      try {
        await syncCatalogCollection('site_texts', nextRules, 'raj_site_text_rules_v1');
      } catch (err) {
        if (!savedToCloud) throw err;
      }
    }

    if (savedToCloud) {
      const timeLabel = new Date().toLocaleTimeString('bn-BD', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setCatalogSyncInfo({ status: 'synced', cloudConnected: true, lastSyncedAt: timeLabel });
    } else if (!adminTokenRef.current) {
      setCatalogSyncInfo({ status: 'local_only', cloudConnected: false });
    }
  };

  const completeCloudAdminSignIn = async (user: NonNullable<typeof adminAuth.currentUser>) => {
    const email = (user.email || '').trim().toLowerCase();
    let authorized = Boolean(
      user.emailVerified &&
        (email === FIREBASE_OWNER_EMAIL || email === OWNER_EMAIL.toLowerCase())
    );
    if (!authorized && user.emailVerified && user.email) {
      try {
        const snap = await getDocFromServer(doc(db, 'admin_access', user.email));
        authorized = snap.exists();
      } catch {
        authorized = false;
      }
    }
    if (!authorized) {
      await signOut(adminAuth).catch(() => {});
      const msg = `অননুমোদিত ইমেইল (${user.email || ''})। ক্লাউড ডাটাবেস এডিটের জন্য ${FIREBASE_OWNER_EMAIL} দিয়ে লগইন করুন।`;
      setLoginError(msg);
      showToast(msg);
      return;
    }
    setIsCloudAdminConnected(true);
    if (!adminTokenRef.current) {
      setAuthRole(
        email === FIREBASE_OWNER_EMAIL || email === OWNER_EMAIL.toLowerCase()
          ? 'main_admin'
          : 'co_admin'
      );
      setLoggedInEmail(user.email || FIREBASE_OWNER_EMAIL);
    }
    setIsLoginModalOpen(false);

    // Push any existing local/server home tabs & site texts straight into Cloud Firestore
    let migrated = false;
    if (homeTabOverridesRef.current.length > 0) {
      await writeHomeTabsToFirestore([], homeTabOverridesRef.current);
      migrated = true;
    }
    if (siteTextRulesRef.current.length > 0) {
      await writeSiteTextsToFirestore([], siteTextRulesRef.current);
      migrated = true;
    }
    const timeLabel = new Date().toLocaleTimeString('bn-BD', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setCatalogSyncInfo({
      status: migrated ? 'synced' : 'idle',
      cloudConnected: true,
      ...(migrated ? { lastSyncedAt: timeLabel } : {}),
    });
    showToast('ক্লাউড ডাটাবেস (Firestore) সংযুক্ত ও সিঙ্ক হয়েছে!');
  };

  const handleConnectCloudAdmin = async () => {
    setLoginError('');
    setIsSubmittingAuth(true);
    try {
      const outcome = await signInCloudAdminWithGoogle();
      if (outcome.status === 'redirecting') {
        showToast('গুগল লগইন পেজে নেওয়া হচ্ছে...');
        return;
      }
      await completeCloudAdminSignIn(outcome.user);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast('গুগল লগইন বাতিল করা হয়েছে।');
      } else if (code === 'auth/popup-blocked') {
        const msg = 'ব্রাউজার বা ইনস্টল করা অ্যাপে পপআপ ব্লক করা হয়েছে। পপআপ Allow করে আবার চেষ্টা করুন।';
        setLoginError(msg);
        showToast(msg);
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        const msg = `এই ডোমেইনটি (${host}) Firebase Auth-এর Authorized Domains-এ যুক্ত নেই। তাই গুগল লগইন হচ্ছে না—ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।`;
        setLoginError(msg);
        showToast(msg);
      } else if (code === 'auth/network-request-failed') {
        const msg = 'ইন্টারনেট সংযোগে সমস্যা হয়েছে। সংযোগ যাচাই করে আবার চেষ্টা করুন।';
        setLoginError(msg);
        showToast(msg);
      } else if (code === 'auth/web-storage-unsupported') {
        const msg = 'এই অ্যাপ উইন্ডোতে স্টোরেজ বা কুকি বন্ধ থাকায় গুগল লগইন হচ্ছে না। Chrome ব্রাউজার থেকে খুলে চেষ্টা করুন।';
        setLoginError(msg);
        showToast(msg);
      } else if (code === 'auth/operation-not-supported-in-this-environment') {
        const msg = 'ইনস্টল করা অ্যাপের এই ভিউতে পপআপ লগইন সমর্থিত নয়। মূল ব্রাউজার দিয়ে খুলে লগইন করুন।';
        setLoginError(msg);
        showToast(msg);
      } else {
        const msg = 'গুগল ক্লাউড লগইন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।';
        setLoginError(msg);
        showToast(msg);
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const refreshAdminStatus = async () => {
    try {
      const res = await fetch('/api/admin/status', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        setAdminStatus({
          adminEmail: data.adminEmail || OWNER_EMAIL,
          needsSetup: Boolean(data.needsSetup),
          envConfigured: Boolean(data.envConfigured),
          backendAvailable: true,
        });
        if (data.adminEmail && !loginEmail) {
          setLoginEmail(data.adminEmail);
        }
      } else {
        setAdminStatus((prev) => ({
          ...prev,
          backendAvailable: false,
        }));
      }
    } catch {
      setAdminStatus((prev) => ({
        ...prev,
        backendAvailable: false,
      }));
    }
  };

  useEffect(() => {
    if (isLoginModalOpen) {
      void refreshAdminStatus();
    }
  }, [isLoginModalOpen]);

  useEffect(() => {
    void refreshAdminStatus();
    fetch('/api/catalog', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const cat = data?.catalog;
        if (!cat) return;
        if (Array.isArray(cat.videos)) {
          serverCatalogLocksRef.current.videos = true;
          serverMissingCollectionsRef.current.delete('videos');
          setVideos(cat.videos);
          try {
            localStorage.setItem('raj_tutorial_videos', JSON.stringify(cat.videos));
          } catch {
            // ignore
          }
        } else {
          serverMissingCollectionsRef.current.add('videos');
        }
        if (Array.isArray(cat.folders)) {
          serverCatalogLocksRef.current.folders = true;
          serverMissingCollectionsRef.current.delete('folders');
          setFolders(cat.folders);
          try {
            localStorage.setItem('raj_tutorial_folders_v2', JSON.stringify(cat.folders));
          } catch {
            // ignore
          }
        } else {
          serverMissingCollectionsRef.current.add('folders');
        }
        if (Array.isArray(cat.books)) {
          serverCatalogLocksRef.current.books = true;
          serverMissingCollectionsRef.current.delete('books');
          const cleanedBooks = (cat.books as TutorialBook[]).filter((b) => !isRemovedBook(b));
          setBooks(cleanedBooks);
          try {
            localStorage.setItem('raj_tutorial_books_v3', JSON.stringify(cleanedBooks));
          } catch {
            // ignore
          }
        } else {
          serverMissingCollectionsRef.current.add('books');
        }
        if (Array.isArray(cat.book_folders)) {
          serverCatalogLocksRef.current.book_folders = true;
          serverMissingCollectionsRef.current.delete('book_folders');
          setBookFolders(cat.book_folders);
          try {
            localStorage.setItem('raj_tutorial_book_folders_v3', JSON.stringify(cat.book_folders));
          } catch {
            // ignore
          }
        } else {
          serverMissingCollectionsRef.current.add('book_folders');
        }
        if (Array.isArray(cat.contacts)) {
          serverCatalogLocksRef.current.contacts = true;
          serverMissingCollectionsRef.current.delete('contacts');
          setContacts(cat.contacts);
          try {
            localStorage.setItem('raj_tutorial_contacts_v1', JSON.stringify(cat.contacts));
          } catch {
            // ignore
          }
        } else {
          serverMissingCollectionsRef.current.add('contacts');
        }
        if (Array.isArray(cat.gimmicks)) {
          serverCatalogLocksRef.current.gimmicks = true;
          serverMissingCollectionsRef.current.delete('gimmicks');
          setServerGimmicks(cat.gimmicks as GimmickProduct[]);
        } else {
          serverMissingCollectionsRef.current.add('gimmicks');
        }
        let hasLocalOnlyUnsynced = false;
        if (Array.isArray(cat.site_texts)) {
          serverCatalogLocksRef.current.site_texts = true;
          serverMissingCollectionsRef.current.delete('site_texts');
          if (!firestoreTextsHasDataRef.current) {
            setSiteTextRules(cat.site_texts as SiteTextRule[]);
            try {
              localStorage.setItem('raj_site_text_rules_v1', JSON.stringify(cat.site_texts));
            } catch {
              // ignore
            }
          }
        } else {
          serverMissingCollectionsRef.current.add('site_texts');
          try {
            const localTexts = JSON.parse(localStorage.getItem('raj_site_text_rules_v1') || '[]');
            if (Array.isArray(localTexts) && localTexts.length > 0) hasLocalOnlyUnsynced = true;
          } catch {
            // ignore
          }
        }
        if (Array.isArray(cat.home_tabs)) {
          serverCatalogLocksRef.current.home_tabs = true;
          serverMissingCollectionsRef.current.delete('home_tabs');
          if (!firestoreHomeHasDataRef.current) {
            setHomeTabOverrides(cat.home_tabs as HomeTabOverride[]);
            try {
              localStorage.setItem('raj_home_tabs_v1', JSON.stringify(cat.home_tabs));
            } catch {
              // ignore
            }
          }
        } else {
          serverMissingCollectionsRef.current.add('home_tabs');
          try {
            const localTabs = JSON.parse(localStorage.getItem('raj_home_tabs_v1') || '[]');
            if (Array.isArray(localTabs) && localTabs.length > 0) hasLocalOnlyUnsynced = true;
          } catch {
            // ignore
          }
        }
        if (hasLocalOnlyUnsynced && !adminAuth.currentUser) {
          setCatalogSyncInfo((prev) => ({ ...prev, status: 'local_only' }));
        }
      })
      .catch(() => {});
  }, []);

  // Re-hydrate empty server catalog collections automatically from browser storage once Admin signs in
  useEffect(() => {
    if (!adminToken) return;
    const rehydrateAfterLogin = async () => {
      let syncedAny = false;
      try {
        if (serverMissingCollectionsRef.current.has('home_tabs') && homeTabOverridesRef.current.length > 0) {
          await syncCatalogCollection('home_tabs', homeTabOverridesRef.current, 'raj_home_tabs_v1');
          syncedAny = true;
        }
        if (serverMissingCollectionsRef.current.has('site_texts') && siteTextRulesRef.current.length > 0) {
          await syncCatalogCollection('site_texts', siteTextRulesRef.current, 'raj_site_text_rules_v1');
          syncedAny = true;
        }
        if (serverMissingCollectionsRef.current.has('videos')) {
          const localVideos = JSON.parse(localStorage.getItem('raj_tutorial_videos') || '[]');
          if (Array.isArray(localVideos) && localVideos.length > 2) {
            await syncCatalogCollection('videos', localVideos, 'raj_tutorial_videos');
            syncedAny = true;
          }
        }
        if (serverMissingCollectionsRef.current.has('folders')) {
          const localFolders = JSON.parse(localStorage.getItem('raj_tutorial_folders_v2') || '[]');
          if (Array.isArray(localFolders) && localFolders.length > 1) {
            await syncCatalogCollection('folders', localFolders, 'raj_tutorial_folders_v2');
            syncedAny = true;
          }
        }
        if (serverMissingCollectionsRef.current.has('books')) {
          const localBooks = JSON.parse(localStorage.getItem('raj_tutorial_books_v3') || '[]');
          if (Array.isArray(localBooks) && localBooks.length > 0) {
            await syncCatalogCollection('books', localBooks, 'raj_tutorial_books_v3');
            syncedAny = true;
          }
        }
        if (serverMissingCollectionsRef.current.has('gimmicks')) {
          const localGimmicks = JSON.parse(localStorage.getItem('raj_tutorial_gimmicks_v1') || '[]');
          if (Array.isArray(localGimmicks) && localGimmicks.length > 0) {
            await syncCatalogCollection('gimmicks', localGimmicks, 'raj_tutorial_gimmicks_v1');
            syncedAny = true;
          }
        }
        if (syncedAny) {
          showToast('আপনার লোকাল সেভ করা হোম ও ক্যাটালগ তথ্য সার্ভারে পুনরায় সিঙ্ক হয়েছে!');
        }
      } catch {
        // ignore; badge displays sync error/local_only
      }
    };
    void rehydrateAfterLogin();
  }, [adminToken]);

  // Listen to permanent Cloud Firestore 'home_tabs' collection (for all visitors & cross-device sync)
  useEffect(() => {
    const htQuery = query(collection(db, 'home_tabs'), limit(50));
    const unsubscribe = onSnapshot(
      htQuery,
      (snapshot) => {
        if (!snapshot.empty) {
          firestoreHomeHasDataRef.current = true;
          const list: HomeTabOverride[] = [];
          snapshot.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              title: typeof d.title === 'string' ? d.title : '',
              subtitle: typeof d.subtitle === 'string' ? d.subtitle : '',
              description: typeof d.description === 'string' ? d.description : '',
              highlights: Array.isArray(d.highlights)
                ? d.highlights.filter((h: unknown): h is string => typeof h === 'string')
                : [],
              ...(d.styles && typeof d.styles === 'object' ? { styles: d.styles } : {}),
              updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : '',
            });
          });
          setHomeTabOverrides(list);
          try {
            localStorage.setItem('raj_home_tabs_v1', JSON.stringify(list));
          } catch {
            // ignore
          }
          setCatalogSyncInfo((prev) => ({
            ...prev,
            status: 'synced',
          }));
        } else if (firestoreHomeHasDataRef.current) {
          setHomeTabOverrides([]);
          try {
            localStorage.setItem('raj_home_tabs_v1', JSON.stringify([]));
          } catch {
            // ignore
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'home_tabs');
      }
    );
    return () => unsubscribe();
  }, []);

  // Listen to permanent Cloud Firestore 'site_texts' collection
  useEffect(() => {
    const stQuery = query(collection(db, 'site_texts'), limit(200));
    const unsubscribe = onSnapshot(
      stQuery,
      (snapshot) => {
        if (!snapshot.empty) {
          firestoreTextsHasDataRef.current = true;
          const list: SiteTextRule[] = [];
          snapshot.forEach((docSnap) => {
            const d = docSnap.data();
            if (typeof d.original === 'string' && d.original.trim()) {
              list.push({
                id: docSnap.id,
                original: d.original,
                replacement: typeof d.replacement === 'string' ? d.replacement : d.original,
                ...(d.style && typeof d.style === 'object' ? { style: d.style } : {}),
                updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : '',
              });
            }
          });
          setSiteTextRules(list);
          try {
            localStorage.setItem('raj_site_text_rules_v1', JSON.stringify(list));
          } catch {
            // ignore
          }
        } else if (firestoreTextsHasDataRef.current) {
          setSiteTextRules([]);
          try {
            localStorage.setItem('raj_site_text_rules_v1', JSON.stringify([]));
          } catch {
            // ignore
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'site_texts');
      }
    );
    return () => unsubscribe();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  // Test Firestore Connection on boot & run one-time admin cleanup if Firebase admin active
  useEffect(() => {
    testConnection();
    if (!isMainAdmin || !adminAuth.currentUser) return;
    try {
      if (localStorage.getItem('raj_unwanted_cleanup_v1') === 'done') return;
    } catch {
      // ignore
    }
    const cleanupUnwanted = async () => {
      try {
        await deleteDoc(doc(db, 'folders', 'তারানাথ_তান্ত্রিক'));
        await deleteDoc(doc(db, 'videos', 'jTtdGFSoIZQ'));
        await deleteDoc(doc(db, 'videos', '_cqV2e-F7h8'));
        await deleteDoc(doc(db, 'book_folders', 'শাহানী_রাজীব_বই'));
        await deleteDoc(doc(db, 'book_folders', 'শাহানী_রাজীব'));

        // Delete any book_folders doc named 'শাহানী রাজীব'
        const bfSnap = await getDocs(collection(db, 'book_folders'));
        bfSnap.forEach(async (dSnap) => {
          const d = dSnap.data();
          if (d.name === 'শাহানী রাজীব') {
            try {
              await deleteDoc(doc(db, 'book_folders', dSnap.id));
            } catch {
              // ignore
            }
          }
        });

        // Reassign any books in 'শাহানী রাজীব' folder to 'ম্যাজিক বই'
        const bSnap = await getDocs(collection(db, 'books'));
        bSnap.forEach(async (dSnap) => {
          const d = dSnap.data();
          if (d.folder === 'শাহানী রাজীব') {
            try {
              await setDoc(doc(db, 'books', dSnap.id), { folder: 'ম্যাজিক বই' }, { merge: true });
            } catch {
              // ignore
            }
          }
        });
        try {
          localStorage.setItem('raj_unwanted_cleanup_v1', 'done');
        } catch {
          // ignore
        }
      } catch {
        // ignore
      }
    };
    cleanupUnwanted();
  }, [isMainAdmin]);

  // Listen to Firestore 'videos' collection in real-time (with legacyDb fallback if active DB only has defaults)
  useEffect(() => {
    const vRef = collection(db, 'videos');
    const q = query(vRef);
    const applyVideoList = (list: TutorialVideo[]) => {
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setVideos(list);
      const targetId = currentVideoIdRef.current;
      if (targetId) {
        const newIdx = list.findIndex((item) => item.id === targetId);
        if (newIdx !== -1) {
          setCurrentIndex(newIdx);
        }
      }
      try {
        localStorage.setItem('raj_tutorial_videos', JSON.stringify(list));
      } catch {
        // ignore
      }
    };

    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        if (serverCatalogLocksRef.current.videos) return;
        const list: TutorialVideo[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (
            data.folder === 'তারানাথ তান্ত্রিক' ||
            docSnap.id === 'jTtdGFSoIZQ' ||
            docSnap.id === '_cqV2e-F7h8'
          ) {
            return;
          }
          list.push({
            id: docSnap.id,
            name: data.name || 'টিউটোরিয়াল',
            youtubeId: data.youtubeId || docSnap.id,
            videoUrl: data.videoUrl || '',
            platform: data.platform || '',
            folder: data.folder || 'সাধারণ',
            description: data.description || '',
            createdAt: data.createdAt || '',
            hiddenForUsers: Boolean(data.hiddenForUsers),
          });
        });

        const onlyDefaultsInNewDb =
          list.length <= 2 &&
          list.every((v) => v.id === 'TDK_gm1Flyk' || v.id === 'g0Bl1WA3BXw');

        if ((list.length === 0 || onlyDefaultsInNewDb) && legacyDb) {
          try {
            const legacySnap = await getDocs(collection(legacyDb, 'videos'));
            if (legacySnap.size > list.length && !serverCatalogLocksRef.current.videos) {
              const legacyList: TutorialVideo[] = [];
              legacySnap.forEach((docSnap) => {
                const data = docSnap.data();
                if (
                  data.folder === 'তারানাথ তান্ত্রিক' ||
                  docSnap.id === 'jTtdGFSoIZQ' ||
                  docSnap.id === '_cqV2e-F7h8'
                ) {
                  return;
                }
                legacyList.push({
                  id: docSnap.id,
                  name: data.name || 'টিউটোরিয়াল',
                  youtubeId: data.youtubeId || docSnap.id,
                  videoUrl: data.videoUrl || '',
                  platform: data.platform || '',
                  folder: data.folder || 'সাধারণ',
                  description: data.description || '',
                  createdAt: data.createdAt || '',
                  hiddenForUsers: Boolean(data.hiddenForUsers),
                });
              });
              if (legacyList.length > 0) {
                applyVideoList(legacyList);
                return;
              }
            }
          } catch {
            // ignore
          }
        }

        if (list.length > 0) {
          applyVideoList(list);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'videos');
      }
    );
    return () => unsubscribe();
  }, []);

  // Listen to Firestore 'folders' collection in real-time (with legacyDb fallback)
  useEffect(() => {
    const fRef = collection(db, 'folders');
    const q = query(fRef);
    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        if (serverCatalogLocksRef.current.folders) return;
        const fList: FolderItem[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.name && data.name !== 'তারানাথ তান্ত্রিক' && docSnap.id !== 'তারানাথ_তান্ত্রিক') {
            fList.push({
              id: docSnap.id,
              name: data.name,
              description: data.description || '',
              hiddenForUsers: Boolean(data.hiddenForUsers),
            });
          }
        });
        if (fList.length <= 1 && legacyDb) {
          try {
            const legacySnap = await getDocs(collection(legacyDb, 'folders'));
            if (legacySnap.size > fList.length && !serverCatalogLocksRef.current.folders) {
              const legacyFolders: FolderItem[] = [];
              legacySnap.forEach((docSnap) => {
                const data = docSnap.data();
                if (data.name && data.name !== 'তারানাথ তান্ত্রিক' && docSnap.id !== 'তারানাথ_তান্ত্রিক') {
                  legacyFolders.push({
                    id: docSnap.id,
                    name: data.name,
                    description: data.description || '',
                    hiddenForUsers: Boolean(data.hiddenForUsers),
                  });
                }
              });
              if (legacyFolders.length > 0) {
                setFolders(legacyFolders);
                try {
                  localStorage.setItem('raj_tutorial_folders_v2', JSON.stringify(legacyFolders));
                } catch {
                  // ignore
                }
                return;
              }
            }
          } catch {
            // ignore
          }
        }
        if (fList.length > 0) {
          setFolders(fList);
          try {
            localStorage.setItem('raj_tutorial_folders_v2', JSON.stringify(fList));
          } catch {
            // ignore
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'folders');
      }
    );
    return () => unsubscribe();
  }, []);

  // Listen to Firestore 'books' collection in real-time (with legacyDb fallback)
  useEffect(() => {
    const bRef = collection(db, 'books');
    const q = query(bRef);
    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        if (serverCatalogLocksRef.current.books) return;
        if (!snapshot.empty) {
          const bList: TutorialBook[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const safeFolder = data.folder === 'শাহানী রাজীব' ? 'ম্যাজিক বই' : (data.folder || 'সাধারণ');
            const candidate: TutorialBook = {
              id: docSnap.id,
              name: data.name || 'বই',
              author: data.author || '',
              url: data.url || '',
              coverImage: data.coverImage || '',
              folder: safeFolder,
              description: data.description || '',
              createdAt: data.createdAt || '',
            };
            if (!isRemovedBook(candidate)) {
              bList.push(candidate);
            }
          });
          setBooks(bList);
          try {
            localStorage.setItem('raj_tutorial_books_v3', JSON.stringify(bList));
          } catch {
            // ignore
          }
        } else if (legacyDb) {
          try {
            const legacySnap = await getDocs(collection(legacyDb, 'books'));
            if (!legacySnap.empty && !serverCatalogLocksRef.current.books) {
              const bList: TutorialBook[] = [];
              legacySnap.forEach((docSnap) => {
                const data = docSnap.data();
                const safeFolder = data.folder === 'শাহানী রাজীব' ? 'ম্যাজিক বই' : (data.folder || 'সাধারণ');
                const candidate: TutorialBook = {
                  id: docSnap.id,
                  name: data.name || 'বই',
                  author: data.author || '',
                  url: data.url || '',
                  coverImage: data.coverImage || '',
                  folder: safeFolder,
                  description: data.description || '',
                  createdAt: data.createdAt || '',
                };
                if (!isRemovedBook(candidate)) {
                  bList.push(candidate);
                }
              });
              if (bList.length > 0) {
                setBooks(bList);
                try {
                  localStorage.setItem('raj_tutorial_books_v3', JSON.stringify(bList));
                } catch {
                  // ignore
                }
                return;
              }
            }
          } catch {
            // ignore
          }
        } else if (adminAuth.currentUser) {
          // Auto-seed books to Firestore if collection is empty
          try {
            for (const b of initialDefaultBooks) {
              await setDoc(doc(db, 'books', b.id), {
                name: b.name,
                author: b.author || '',
                url: b.url,
                coverImage: b.coverImage || '',
                folder: b.folder,
                description: b.description || '',
                createdAt: b.createdAt || '',
              });
            }
          } catch {
            // ignore
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'books');
      }
    );
    return () => unsubscribe();
  }, []);

  // Listen to Firestore 'book_folders' collection in real-time
  useEffect(() => {
    const bfRef = collection(db, 'book_folders');
    const q = query(bfRef);
    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        if (serverCatalogLocksRef.current.book_folders) return;
        if (!snapshot.empty) {
          const bfList: FolderItem[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (
              data.name &&
              data.name !== 'শাহানী রাজীব' &&
              docSnap.id !== 'শাহানী_রাজীব_বই' &&
              docSnap.id !== 'শাহানী_রাজীব'
            ) {
              bfList.push({
                id: docSnap.id,
                name: data.name,
                description: data.description || '',
              });
            }
          });
          setBookFolders(bfList);
          try {
            localStorage.setItem('raj_tutorial_book_folders_v3', JSON.stringify(bfList));
          } catch {
            // ignore
          }
        } else if (adminAuth.currentUser) {
          // Auto-seed book folders if empty
          try {
            for (const bf of initialDefaultBookFolders) {
              await setDoc(doc(db, 'book_folders', bf.id), {
                name: bf.name,
                description: bf.description || '',
              });
            }
          } catch {
            // ignore
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'book_folders');
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!adminAuthConfigured) return;
    void resolveCloudAdminRedirectResult().then((redirectUser) => {
      if (redirectUser) {
        void completeCloudAdminSignIn(redirectUser);
      }
    });
    let stopMembership: (() => void) | undefined;
    const unsubscribe = onAuthStateChanged(adminAuth, (user) => {
      stopMembership?.();
      if (!user?.email || !user.emailVerified) {
        setIsCloudAdminConnected(false);
        setCatalogSyncInfo((prev) => ({ ...prev, cloudConnected: false }));
        if (!adminTokenRef.current) {
          setAuthRole('none');
          setLoggedInEmail('');
        }
        return;
      }
      const email = user.email;
      const lowerEmail = email.toLowerCase();
      if (lowerEmail === FIREBASE_OWNER_EMAIL || lowerEmail === OWNER_EMAIL.toLowerCase()) {
        setIsCloudAdminConnected(true);
        setCatalogSyncInfo((prev) => ({ ...prev, cloudConnected: true }));
        if (!adminTokenRef.current) {
          setAuthRole('main_admin');
          setLoggedInEmail(email);
        }
        return;
      }
      stopMembership = onSnapshot(doc(db, 'admin_access', email), (snapshot) => {
        const exists = snapshot.exists();
        setIsCloudAdminConnected(exists);
        setCatalogSyncInfo((prev) => ({ ...prev, cloudConnected: exists }));
        if (!adminTokenRef.current) {
          setAuthRole(exists ? 'co_admin' : 'none');
          setLoggedInEmail(exists ? email : '');
        }
      }, () => {
        setIsCloudAdminConnected(false);
        setCatalogSyncInfo((prev) => ({ ...prev, cloudConnected: false }));
        if (!adminTokenRef.current) {
          setAuthRole('none');
          setLoggedInEmail('');
        }
      });
    });
    return () => {
      stopMembership?.();
      unsubscribe();
    };
  }, []);

  // Auto-migrate local/legacy catalog items to active Cloud Firestore on verified Cloud Admin login
  useEffect(() => {
    if (!isCloudAdminConnected || !adminAuth.currentUser?.emailVerified) return;
    const migrateIfNeeded = async () => {
      try {
        let migrated = false;
        if (!firestoreHomeHasDataRef.current && homeTabOverridesRef.current.length > 0) {
          await writeHomeTabsToFirestore([], homeTabOverridesRef.current);
          migrated = true;
        }
        if (!firestoreTextsHasDataRef.current && siteTextRulesRef.current.length > 0) {
          await writeSiteTextsToFirestore([], siteTextRulesRef.current);
          migrated = true;
        }

        const existingVideos = await getDocs(collection(db, 'videos'));
        if (existingVideos.size <= 2 && videos.length > 2) {
          for (const v of videos) {
            await setDoc(
              doc(db, 'videos', v.id),
              {
                name: v.name.slice(0, 200),
                youtubeId: (v.youtubeId || v.id).slice(0, 2000),
                videoUrl: (v.videoUrl || '').slice(0, 2000),
                platform: (v.platform || '').slice(0, 50),
                folder: (v.folder || 'সাধারণ').slice(0, 100),
                description: (v.description || '').slice(0, 2000),
                createdAt: (v.createdAt || '').slice(0, 100),
                hiddenForUsers: Boolean(v.hiddenForUsers),
              },
              { merge: true }
            );
          }
          migrated = true;
        }

        const existingFolders = await getDocs(collection(db, 'folders'));
        if (existingFolders.size <= 1 && folders.length > 1) {
          for (const f of folders) {
            await setDoc(
              doc(db, 'folders', f.id),
              {
                name: f.name.slice(0, 100),
                description: (f.description || '').slice(0, 2000),
                hiddenForUsers: Boolean(f.hiddenForUsers),
              },
              { merge: true }
            );
          }
          migrated = true;
        }

        const existingBooks = await getDocs(collection(db, 'books'));
        if (existingBooks.empty && books.length > 0) {
          for (const b of books) {
            await setDoc(
              doc(db, 'books', b.id),
              {
                name: b.name.slice(0, 250),
                author: (b.author || '').slice(0, 200),
                url: b.url.slice(0, 2000),
                coverImage: (b.coverImage || '').slice(0, 2000),
                folder: (b.folder || 'সাধারণ').slice(0, 100),
                description: (b.description || '').slice(0, 2000),
                createdAt: (b.createdAt || '').slice(0, 100),
              },
              { merge: true }
            );
          }
          migrated = true;
        }

        const existingContacts = await getDocs(collection(db, 'contacts'));
        if (existingContacts.size <= 2 && contacts.length > 2) {
          for (const c of contacts) {
            await setDoc(
              doc(db, 'contacts', c.id),
              {
                name: (c.name || 'ম্যাজিসিয়ান').slice(0, 200),
                photo: (c.photo || '').slice(0, 1000),
                phone: (c.phone || '').slice(0, 100),
                email: (c.email || '').slice(0, 200),
                facebook: (c.facebook || '').slice(0, 1000),
                youtube: (c.youtube || '').slice(0, 1000),
                website: (c.website || '').slice(0, 1000),
                otherInfo: (c.otherInfo || '').slice(0, 3000),
                createdAt: (c.createdAt || '').slice(0, 100),
              },
              { merge: true }
            );
          }
          migrated = true;
        }

        if (migrated) {
          const timeLabel = new Date().toLocaleTimeString('bn-BD', {
            hour: '2-digit',
            minute: '2-digit',
          });
          setCatalogSyncInfo({ status: 'synced', cloudConnected: true, lastSyncedAt: timeLabel });
        }
      } catch {
        // ignore; user can retry via manual sync
      }
    };
    void migrateIfNeeded();
  }, [isCloudAdminConnected]);

  useEffect(() => {
    if (!isMainAdmin) {
      setCoAdmins([]);
      return;
    }
    if (adminToken) {
      fetch('/api/admin/co-admins', {
        headers: { Authorization: `Bearer ${adminToken}` },
        cache: 'no-store',
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (Array.isArray(data?.coAdmins)) {
            setCoAdmins(data.coAdmins);
          }
        })
        .catch(() => {});
      return;
    }
    return onSnapshot(collection(db, 'admin_access'), (snapshot) => {
      setCoAdmins(snapshot.docs.map((entry) => ({
        id: entry.id,
        email: entry.id,
        note: entry.data().note || '',
        createdAt: entry.data().createdAt || '',
      })));
    }, (error) => handleFirestoreError(error, OperationType.GET, 'admin_access'));
  }, [isMainAdmin, adminToken]);

  // Seed default items ONLY when Firestore Admin is signed in & collections are empty
  useEffect(() => {
    if (!isMainAdmin || !adminAuth.currentUser) return;
    const seedIfNeeded = async () => {
      try {
        const vRef = collection(db, 'videos');
        const fRef = collection(db, 'folders');
        const bRef = collection(db, 'books');
        const bfRef = collection(db, 'book_folders');

        const fSnap = await getDocs(fRef);
        if (fSnap.empty) {
          for (const f of initialDefaultFolders) {
            const safeId = f.name.replace(/[^a-zA-Z0-9_\u0980-\u09FF-]/g, '_');
            await setDoc(doc(fRef, safeId), { name: f.name, description: f.description || '' }, { merge: true });
          }
        }
        const vSnap = await getDocs(vRef);
        if (vSnap.empty) {
          for (const v of initialDefaultVideos) {
            await setDoc(
              doc(vRef, v.id),
              { name: v.name, youtubeId: v.youtubeId, folder: v.folder },
              { merge: true }
            );
          }
        }
        const bfSnap = await getDocs(bfRef);
        if (bfSnap.empty) {
          for (const bf of initialDefaultBookFolders) {
            const safeId = bf.name.replace(/[^a-zA-Z0-9_\u0980-\u09FF-]/g, '_');
            await setDoc(doc(bfRef, safeId), { name: bf.name, description: bf.description || '' }, { merge: true });
          }
        }
        const bSnap = await getDocs(bRef);
        if (bSnap.empty) {
          for (const b of initialDefaultBooks) {
            await setDoc(
              doc(bRef, b.id),
              { name: b.name, author: b.author || '', url: b.url, folder: b.folder, description: b.description || '' },
              { merge: true }
            );
          }
        }
      } catch (err) {
        console.warn('Seeding notice:', err);
      }
    };
    seedIfNeeded();
  }, [isMainAdmin]);

  const hiddenFolderNamesSet = useMemo(() => {
    const s = new Set<string>();
    folders.forEach((f) => {
      if (f.hiddenForUsers && f.name) {
        s.add(f.name);
      }
    });
    return s;
  }, [folders]);

  // Load device-local videos ONLY when admin is logged in on this device; clear & revoke immediately otherwise
  useEffect(() => {
    let cancelled = false;

    const revokeActiveDeviceVideoUrl = () => {
      if (activeDeviceVideoUrlRef.current) {
        try {
          URL.revokeObjectURL(activeDeviceVideoUrlRef.current);
        } catch {
          // ignore
        }
        activeDeviceVideoUrlRef.current = null;
      }
      setActiveDeviceVideoUrl('');
    };

    if (!effectiveAdminPrivilege) {
      revokeActiveDeviceVideoUrl();
      setDeviceVideos([]);
      setActiveDeviceVideoId(null);
      return;
    }

    (async () => {
      try {
        const metasRaw = await listDeviceVideoMetas();
        if (cancelled) return;
        const metas: DeviceVideoMeta[] = metasRaw.map((m) => ({
          ...m,
          blobUrl: '',
        }));
        setDeviceVideos(metas);
      } catch {
        if (!cancelled) {
          setDeviceVideos([]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [effectiveAdminPrivilege]);

  // Load ONLY the single currently selected device video Blob into memory on demand
  useEffect(() => {
    let cancelled = false;
    const revokePrevious = () => {
      if (activeDeviceVideoUrlRef.current) {
        try {
          URL.revokeObjectURL(activeDeviceVideoUrlRef.current);
        } catch {
          // ignore
        }
        activeDeviceVideoUrlRef.current = null;
      }
    };

    if (!effectiveAdminPrivilege || !activeDeviceVideoId) {
      revokePrevious();
      setActiveDeviceVideoUrl('');
      setActiveDeviceVideoLoading(false);
      return;
    }

    revokePrevious();
    setActiveDeviceVideoUrl('');
    setActiveDeviceVideoLoading(true);

    (async () => {
      try {
        const blob = await getDeviceVideoBlob(activeDeviceVideoId);
        if (cancelled) return;
        if (!blob) {
          setActiveDeviceVideoUrl('');
          return;
        }
        const blobUrl = URL.createObjectURL(blob);
        activeDeviceVideoUrlRef.current = blobUrl;
        setActiveDeviceVideoUrl(blobUrl);
      } catch {
        if (!cancelled) setActiveDeviceVideoUrl('');
      } finally {
        if (!cancelled) setActiveDeviceVideoLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [effectiveAdminPrivilege, activeDeviceVideoId]);

  useEffect(() => {
    return () => {
      if (activeDeviceVideoUrlRef.current) {
        try {
          URL.revokeObjectURL(activeDeviceVideoUrlRef.current);
        } catch {
          // ignore
        }
        activeDeviceVideoUrlRef.current = null;
      }
    };
  }, []);

  const deviceVideoTracks = useMemo<TutorialVideo[]>(() => {
    if (!effectiveAdminPrivilege) return [];
    return deviceVideos.map((dv) => ({
      id: dv.id,
      name: dv.name,
      youtubeId: dv.id,
      videoUrl: dv.id === activeDeviceVideoId ? activeDeviceVideoUrl : '',
      platform: 'device',
      folder: dv.folder || 'সাধারণ',
      description: dv.description || '',
      createdAt: new Date(dv.createdAt).toISOString(),
      isDeviceVideo: true,
      deviceMimeType: dv.mimeType,
      deviceSize: dv.size,
      thumbnailDataUrl: dv.thumbnailDataUrl,
    }));
  }, [effectiveAdminPrivilege, deviceVideos, activeDeviceVideoId, activeDeviceVideoUrl]);

  // Folder names lists
  const allVideoFolders = useMemo(() => {
    const set = new Set<string>();
    videos.forEach((t) => {
      if (t.folder) set.add(t.folder);
    });
    if (effectiveAdminPrivilege) {
      deviceVideoTracks.forEach((t) => {
        if (t.folder) set.add(t.folder);
      });
    }
    folders.forEach((f) => {
      if (f.name) set.add(f.name);
    });
    return Array.from(set);
  }, [videos, folders, effectiveAdminPrivilege, deviceVideoTracks]);

  const visibleVideoFolders = useMemo(() => {
    if (effectiveAdminPrivilege) return allVideoFolders;
    return allVideoFolders.filter((name) => !hiddenFolderNamesSet.has(name));
  }, [allVideoFolders, effectiveAdminPrivilege, hiddenFolderNamesSet]);

  const visibleVideos = useMemo(() => {
    if (effectiveAdminPrivilege) return [...deviceVideoTracks, ...videos];
    return videos.filter(
      (v) => !v.hiddenForUsers && !hiddenFolderNamesSet.has(v.folder || 'সাধারণ')
    );
  }, [videos, effectiveAdminPrivilege, hiddenFolderNamesSet, deviceVideoTracks]);

  // Load device-local PDFs ONLY when admin is logged in on this device; clear & revoke immediately otherwise
  useEffect(() => {
    let cancelled = false;

    const revokeAllDevicePdfUrls = () => {
      if (activeDevicePdfUrlRef.current) {
        try {
          URL.revokeObjectURL(activeDevicePdfUrlRef.current);
        } catch {
          // ignore
        }
        activeDevicePdfUrlRef.current = null;
      }
      setActiveDevicePdfBlob(null);
      setActiveDevicePdfUrl('');
    };

    if (!effectiveAdminPrivilege) {
      revokeAllDevicePdfUrls();
      setDevicePdfs([]);
      setActiveDevicePdfId(null);
      return;
    }

    (async () => {
      try {
        const metasRaw = await listDevicePdfMetas();
        if (cancelled) return;
        const metas: DevicePdfMeta[] = metasRaw.map((m) => ({
          ...m,
          blobUrl: '',
        }));
        setDevicePdfs(metas);
      } catch {
        if (!cancelled) {
          setDevicePdfs([]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [effectiveAdminPrivilege]);

  // Load ONLY the single currently selected device PDF Blob into memory while viewing the Books tab
  useEffect(() => {
    let cancelled = false;
    const revokePrevious = () => {
      if (activeDevicePdfUrlRef.current) {
        try {
          URL.revokeObjectURL(activeDevicePdfUrlRef.current);
        } catch {
          // ignore
        }
        activeDevicePdfUrlRef.current = null;
      }
    };

    if (!effectiveAdminPrivilege || !activeDevicePdfId || activeTab !== 'books') {
      revokePrevious();
      setActiveDevicePdfBlob(null);
      setActiveDevicePdfUrl('');
      setActiveDevicePdfLoading(false);
      return;
    }

    revokePrevious();
    setActiveDevicePdfBlob(null);
    setActiveDevicePdfUrl('');
    setActiveDevicePdfLoading(true);

    (async () => {
      try {
        const blob = await getDevicePdfBlob(activeDevicePdfId);
        if (cancelled) return;
        if (!blob) {
          setActiveDevicePdfBlob(null);
          setActiveDevicePdfUrl('');
          return;
        }
        const blobUrl = URL.createObjectURL(blob);
        activeDevicePdfUrlRef.current = blobUrl;
        setActiveDevicePdfBlob(blob);
        setActiveDevicePdfUrl(blobUrl);
      } catch {
        if (!cancelled) {
          setActiveDevicePdfBlob(null);
          setActiveDevicePdfUrl('');
        }
      } finally {
        if (!cancelled) setActiveDevicePdfLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [effectiveAdminPrivilege, activeDevicePdfId, activeTab]);

  // Lazily backfill missing PDF covers ONLY when the Books tab is open, one blob at a time
  const backfillingPdfCoverIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!effectiveAdminPrivilege || activeTab !== 'books') return;
    const missing = devicePdfs.filter(
      (dp) => !dp.coverDataUrl && !backfillingPdfCoverIdsRef.current.has(dp.id)
    );
    if (missing.length === 0) return;

    let cancelled = false;
    (async () => {
      for (const item of missing) {
        if (cancelled) break;
        backfillingPdfCoverIdsRef.current.add(item.id);
        try {
          const blob = await getDevicePdfBlob(item.id);
          if (cancelled || !blob) continue;
          const coverDataUrl = await renderPdfCoverDataUrl(blob);
          if (cancelled || !coverDataUrl) continue;
          await updateDevicePdfCover(item.id, coverDataUrl).catch(() => {});
          setDevicePdfs((prev) =>
            prev.map((dp) => (dp.id === item.id ? { ...dp, coverDataUrl } : dp))
          );
        } catch {
          // ignore individual cover errors
        }
        await new Promise((r) => setTimeout(r, 80));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [effectiveAdminPrivilege, activeTab, devicePdfs]);

  useEffect(() => {
    return () => {
      if (activeDevicePdfUrlRef.current) {
        try {
          URL.revokeObjectURL(activeDevicePdfUrlRef.current);
        } catch {
          // ignore
        }
        activeDevicePdfUrlRef.current = null;
      }
    };
  }, []);

  const devicePdfBooks = useMemo<TutorialBook[]>(() => {
    if (!effectiveAdminPrivilege) return [];
    return devicePdfs.map((dp) => ({
      id: dp.id,
      name: dp.name,
      author: dp.author || '',
      url: dp.blobUrl,
      coverImage: dp.coverDataUrl || '',
      folder: dp.folder || 'ম্যাজিক বই',
      description: dp.description || '',
      createdAt: new Date(dp.createdAt).toLocaleDateString('bn-BD'),
      isDevicePdf: true,
      deviceMimeType: dp.mimeType,
      deviceSize: dp.size,
    }));
  }, [effectiveAdminPrivilege, devicePdfs]);

  const allBookFolders = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.folder && b.folder !== 'শাহানী রাজীব') set.add(b.folder);
    });
    if (effectiveAdminPrivilege) {
      devicePdfBooks.forEach((b) => {
        if (b.folder && b.folder !== 'শাহানী রাজীব') set.add(b.folder);
      });
    }
    bookFolders.forEach((bf) => {
      if (bf.name && bf.name !== 'শাহানী রাজীব') set.add(bf.name);
    });
    return Array.from(set);
  }, [books, bookFolders, effectiveAdminPrivilege, devicePdfBooks]);

  const visibleBooks = useMemo(() => {
    if (effectiveAdminPrivilege) return [...devicePdfBooks, ...books];
    return books;
  }, [books, effectiveAdminPrivilege, devicePdfBooks]);

  function extractYoutubeId(urlOrId: string) {
    return extractYoutubeIdFromUrl(urlOrId);
  }

  const isGoogleDriveTrack = (track: TutorialVideo | null | undefined): boolean => {
    if (!track) return false;
    const videoInput = track.videoUrl || track.youtubeId || '';
    const p = track.platform || detectVideoPlatform(videoInput);
    if (p === 'drive') return true;
    const isSocialOrYt = /youtube\.com|youtu\.be|facebook\.com|fb\.watch|fb\.com/i.test(videoInput);
    return !isSocialOrYt && p !== 'youtube' && Boolean(extractDriveId(videoInput));
  };

  const getTrackDriveThumbnailUrl = (track: TutorialVideo | null | undefined): string => {
    if (!track) return '';
    const videoInput = track.videoUrl || track.youtubeId || '';
    const driveId = extractDriveId(videoInput);
    return driveId ? `https://drive.google.com/thumbnail?id=${driveId}&sz=w1000` : '';
  };

  const currentTrack = useMemo(() => {
    if (effectiveAdminPrivilege && activeDeviceVideoId) {
      const foundDevice = deviceVideoTracks.find((dv) => dv.id === activeDeviceVideoId);
      if (foundDevice) return foundDevice;
    }
    const candidate = videos[currentIndex] || null;
    if (
      !effectiveAdminPrivilege &&
      candidate &&
      (candidate.hiddenForUsers || hiddenFolderNamesSet.has(candidate.folder || 'সাধারণ'))
    ) {
      return visibleVideos[0] || null;
    }
    return candidate;
  }, [videos, currentIndex, effectiveAdminPrivilege, hiddenFolderNamesSet, visibleVideos, activeDeviceVideoId, deviceVideoTracks]);

  useEffect(() => {
    if (
      !effectiveAdminPrivilege &&
      currentFilter !== 'all' &&
      (hiddenFolderNamesSet.has(currentFilter) || !visibleVideoFolders.includes(currentFilter))
    ) {
      setCurrentFilter('all');
    }
  }, [effectiveAdminPrivilege, currentFilter, hiddenFolderNamesSet, visibleVideoFolders]);

  useEffect(() => {
    if (
      !effectiveAdminPrivilege &&
      currentBookFilter !== 'all' &&
      !allBookFolders.includes(currentBookFilter)
    ) {
      setCurrentBookFilter('all');
    }
  }, [effectiveAdminPrivilege, currentBookFilter, allBookFolders]);

  useEffect(() => {
    currentVideoIdRef.current = currentTrack?.id || null;
  }, [currentTrack?.id]);
  const currentBook = useMemo(() => {
    if (effectiveAdminPrivilege && activeDevicePdfId) {
      const foundDevice = devicePdfBooks.find((dp) => dp.id === activeDevicePdfId);
      if (foundDevice) return foundDevice;
    }
    return books[currentBookIndex] || null;
  }, [books, currentBookIndex, effectiveAdminPrivilege, activeDevicePdfId, devicePdfBooks]);

  const loadAndPlayTrack = (index: number, autoPlay: boolean = true) => {
    if (videos.length === 0) return;
    const target = videos[index];
    if (
      !effectiveAdminPrivilege &&
      target &&
      (target.hiddenForUsers || hiddenFolderNamesSet.has(target.folder || 'সাধারণ'))
    ) {
      return;
    }
    setActiveDeviceVideoId(null);
    setCurrentIndex(index);
    if (isGoogleDriveTrack(target) && !effectiveAdminPrivilege) {
      setIsPlaying(false);
      return;
    }
    setIsPlaying(autoPlay);
  };

  const loadAndPlayDeviceTrack = (deviceId: string, autoPlay: boolean = true) => {
    if (!effectiveAdminPrivilege) return;
    const exists = deviceVideoTracks.some((dv) => dv.id === deviceId);
    if (!exists) return;
    setActiveDeviceVideoId(deviceId);
    setIsPlaying(autoPlay);
  };

  const commitStagedDeviceVideos = async (stagedItems: StagedDeviceItem[]) => {
    if (!effectiveAdminPrivilege || stagedItems.length === 0) return;

    const existingKeys = new Set(
      deviceVideos.map(
        (dv) => `${dv.folder.trim().toLowerCase()}||${dv.name.trim().toLowerCase()}||${dv.size}`
      )
    );

    const toImport: Array<{ file: File; folder: string; name: string }> = [];
    let skippedCount = 0;

    for (const item of stagedItems) {
      const dedupeKey = `${item.folder.trim().toLowerCase()}||${item.name.trim().toLowerCase()}||${item.file.size}`;
      if (existingKeys.has(dedupeKey)) {
        skippedCount += 1;
        continue;
      }
      existingKeys.add(dedupeKey);
      toImport.push({ file: item.file, folder: item.folder, name: item.name });
    }

    if (toImport.length === 0) {
      showToast('নির্বাচিত সব ভিডিও ইতিমধ্যেই এই ডিভাইসে যোগ করা আছে।');
      setBatchImportModalKind(null);
      return;
    }

    setIsSavingDeviceVideo(true);
    setDeviceFolderImportProgress({
      current: 0,
      total: toImport.length,
      folderName: toImport[0].folder,
    });

    try {
      const baseTime = Date.now();
      const records: DeviceVideoRecord[] = [];
      for (let i = 0; i < toImport.length; i++) {
        const entry = toImport[i];
        setDeviceFolderImportProgress({
          current: i + 1,
          total: toImport.length,
          folderName: entry.folder,
        });
        const thumbnailDataUrl = await captureVideoThumbnail(entry.file);
        const id = `dev_${baseTime.toString(36)}_${i}_${Math.random().toString(36).substring(2, 7)}`;
        records.push({
          id,
          name: entry.name,
          folder: entry.folder,
          description: '',
          mimeType: entry.file.type || 'video/mp4',
          size: entry.file.size,
          thumbnailDataUrl,
          createdAt: baseTime + (toImport.length - i),
          blob: entry.file,
        });
      }

      await saveDeviceVideosBatch(records);

      const newMetas: DeviceVideoMeta[] = records.map((rec) => ({
        id: rec.id,
        name: rec.name,
        folder: rec.folder,
        description: rec.description || '',
        mimeType: rec.mimeType,
        size: rec.size,
        thumbnailDataUrl: rec.thumbnailDataUrl || '',
        createdAt: rec.createdAt,
        blobUrl: '',
      }));

      setDeviceVideos((prev) => [...newMetas, ...prev]);

      const uniqueFolders = Array.from(new Set(newMetas.map((m) => m.folder)));
      const firstMeta = newMetas[0];
      if (firstMeta) {
        setCurrentFilter(uniqueFolders.length === 1 ? uniqueFolders[0] : 'all');
        setActiveDeviceVideoId(firstMeta.id);
        currentVideoIdRef.current = firstMeta.id;
        setIsPlaying(false);
      }

      const folderLabel =
        uniqueFolders.length === 1 ? `“${uniqueFolders[0]}”` : `${uniqueFolders.length}টি ফোল্ডারে`;
      const skipNote = skippedCount > 0 ? ` (${skippedCount}টি ডুপ্লিকেট বাদ)` : '';
      showToast(`${folderLabel} ${newMetas.length}টি ভিডিও যোগ হয়েছে — শুধু এই ডিভাইসে সংরক্ষিত!${skipNote}`);
      setBatchImportModalKind(null);
      setIsAddTrackModalOpen(false);
    } catch {
      showToast('ফোল্ডারের ভিডিও সংরক্ষণ করতে সমস্যা হয়েছে! ডিভাইসে পর্যাপ্ত স্টোরেজ আছে কি না দেখুন।');
    } finally {
      setIsSavingDeviceVideo(false);
      setDeviceFolderImportProgress(null);
    }
  };

  const handleImportDeviceFolder = async (fileList: FileList | null) => {
    if (!effectiveAdminPrivilege || !fileList || fileList.length === 0) return;

    const filesArray = Array.from(fileList).filter(isSupportedVideoFile);
    if (filesArray.length === 0) {
      if (deviceFolderInputRef.current) deviceFolderInputRef.current.value = '';
      showToast('নির্বাচিত ফোল্ডারে কোনো ভিডিও ফাইল পাওয়া যায়নি।');
      return;
    }

    filesArray.sort((a, b) => {
      const pathA = (a as File & { webkitRelativePath?: string }).webkitRelativePath || a.name;
      const pathB = (b as File & { webkitRelativePath?: string }).webkitRelativePath || b.name;
      return pathA.localeCompare(pathB, undefined, { numeric: true, sensitivity: 'base' });
    });

    const staged: StagedDeviceItem[] = filesArray.map((file, idx) => ({
      id: `fld_${Date.now().toString(36)}_${idx}`,
      file,
      folder: extractFolderNameFromFile(file, 'ডিভাইস ফোল্ডার'),
      name: (stripFileExtension(file.name) || 'ডিভাইস ভিডিও').slice(0, 200),
      sourceLabel: file.name,
    }));

    if (deviceFolderInputRef.current) deviceFolderInputRef.current.value = '';
    await commitStagedDeviceVideos(staged);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const normalizedEmail = loginEmail.trim().toLowerCase();
    if (!normalizedEmail || !loginPassword) {
      setLoginError('ইমেইল এবং পাসওয়ার্ড দিন।');
      return;
    }

    if (adminStatus.needsSetup) {
      if (loginPassword.length < 6) {
        setLoginError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
        return;
      }
      if (loginPassword !== setupConfirmPassword) {
        setLoginError('দুইটি পাসওয়ার্ড মিলছে না। অনুগ্রহ করে একই পাসওয়ার্ড দিন।');
        return;
      }
      setIsSubmittingAuth(true);
      try {
        const res = await fetch('/api/admin/setup', {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedEmail, password: loginPassword }),
        });
        const contentType = res.headers.get('content-type') || '';
        const isJson = contentType.includes('application/json');
        const data = isJson ? await res.json().catch(() => ({})) : {};
        if (!res.ok || !data?.token) {
          if (res.status === 404 || !isJson) {
            setLoginError(
              `এই হোস্টিংয়ে পাসওয়ার্ড লগইন সার্ভার সক্রিয় নেই। উপরের "গুগল দিয়ে অ্যাডমিন লগইন" বাটনে ক্লিক করে (${FIREBASE_OWNER_EMAIL}) দিয়ে লগইন করুন।`
            );
            return;
          }
          setLoginError(data?.error || 'পাসওয়ার্ড সেটআপ করা যায়নি।');
          return;
        }
        setAdminToken(data.token);
        adminTokenRef.current = data.token;
        setAuthRole(data.role === 'co_admin' ? 'co_admin' : 'main_admin');
        setLoggedInEmail(data.email || normalizedEmail);
        setAdminStatus((prev) => ({ ...prev, needsSetup: false }));
        setIsLoginModalOpen(false);
        setLoginPassword('');
        setSetupConfirmPassword('');
        showToast('এডমিন পাসওয়ার্ড সেটআপ ও নিরাপদ লগইন সফল হয়েছে!');
      } catch {
        setLoginError('সার্ভারের সাথে সংযোগ করা যায়নি। আবার চেষ্টা করুন।');
      } finally {
        setIsSubmittingAuth(false);
      }
      return;
    }

    setIsSubmittingAuth(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password: loginPassword }),
      });
      const contentType = res.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      const data = isJson ? await res.json().catch(() => ({})) : {};
      if (res.ok && data?.token) {
        setAdminToken(data.token);
        adminTokenRef.current = data.token;
        setAuthRole(data.role === 'co_admin' ? 'co_admin' : 'main_admin');
        setLoggedInEmail(data.email || normalizedEmail);
        setIsLoginModalOpen(false);
        setLoginPassword('');
        showToast('নিরাপদ এডমিন লগইন সফল হয়েছে।');
        return;
      }
      if (data?.needsSetup) {
        setAdminStatus((prev) => ({ ...prev, needsSetup: true }));
        setSetupConfirmPassword('');
        setLoginError(
          'সার্ভারে এখনো এডমিন পাসওয়ার্ড সেট করা হয়নি। নিচে "পাসওয়ার্ড নিশ্চিত করুন" ঘরে একই পাসওয়ার্ড দিয়ে "সেটআপ ও লগইন" চাপুন অথবা উপরের গুগল বাটন দিয়ে লগইন করুন।'
        );
        return;
      }
      if (adminAuthConfigured) {
        try {
          const { user } = await signInWithEmailAndPassword(adminAuth, normalizedEmail, loginPassword);
          const lower = (user.email || '').toLowerCase();
          if (user.email && user.emailVerified &&
              (lower === FIREBASE_OWNER_EMAIL || lower === OWNER_EMAIL.toLowerCase() || (await getDocFromServer(doc(db, 'admin_access', user.email))).exists())) {
            setIsLoginModalOpen(false);
            setLoginPassword('');
            showToast('নিরাপদ এডমিন লগইন সফল হয়েছে।');
            return;
          }
          await signOut(adminAuth).catch(() => {});
        } catch {
          // ignore fallback error and show server error message
        }
      }
      if (res.status === 404 || !isJson) {
        setLoginError(
          `এই হোস্টিংয়ে পাসওয়ার্ড লগইন সার্ভার সক্রিয় নেই। উপরের "গুগল দিয়ে অ্যাডমিন লগইন" বাটনে ক্লিক করে (${FIREBASE_OWNER_EMAIL}) দিয়ে লগইন করুন।`
        );
        return;
      }
      setLoginError(data?.error || 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।');
    } catch {
      setLoginError('লগইন যাচাই করা যায়নি। সংযোগ পরীক্ষা করুন।');
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleLogout = () => {
    setConfirmDialog({
      message: 'আপনি কি লগআউট করতে চান?',
      confirmLabel: 'লগআউট',
      onConfirm: async () => {
        try {
          if (adminAuthConfigured) {
            await signOut(adminAuth).catch(() => {});
          }
          setAdminToken(null);
          adminTokenRef.current = null;
          setAuthRole('none');
          setLoggedInEmail('');
          setCoAdmins([]);
          showToast('লগআউট সম্পন্ন হয়েছে।');
        } catch {
          showToast('লগআউট করা যায়নি। আবার চেষ্টা করুন।');
        }
      },
    });
  };

  // Co-Admin Management
  const handleAddCoAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMainAdmin) return;
    const email = newCoAdminEmail.trim().toLowerCase();

    if (!email || email.length > 128 || /[\/\s]/.test(email) || !email.includes('@')) {
      setCoAdminFormError('সঠিক ইমেইল দিন।');
      return;
    }

    if (email === OWNER_EMAIL.toLowerCase()) {
      setCoAdminFormError('মূল এডমিন ইমেইল কো-এডমিন হিসেবে ব্যবহার করা যাবে না!');
      return;
    }

    if (!newCoAdminPassword || newCoAdminPassword.length < 6) {
      setCoAdminFormError('কো-এডমিনের জন্য কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।');
      return;
    }

    try {
      if (adminTokenRef.current) {
        const res = await fetch('/api/admin/co-admins', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminTokenRef.current}`,
          },
          body: JSON.stringify({
            email,
            password: newCoAdminPassword,
            note: newCoAdminNote.trim().slice(0, 200),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.item) {
          setCoAdminFormError(data?.error || 'কো-এডমিন যুক্ত করতে সমস্যা হয়েছে।');
          return;
        }
        setCoAdmins((prev) => {
          const filtered = prev.filter((c) => c.email !== email);
          return [...filtered, data.item];
        });
      } else {
        await setDoc(doc(db, 'admin_access', email), {
          email,
          note: newCoAdminNote.trim().slice(0, 200),
          createdAt: new Date().toLocaleDateString('bn-BD'),
        });
      }

      setNewCoAdminEmail('');
      setNewCoAdminPassword('');
      setNewCoAdminNote('');
      setCoAdminFormError('');
      showToast(`কো-এডমিন (${email}) সফলভাবে যুক্ত হয়েছে!`);
    } catch (error) {
      showToast('কো-এডমিন যুক্ত করতে সমস্যা হয়েছে।');
      handleFirestoreError(error, OperationType.WRITE, 'admin_access');
    }
  };

  const handleDeleteCoAdmin = (id: string, email: string) => {
    if (!isMainAdmin) return;
    setConfirmDialog({
      message: `আপনি কি "${email}" কো-এডমিনের এক্সেস বাতিল করতে চান?`,
      confirmLabel: 'বাতিল করুন',
      onConfirm: async () => {
        try {
          if (adminTokenRef.current) {
            const res = await fetch(`/api/admin/co-admins/${encodeURIComponent(id)}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${adminTokenRef.current}` },
            });
            if (!res.ok) {
              throw new Error('Failed to remove co-admin');
            }
            setCoAdmins((prev) => prev.filter((c) => c.id !== id && c.email !== email));
          } else {
            await deleteDoc(doc(db, 'admin_access', id));
          }
          showToast(`কো-এডমিন (${email}) রিমুভ করা হয়েছে।`);
        } catch (error) {
          showToast('কো-এডমিন রিমুভ করতে সমস্যা হয়েছে।');
          handleFirestoreError(error, OperationType.DELETE, `admin_access/${id}`);
        }
      },
    });
  };

  // Share Current Active Page Link
  const handleShareSite = async () => {
    const TAB_TITLES: Record<ActiveTab, string> = {
      home: 'Midnight Magician — হোম',
      videos: 'Midnight Magician — ভিডিও',
      books: 'Midnight Magician — বই সমগ্র',
      gimmick: 'Midnight Magician — ম্যাজিক গিমিক',
      portfolio: 'Midnight Magician — পোর্টফোলিও',
      budget: 'Midnight Magician — বাজেট প্রোপোজাল',
      bill: 'Midnight Magician — বিল',
      receipt: 'Midnight Magician — মানি রিসিট',
      business: 'Midnight Magician — বিজনেস প্রোপোজাল',
      contacts: 'Midnight Magician — যোগাযোগ',
      drafts: 'Midnight Magician — খসড়া নোট',
    };
    const shareUrlObj = new URL(window.location.href);
    if (!standaloneApp) {
      if (activeTab === 'home') {
        shareUrlObj.searchParams.delete('tab');
      } else {
        shareUrlObj.searchParams.set('tab', activeTab);
      }
    }
    const url = shareUrlObj.toString();
    const pageTitle = standaloneApp
      ? STANDALONE_APP_META[standaloneApp].title
      : TAB_TITLES[activeTab] || 'Midnight Magician';

    if (navigator.share) {
      try {
        await navigator.share({
          title: pageTitle,
          text: `${pageTitle} পেজটি দেখুন`,
          url,
        });
        showToast('পেজ লিংক সফলভাবে শেয়ার করা হয়েছে!');
        return;
      } catch {
        // Fallback
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('এই পেজের লিংক কপি হয়েছে! যেকোনো কাউকে শেয়ার করুন।');
    } catch {
      showToast(`পেজ লিংক: ${url}`);
    }
  };

  // Video Management Handlers
  const handleDeleteTrack = (item: TutorialVideo) => {
    if (!hasAdminPrivilege) return;
    setTrackToDelete(item);
  };

  const confirmDeleteTrack = async () => {
    if (!hasAdminPrivilege || !trackToDelete) return;
    setIsDeletingTrack(true);
    const item = trackToDelete;
    try {
      if (item.isDeviceVideo) {
        await deleteDeviceVideo(item.id);
        setDeviceVideos((prev) => prev.filter((dv) => dv.id !== item.id));
        if (activeDeviceVideoId === item.id) {
          setActiveDeviceVideoId(null);
          currentVideoIdRef.current = videos[currentIndex]?.id || videos[0]?.id || null;
        }
        setTrackToDelete(null);
        showToast('ডিভাইস ভিডিওটি সফলভাবে মুছে ফেলা হয়েছে।');
        return;
      }
      const next = videos.filter((v) => v.id !== item.id);
      await syncCatalogCollection('videos', next, 'raj_tutorial_videos');
      if (adminAuth.currentUser) {
        await deleteDoc(doc(db, 'videos', item.id)).catch(() => {});
      }
      setVideos(next);
      if (currentIndex >= next.length) {
        setCurrentIndex(0);
        currentVideoIdRef.current = next[0]?.id || null;
      } else if (videos[currentIndex]?.id === item.id) {
        currentVideoIdRef.current = next[currentIndex]?.id || next[0]?.id || null;
      }
      setTrackToDelete(null);
      showToast('ভিডিওটি সফলভাবে মুছে ফেলা হয়েছে।');
    } catch {
      showToast('ভিডিও ডিলিট করতে সমস্যা হয়েছে! অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setIsDeletingTrack(false);
    }
  };

  const handleCreateFolder = async () => {
    if (!hasAdminPrivilege) return;
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    try {
      const safeId = trimmed.replace(/[^a-zA-Z0-9_\u0980-\u09FF-]/g, '_');
      const next = [
        ...folders.filter((f) => f.name !== trimmed),
        { id: safeId, name: trimmed, description: newFolderDesc.trim() },
      ];
      await syncCatalogCollection('folders', next, 'raj_tutorial_folders_v2');
      if (adminAuth.currentUser) {
        await setDoc(doc(db, 'folders', safeId), {
          name: trimmed,
          description: newFolderDesc.trim(),
        }).catch(() => {});
      }
      setFolders(next);
      setNewFolderName('');
      setNewFolderDesc('');
      showToast(`"${trimmed}" ক্যাটাগরি তৈরি হয়েছে!`);
    } catch {
      showToast('ফোল্ডার তৈরি করতে সমস্যা হয়েছে।');
    }
  };

  const handleStartEditFolder = (f: FolderItem) => {
    setEditingFolderId(f.id);
    setEditFolderName(f.name);
    setEditFolderDesc(f.description || '');
  };

  const handleToggleFolderVisibility = async (folderInput: FolderItem) => {
    if (!effectiveAdminPrivilege) return;
    const existing = folders.find((f) => f.id === folderInput.id || f.name === folderInput.name);
    const targetFolder: FolderItem = existing || {
      id: folderInput.id || folderInput.name.replace(/[^a-zA-Z0-9_\u0980-\u09FF-]/g, '_'),
      name: folderInput.name,
      description: folderInput.description || '',
      hiddenForUsers: false,
    };
    const nextHidden = !Boolean(targetFolder.hiddenForUsers);
    const nextFolders = existing
      ? folders.map((f) =>
          f.id === existing.id ? { ...f, hiddenForUsers: nextHidden } : f
        )
      : [...folders, { ...targetFolder, hiddenForUsers: nextHidden }];
    try {
      await syncCatalogCollection('folders', nextFolders, 'raj_tutorial_folders_v2');
      if (adminAuth.currentUser) {
        await setDoc(
          doc(db, 'folders', targetFolder.id),
          {
            name: targetFolder.name,
            description: targetFolder.description || '',
            hiddenForUsers: nextHidden,
          },
          { merge: true }
        ).catch(() => {});
      }
      setFolders(nextFolders);
      showToast(
        nextHidden
          ? `"${targetFolder.name}" ফোল্ডারটি ব্যবহারকারীদের জন্য হাইড করা হয়েছে।`
          : `"${targetFolder.name}" ফোল্ডারটি সবার জন্য শো করা হয়েছে।`
      );
    } catch {
      showToast('ফোল্ডারের অবস্থা পরিবর্তন করা যায়নি।');
    }
  };

  const handleToggleTrackVisibility = async (track: TutorialVideo) => {
    if (!effectiveAdminPrivilege || track.isDeviceVideo) return;
    const nextHidden = !Boolean(track.hiddenForUsers);
    const nextVideos = videos.map((v) =>
      v.id === track.id ? { ...v, hiddenForUsers: nextHidden } : v
    );
    try {
      await syncCatalogCollection('videos', nextVideos, 'raj_tutorial_videos');
      if (adminAuth.currentUser) {
        await setDoc(
          doc(db, 'videos', track.id),
          { hiddenForUsers: nextHidden },
          { merge: true }
        ).catch(() => {});
      }
      setVideos(nextVideos);
      showToast(
        nextHidden
          ? `"${track.name}" ভিডিওটি দর্শকদের জন্য হাইড করা হয়েছে।`
          : `"${track.name}" ভিডিওটি সবার জন্য শো করা হয়েছে।`
      );
    } catch {
      showToast('ভিডিওর অবস্থা পরিবর্তন করা যায়নি।');
    }
  };

  const handleSaveEditFolder = async () => {
    if (!hasAdminPrivilege || !editingFolderId) return;
    const name = editFolderName.trim();
    if (!name) return;
    const oldFolder = folders.find((f) => f.id === editingFolderId);
    const oldName = oldFolder?.name;
    try {
      const nextFolders = folders.map((f) =>
        f.id === editingFolderId
          ? { ...f, name, description: editFolderDesc.trim() }
          : f
      );
      await syncCatalogCollection('folders', nextFolders, 'raj_tutorial_folders_v2');
      if (adminAuth.currentUser) {
        await setDoc(
          doc(db, 'folders', editingFolderId),
          { name, description: editFolderDesc.trim() },
          { merge: true }
        ).catch(() => {});
      }
      setFolders(nextFolders);
      if (oldName && oldName !== name) {
        const updatedVideos = videos.map((v) =>
          v.folder === oldName ? { ...v, folder: name } : v
        );
        await syncCatalogCollection('videos', updatedVideos, 'raj_tutorial_videos');
        setVideos(updatedVideos);
        if (adminAuth.currentUser) {
          videos
            .filter((v) => v.folder === oldName)
            .forEach((v) => {
              setDoc(doc(db, 'videos', v.id), { folder: name }, { merge: true }).catch(() => {});
            });
        }
        const affectedDevice = deviceVideos.filter((dv) => dv.folder === oldName);
        if (affectedDevice.length > 0) {
          await Promise.all(
            affectedDevice.map((dv) =>
              updateDeviceVideoMeta(dv.id, {
                name: dv.name,
                folder: name,
                description: dv.description || '',
              }).catch(() => null)
            )
          );
          setDeviceVideos((prev) =>
            prev.map((dv) => (dv.folder === oldName ? { ...dv, folder: name } : dv))
          );
        }
      }
      setEditingFolderId(null);
      showToast(`ফোল্ডার তথ্য আপডেট হয়েছে!`);
    } catch {
      showToast('ফোল্ডার আপডেট করতে সমস্যা হয়েছে।');
    }
  };

  const handleDeleteFolder = (folderItem: FolderItem) => {
    if (!effectiveAdminPrivilege) return;
    const targetName = (folderItem.name || '').trim();
    const cloudInFolder = videos.filter((v) => (v.folder || 'সাধারণ') === targetName);
    const deviceInFolder = deviceVideos.filter((dv) => (dv.folder || 'সাধারণ') === targetName);
    const totalVideosInFolder = cloudInFolder.length + deviceInFolder.length;

    setConfirmDialog({
      message:
        totalVideosInFolder > 0
          ? `"${targetName}" ফোল্ডারটি এবং এর ভেতরের ${totalVideosInFolder}টি ভিডিও স্থায়ীভাবে মুছে ফেলতে চান?`
          : `"${targetName}" ফোল্ডারটি মুছে ফেলতে চান?`,
      confirmLabel: 'মুছে ফেলুন',
      onConfirm: async () => {
        try {
          const nextFolders = folders.filter(
            (f) => f.id !== folderItem.id && f.name !== targetName
          );
          await syncCatalogCollection('folders', nextFolders, 'raj_tutorial_folders_v2');
          if (adminAuth.currentUser) {
            await deleteDoc(doc(db, 'folders', folderItem.id)).catch(() => {});
          }
          setFolders(nextFolders);

          if (cloudInFolder.length > 0) {
            const nextVideos = videos.filter((v) => (v.folder || 'সাধারণ') !== targetName);
            await syncCatalogCollection('videos', nextVideos, 'raj_tutorial_videos');
            if (adminAuth.currentUser) {
              for (const v of cloudInFolder) {
                await deleteDoc(doc(db, 'videos', v.id)).catch(() => {});
              }
            }
            setVideos(nextVideos);
            setCurrentIndex(0);
          }

          if (deviceInFolder.length > 0) {
            const removedIds = new Set(deviceInFolder.map((dv) => dv.id));
            await Promise.all(
              deviceInFolder.map((dv) => deleteDeviceVideo(dv.id).catch(() => {}))
            );
            setDeviceVideos((prev) => prev.filter((dv) => !removedIds.has(dv.id)));
            if (activeDeviceVideoId && removedIds.has(activeDeviceVideoId)) {
              setActiveDeviceVideoId(null);
            }
          }

          if (currentFilter === targetName) {
            setCurrentFilter('all');
          }

          showToast(
            totalVideosInFolder > 0
              ? `"${targetName}" ফোল্ডার ও ${totalVideosInFolder}টি ভিডিও মুছে ফেলা হয়েছে।`
              : `"${targetName}" ফোল্ডার মুছে ফেলা হয়েছে।`
          );
        } catch {
          showToast('ফোল্ডার মুছে ফেলতে সমস্যা হয়েছে।');
        }
      },
    });
  };

  const handleSubmitNewTracks = async () => {
    if (!hasAdminPrivilege) return;
    const folder = (modalSelectedFolder || allVideoFolders[0] || 'সাধারণ').slice(0, 100);
    try {
      if (addMode === 'device') {
        if (!deviceVideoFile) {
          showToast('আপনার ডিভাইস থেকে একটি ভিডিও ফাইল নির্বাচন করুন!');
          return;
        }
        const lowerName = deviceVideoFile.name.toLowerCase();
        const isVideoFile =
          deviceVideoFile.type.startsWith('video/') ||
          /\.(mp4|webm|mov|mkv|m4v|avi|ogg|3gp)$/i.test(lowerName);
        if (!isVideoFile) {
          showToast('অনুগ্রহ করে একটি সঠিক ভিডিও ফাইল নির্বাচন করুন (MP4, WebM, MOV ইত্যাদি)।');
          return;
        }
        setIsSavingDeviceVideo(true);
        try {
          const fallbackTitle = stripFileExtension(deviceVideoFile.name) || 'ডিভাইস ভিডিও';
          const name = (singleTrackName.trim() || fallbackTitle).slice(0, 200);
          const description = singleTrackDesc.trim().slice(0, 2000);
          const id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;
          const createdAt = Date.now();
          const mimeType = deviceVideoFile.type || 'video/mp4';
          const thumbnailDataUrl = await captureVideoThumbnail(deviceVideoFile);
          await saveDeviceVideo({
            id,
            name,
            folder,
            description,
            mimeType,
            size: deviceVideoFile.size,
            thumbnailDataUrl,
            createdAt,
            blob: deviceVideoFile,
          });
          const meta: DeviceVideoMeta = {
            id,
            name,
            folder,
            description,
            mimeType,
            size: deviceVideoFile.size,
            thumbnailDataUrl,
            createdAt,
            blobUrl: '',
          };
          setDeviceVideos((prev) => [meta, ...prev]);
          setActiveDeviceVideoId(id);
          currentVideoIdRef.current = id;
          setIsPlaying(true);
          setSingleTrackName('');
          setSingleTrackDesc('');
          setDeviceVideoFile(null);
          if (deviceFileInputRef.current) {
            deviceFileInputRef.current.value = '';
          }
          setIsAddTrackModalOpen(false);
          showToast('ভিডিওটি শুধু এই ডিভাইসে সংরক্ষিত হয়েছে!');
        } finally {
          setIsSavingDeviceVideo(false);
        }
        return;
      } else if (addMode === 'single') {
        const name = (singleTrackName.trim() || 'নতুন টিউটোরিয়াল').slice(0, 200);
        const url = extractUrlFromInput(singleTrackUrl).slice(0, 2000);
        if (!url) {
          showToast('ভিডিওর লিংক দিন! (ইউটিউব, ফেসবুক বা গুগল ড্রাইভ)');
          return;
        }
        const platform = detectVideoPlatform(url);
        let ytId = url;
        if (platform === 'youtube') {
          ytId = extractYoutubeId(url);
        }
        const docId = (platform === 'youtube' && ytId && ytId.length === 11)
          ? ytId
          : `vid_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;
        const createdAt = new Date().toISOString();

        const newTrack: TutorialVideo = {
          id: docId,
          name,
          youtubeId: ytId,
          videoUrl: url,
          platform,
          folder,
          description: singleTrackDesc.trim().slice(0, 2000),
          createdAt,
        };
        const updated = [newTrack, ...videos.filter((v) => v.id !== docId)];
        await syncCatalogCollection('videos', updated, 'raj_tutorial_videos');
        if (adminAuth.currentUser) {
          await setDoc(doc(db, 'videos', docId), {
            name: newTrack.name,
            youtubeId: newTrack.youtubeId,
            videoUrl: newTrack.videoUrl || '',
            platform: newTrack.platform || 'youtube',
            folder: newTrack.folder,
            description: newTrack.description || '',
            createdAt,
          }).catch(() => {});
        }
        setVideos(updated);
        setActiveDeviceVideoId(null);
        currentVideoIdRef.current = docId;
        setCurrentIndex(0);
        setIsPlaying(true);
        setSingleTrackName('');
        setSingleTrackUrl('');
        setSingleTrackDesc('');
        showToast('নতুন ভিডিও সফলভাবে যোগ হয়েছে!');
      } else {
        const lines = bulkTrackText.split('\n').filter((l) => l.trim().length > 0);
        if (lines.length === 0) {
          showToast('লিংক পেস্ট করুন!');
          return;
        }
        const newItems: TutorialVideo[] = [];
        for (let idx = 0; idx < lines.length; idx++) {
          const line = lines[idx];
          let songName = '';
          let songUrl = line.trim();
          let songDesc = '';
          if (line.includes('|')) {
            const parts = line.split('|');
            songName = parts[0]?.trim() || '';
            songUrl = parts[1]?.trim() || '';
            songDesc = parts[2]?.trim() || '';
          }
          songUrl = extractUrlFromInput(songUrl).slice(0, 2000);
          if (!songUrl) continue;
          const platform = detectVideoPlatform(songUrl);
          let ytId = songUrl;
          if (platform === 'youtube') {
            ytId = extractYoutubeId(songUrl);
          }
          const docId = (platform === 'youtube' && ytId && ytId.length === 11)
            ? ytId
            : `vid_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).substring(2, 6)}`;
          const createdAt = new Date().toISOString();

          const item: TutorialVideo = {
            id: docId,
            name: (songName || `টিউটোরিয়াল ${idx + 1}`).slice(0, 200),
            youtubeId: ytId,
            videoUrl: songUrl,
            platform,
            folder,
            description: songDesc.slice(0, 2000),
            createdAt,
          };
          if (adminAuth.currentUser) {
            await setDoc(doc(db, 'videos', docId), {
              name: item.name,
              youtubeId: item.youtubeId,
              videoUrl: item.videoUrl || '',
              platform: item.platform || 'youtube',
              folder: item.folder,
              description: item.description || '',
              createdAt,
            }).catch(() => {});
          }
          newItems.push(item);
        }
        const updated = [...newItems, ...videos];
        await syncCatalogCollection('videos', updated, 'raj_tutorial_videos');
        setVideos(updated);
        if (newItems[0]) {
          currentVideoIdRef.current = newItems[0].id;
        }
        setCurrentIndex(0);
        setIsPlaying(true);
        setBulkTrackText('');
        showToast(`${newItems.length}টি ভিডিও সফলভাবে যোগ হয়েছে!`);
      }
      setIsAddTrackModalOpen(false);
    } catch {
      showToast('ভিডিও সেভ করতে সমস্যা হয়েছে! অনুগ্রহ করে আবার চেষ্টা করুন।');
    }
  };

  const existingVideoKeysByFolder = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const v of videos) {
      const f = (v.folder || 'সাধারণ').trim();
      let set = map.get(f);
      if (!set) {
        set = new Set<string>();
        map.set(f, set);
      }
      if (v.youtubeId) set.add(v.youtubeId.trim());
      if (v.videoUrl) set.add(v.videoUrl.trim());
      if (v.id) set.add(v.id.trim());
    }
    return map;
  }, [videos]);

  const handleImportExcelVideos = async ({
    folder,
    isNewFolder,
    items,
  }: {
    folder: string;
    isNewFolder: boolean;
    items: ExcelVideoImportItem[];
  }) => {
    if (!effectiveAdminPrivilege || items.length === 0) return;
    const cleanFolder = folder.trim() || 'সাধারণ';

    // Create new folder if requested or missing
    const folderExists =
      folders.some((f) => f.name === cleanFolder) ||
      allVideoFolders.includes(cleanFolder);
    if (isNewFolder || !folderExists) {
      const safeFolderId =
        cleanFolder.replace(/[^a-zA-Z0-9_\u0980-\u09FF-]/g, '_') ||
        `fld_${Date.now().toString(36)}`;
      const nextFolders = [
        ...folders.filter((f) => f.name !== cleanFolder),
        { id: safeFolderId, name: cleanFolder, description: '' },
      ];
      await syncCatalogCollection('folders', nextFolders, 'raj_tutorial_folders_v2');
      if (adminAuth.currentUser) {
        await setDoc(doc(db, 'folders', safeFolderId), {
          name: cleanFolder,
          description: '',
        }).catch(() => {});
      }
      setFolders(nextFolders);
    }

    const usedIds = new Set(videos.map((v) => v.id));
    const newItems: TutorialVideo[] = [];
    const nowMs = Date.now();

    for (let idx = 0; idx < items.length; idx++) {
      const raw = items[idx];
      const safeUrl = raw.url.trim().slice(0, 2000);
      if (!safeUrl) continue;
      const platform = raw.platform;
      const ytId = platform === 'youtube' ? extractYoutubeId(raw.youtubeId || safeUrl) : safeUrl;
      let docId =
        platform === 'youtube' && /^[a-zA-Z0-9_-]{11}$/.test(ytId)
          ? ytId
          : `vid_${nowMs.toString(36)}_${idx}_${Math.random().toString(36).substring(2, 6)}`;
      if (usedIds.has(docId)) {
        docId = `${docId}_${nowMs.toString(36)}_${idx}`;
      }
      usedIds.add(docId);

      const createdAt = new Date(nowMs - idx).toISOString();
      const item: TutorialVideo = {
        id: docId,
        name: (raw.name.trim() || `টিউটোরিয়াল ${idx + 1}`).slice(0, 200),
        youtubeId: ytId,
        videoUrl: safeUrl,
        platform,
        folder: cleanFolder,
        description: '',
        createdAt,
      };
      newItems.push(item);
    }

    if (newItems.length === 0) {
      throw new Error('যোগ করার মতো কোনো বৈধ ভিডিও পাওয়া যায়নি।');
    }

    const updated = [...newItems, ...videos];
    await syncCatalogCollection('videos', updated, 'raj_tutorial_videos');
    if (adminAuth.currentUser) {
      for (const item of newItems) {
        await setDoc(doc(db, 'videos', item.id), {
          name: item.name,
          youtubeId: item.youtubeId,
          videoUrl: item.videoUrl || '',
          platform: item.platform || 'youtube',
          folder: item.folder,
          description: item.description || '',
          createdAt: item.createdAt || new Date().toISOString(),
        }).catch(() => {});
      }
    }

    setVideos(updated);
    setActiveDeviceVideoId(null);
    setCurrentFilter(cleanFolder);
    currentVideoIdRef.current = newItems[0].id;
    setCurrentIndex(0);
    setIsPlaying(false);
    showToast(`“${cleanFolder}” ফোল্ডারে ${newItems.length}টি ভিডিও সফলভাবে যোগ হয়েছে!`);
  };

  const openEditModal = (track: TutorialVideo) => {
    if (!hasAdminPrivilege) return;
    setEditTrackId(track.id);
    setEditTrackIsDevice(Boolean(track.isDeviceVideo));
    setEditTrackName(track.name || '');
    setEditTrackUrl(track.isDeviceVideo ? '' : track.videoUrl || track.youtubeId || '');
    setEditTrackFolder(track.folder || 'সাধারণ');
    setEditTrackDesc(track.description || '');
    setIsEditModalOpen(true);
  };

  const handleSaveEditedTrack = async () => {
    if (!hasAdminPrivilege || !editTrackId) return;
    const name = editTrackName.trim().slice(0, 200);
    if (!name) {
      showToast('ভিডিওর নাম দিন!');
      return;
    }
    const desc = editTrackDesc.trim().slice(0, 2000);
    const folder = (editTrackFolder || 'সাধারণ').slice(0, 100);
    if (editTrackIsDevice) {
      try {
        await updateDeviceVideoMeta(editTrackId, { name, folder, description: desc });
        setDeviceVideos((prev) =>
          prev.map((dv) =>
            dv.id === editTrackId ? { ...dv, name, folder, description: desc } : dv
          )
        );
        setIsEditModalOpen(false);
        showToast('ডিভাইস ভিডিওর তথ্য আপডেট হয়েছে!');
      } catch {
        showToast('ডিভাইস ভিডিও আপডেট করতে সমস্যা হয়েছে!');
      }
      return;
    }
    const rawUrl = extractUrlFromInput(editTrackUrl).slice(0, 2000);
    if (!rawUrl) {
      showToast('ভিডিওর লিংক দিন!');
      return;
    }
    const platform = detectVideoPlatform(rawUrl);
    let ytId = rawUrl;
    if (platform === 'youtube') {
      ytId = extractYoutubeId(rawUrl) || editTrackId;
    }
    try {
      const updated = videos.map((v) =>
        v.id === editTrackId
          ? { ...v, name, youtubeId: ytId, videoUrl: rawUrl, platform, folder, description: desc }
          : v
      );
      await syncCatalogCollection('videos', updated, 'raj_tutorial_videos');
      if (adminAuth.currentUser) {
        await setDoc(
          doc(db, 'videos', editTrackId),
          {
            name,
            youtubeId: ytId,
            videoUrl: rawUrl,
            platform,
            folder,
            description: desc,
          },
          { merge: true }
        ).catch(() => {});
      }
      setVideos(updated);
      setIsEditModalOpen(false);
      showToast('ভিডিও তথ্য সফলভাবে আপডেট হয়েছে!');
    } catch {
      showToast('ভিডিও আপডেট করতে সমস্যা হয়েছে!');
    }
  };

  // ======================== PWA INSTALL HANDLER ========================
  const handleInstallClick = async () => {
    if (isInstalled) {
      showToast('অ্যাপটি ইতিমধ্যে আপনার ডিভাইসে ইনস্টল করা আছে!');
      return;
    }
    if (isIOS) {
      setIsIOSInstallModalOpen(true);
      return;
    }
    const success = await installApp();
    if (success) {
      showToast('অ্যাপটি সফলভাবে আপনার ডিভাইসে ইনস্টল হয়েছে!');
    } else {
      showToast('ব্রাউজার মেনু থেকে "Add to Home Screen" বা "Install" চাপুন।');
    }
  };

  // ======================== BOOK HANDLERS ========================
  const commitStagedDevicePdfs = async (stagedItems: StagedDeviceItem[]) => {
    if (!effectiveAdminPrivilege || stagedItems.length === 0) return;

    const existingKeys = new Set(
      devicePdfs.map(
        (dp) => `${dp.folder.trim().toLowerCase()}||${dp.name.trim().toLowerCase()}||${dp.size}`
      )
    );

    const toImport: Array<{ file: File; folder: string; name: string; author: string }> = [];
    let skippedCount = 0;

    for (const item of stagedItems) {
      const parsed = parsePdfTitleAndAuthor(item.file.name);
      const resolvedName = (item.name || parsed.name || 'ডিভাইস PDF').trim().slice(0, 200);
      const resolvedAuthor = (item.author ?? parsed.author).trim().slice(0, 140);
      const dedupeKey = `${item.folder.trim().toLowerCase()}||${resolvedName.toLowerCase()}||${item.file.size}`;
      if (existingKeys.has(dedupeKey)) {
        skippedCount += 1;
        continue;
      }
      existingKeys.add(dedupeKey);
      toImport.push({ file: item.file, folder: item.folder, name: resolvedName, author: resolvedAuthor });
    }

    if (toImport.length === 0) {
      showToast('নির্বাচিত সব PDF ইতিমধ্যেই এই ডিভাইসে যোগ করা আছে।');
      setBatchImportModalKind(null);
      return;
    }

    setIsSavingDevicePdf(true);
    setDevicePdfFolderProgress({
      current: 0,
      total: toImport.length,
      folderName: toImport[0].folder,
    });

    try {
      const baseTime = Date.now();
      const records: DevicePdfRecord[] = [];
      for (let i = 0; i < toImport.length; i++) {
        const entry = toImport[i];
        setDevicePdfFolderProgress({
          current: i + 1,
          total: toImport.length,
          folderName: entry.folder,
        });
        const id = `devpdf_${baseTime.toString(36)}_${i}_${Math.random().toString(36).substring(2, 7)}`;
        const coverDataUrl = await renderPdfCoverDataUrl(entry.file);
        records.push({
          id,
          name: entry.name,
          author: entry.author,
          folder: entry.folder,
          description: '',
          mimeType: entry.file.type || 'application/pdf',
          size: entry.file.size,
          coverDataUrl,
          createdAt: baseTime + (toImport.length - i),
          blob: entry.file,
        });
      }

      await saveDevicePdfsBatch(records);

      const newMetas: DevicePdfMeta[] = records.map((rec) => ({
        id: rec.id,
        name: rec.name,
        author: rec.author || '',
        folder: rec.folder,
        description: rec.description || '',
        mimeType: rec.mimeType,
        size: rec.size,
        coverDataUrl: rec.coverDataUrl || '',
        createdAt: rec.createdAt,
        blobUrl: '',
      }));

      setDevicePdfs((prev) => [...newMetas, ...prev]);

      const uniqueFolders = Array.from(new Set(newMetas.map((m) => m.folder)));
      const firstMeta = newMetas[0];
      if (firstMeta) {
        setCurrentBookFilter(uniqueFolders.length === 1 ? uniqueFolders[0] : 'all');
        setActiveDevicePdfId(firstMeta.id);
      }

      const folderLabel =
        uniqueFolders.length === 1 ? `“${uniqueFolders[0]}”` : `${uniqueFolders.length}টি ফোল্ডারে`;
      const skipNote = skippedCount > 0 ? ` (${skippedCount}টি ডুপ্লিকেট বাদ)` : '';
      showToast(`${folderLabel} ${newMetas.length}টি PDF যোগ হয়েছে — শুধু এই ডিভাইসে সংরক্ষিত!${skipNote}`);
      setBatchImportModalKind(null);
      setIsAddBookModalOpen(false);
    } catch {
      showToast('ফোল্ডারের PDF সংরক্ষণ করতে সমস্যা হয়েছে! ডিভাইসে পর্যাপ্ত স্টোরেজ আছে কি না দেখুন।');
    } finally {
      setIsSavingDevicePdf(false);
      setDevicePdfFolderProgress(null);
    }
  };

  const handleImportDevicePdfFolder = async (fileList: FileList | null) => {
    if (!effectiveAdminPrivilege || !fileList || fileList.length === 0) return;

    const filesArray = Array.from(fileList).filter(isSupportedPdfFile);
    if (filesArray.length === 0) {
      if (devicePdfFolderInputRef.current) devicePdfFolderInputRef.current.value = '';
      showToast('নির্বাচিত ফোল্ডারে কোনো PDF ফাইল পাওয়া যায়নি।');
      return;
    }

    filesArray.sort((a, b) => {
      const pathA = (a as File & { webkitRelativePath?: string }).webkitRelativePath || a.name;
      const pathB = (b as File & { webkitRelativePath?: string }).webkitRelativePath || b.name;
      return pathA.localeCompare(pathB, undefined, { numeric: true, sensitivity: 'base' });
    });

    const staged: StagedDeviceItem[] = filesArray.map((file, idx) => {
      const parsed = parsePdfTitleAndAuthor(file.name);
      return {
        id: `pfld_${Date.now().toString(36)}_${idx}`,
        file,
        folder: extractFolderNameFromFile(file, 'ডিভাইস PDF'),
        name: (parsed.name || 'ডিভাইস PDF').slice(0, 200),
        author: parsed.author.slice(0, 140),
        sourceLabel: file.name,
      };
    });

    if (devicePdfFolderInputRef.current) devicePdfFolderInputRef.current.value = '';
    await commitStagedDevicePdfs(staged);
  };

  const handleAddBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAdminPrivilege) return;
    const folder = newBookFolder || allBookFolders[0] || 'ম্যাজিক বই';
    const desc = newBookDesc.trim();
    const author = newBookAuthor.trim();

    if (bookAddMode === 'device') {
      if (!devicePdfFile) {
        showToast('আপনার ডিভাইস থেকে একটি PDF ফাইল নির্বাচন করুন!');
        return;
      }
      if (!isSupportedPdfFile(devicePdfFile)) {
        showToast('অনুগ্রহ করে একটি সঠিক PDF ফাইল নির্বাচন করুন।');
        return;
      }
      setIsSavingDevicePdf(true);
      try {
        const parsed = parsePdfTitleAndAuthor(devicePdfFile.name);
        const name = (newBookName.trim() || parsed.name || 'ডিভাইস PDF').slice(0, 200);
        const resolvedAuthor = (author || parsed.author).slice(0, 140);
        const id = `devpdf_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;
        const createdAt = Date.now();
        const mimeType = devicePdfFile.type || 'application/pdf';
        const coverDataUrl = await renderPdfCoverDataUrl(devicePdfFile);
        await saveDevicePdf({
          id,
          name,
          author: resolvedAuthor,
          folder,
          description: desc,
          mimeType,
          size: devicePdfFile.size,
          coverDataUrl,
          createdAt,
          blob: devicePdfFile,
        });
        const meta: DevicePdfMeta = {
          id,
          name,
          author: resolvedAuthor,
          folder,
          description: desc,
          mimeType,
          size: devicePdfFile.size,
          coverDataUrl,
          createdAt,
          blobUrl: '',
        };
        setDevicePdfs((prev) => [meta, ...prev]);
        setActiveDevicePdfId(id);
        setNewBookName('');
        setNewBookAuthor('');
        setNewBookDesc('');
        setDevicePdfFile(null);
        if (devicePdfFileInputRef.current) {
          devicePdfFileInputRef.current.value = '';
        }
        setIsAddBookModalOpen(false);
        showToast(`"${name}" PDF-টি শুধু এই ডিভাইসে সংরক্ষিত হয়েছে!`);
      } catch {
        showToast('PDF সংরক্ষণ করতে সমস্যা হয়েছে! ডিভাইসে পর্যাপ্ত স্টোরেজ আছে কি না দেখুন।');
      } finally {
        setIsSavingDevicePdf(false);
      }
      return;
    }

    const name = newBookName.trim();
    const url = newBookUrl.trim();
    const coverImage = newBookCoverImage.trim();

    if (!name || !url) {
      showToast('বইয়ের নাম এবং লিংক উভয়ই পূরণ করুন!');
      return;
    }

    try {
      const bookDocId = 'book_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);
      const newBook: TutorialBook = {
        id: bookDocId,
        name,
        author,
        url,
        coverImage,
        folder,
        description: desc,
        createdAt: new Date().toLocaleDateString('bn-BD'),
      };

      const nextBooks = [newBook, ...books];
      await syncCatalogCollection('books', nextBooks, 'raj_tutorial_books_v3');
      if (adminAuth.currentUser) {
        await setDoc(doc(db, 'books', bookDocId), {
          name: newBook.name,
          author: newBook.author || '',
          url: newBook.url,
          coverImage: newBook.coverImage || '',
          folder: newBook.folder,
          description: newBook.description || '',
          createdAt: newBook.createdAt,
        }).catch(() => {});
      }

      setBooks(nextBooks);
      setActiveDevicePdfId(null);
      setCurrentBookIndex(0);
      setNewBookName('');
      setNewBookAuthor('');
      setNewBookUrl('');
      setNewBookCoverImage('');
      setNewBookDesc('');
      setIsAddBookModalOpen(false);
      showToast(`"${name}" বইটি সফলভাবে যুক্ত হয়েছে!`);
    } catch {
      showToast('বই সংরক্ষণ করতে সমস্যা হয়েছে।');
    }
  };

  const openEditBookModal = (book: TutorialBook) => {
    if (!hasAdminPrivilege) return;
    setEditBookId(book.id);
    setEditBookIsDevice(Boolean(book.isDevicePdf));
    setEditBookName(book.name || '');
    setEditBookAuthor(book.author || '');
    setEditBookUrl(book.isDevicePdf ? '' : book.url || '');
    setEditBookCoverImage(book.coverImage || '');
    setEditBookFolder(book.folder || allBookFolders[0] || 'ম্যাজিক বই');
    setEditBookDesc(book.description || '');
    setIsEditBookModalOpen(true);
  };

  const handleSaveEditedBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAdminPrivilege || !editBookId) return;
    const name = editBookName.trim();
    const author = editBookAuthor.trim();
    const folder = editBookFolder || allBookFolders[0] || 'ম্যাজিক বই';
    const desc = editBookDesc.trim();

    if (!name) {
      showToast('বইয়ের নাম দিন!');
      return;
    }

    if (editBookIsDevice) {
      try {
        await updateDevicePdfMeta(editBookId, { name, author, folder, description: desc });
        setDevicePdfs((prev) =>
          prev.map((dp) =>
            dp.id === editBookId ? { ...dp, name, author, folder, description: desc } : dp
          )
        );
        setIsEditBookModalOpen(false);
        showToast('ডিভাইস PDF-এর তথ্য আপডেট হয়েছে!');
      } catch {
        showToast('ডিভাইস PDF আপডেট করতে সমস্যা হয়েছে!');
      }
      return;
    }

    const url = editBookUrl.trim();
    const coverImage = editBookCoverImage.trim();

    if (!url) {
      showToast('বইয়ের নাম এবং লিংক দিন!');
      return;
    }

    try {
      const nextBooks = books.map((b) =>
        b.id === editBookId
          ? { ...b, name, author, url, coverImage, folder, description: desc }
          : b
      );
      await syncCatalogCollection('books', nextBooks, 'raj_tutorial_books_v3');
      if (adminAuth.currentUser) {
        await setDoc(
          doc(db, 'books', editBookId),
          {
            name,
            author,
            url,
            coverImage,
            folder,
            description: desc,
          },
          { merge: true }
        ).catch(() => {});
      }

      setBooks(nextBooks);
      setIsEditBookModalOpen(false);
      showToast('বইয়ের তথ্য সফলভাবে আপডেট হয়েছে!');
    } catch {
      showToast('বই আপডেট করতে সমস্যা হয়েছে।');
    }
  };

  const handleDeleteBook = (book: TutorialBook) => {
    if (!hasAdminPrivilege) return;
    setConfirmDialog({
      message: book.isDevicePdf
        ? `"${book.name}" PDF-টি শুধু এই ডিভাইস থেকে মুছে ফেলতে চান?`
        : `"${book.name}" বইটি মুছে ফেলতে চান?`,
      confirmLabel: 'মুছে ফেলুন',
      onConfirm: async () => {
        try {
          if (book.isDevicePdf) {
            await deleteDevicePdf(book.id);
            setDevicePdfs((prev) => prev.filter((dp) => dp.id !== book.id));
            if (activeDevicePdfId === book.id) {
              setActiveDevicePdfId(null);
            }
            showToast('ডিভাইস PDF-টি মুছে ফেলা হয়েছে।');
            return;
          }
          const nextBooks = books.filter((b) => b.id !== book.id);
          await syncCatalogCollection('books', nextBooks, 'raj_tutorial_books_v3');
          if (adminAuth.currentUser) {
            await deleteDoc(doc(db, 'books', book.id)).catch(() => {});
          }
          setBooks(nextBooks);
          if (currentBookIndex >= nextBooks.length) {
            setCurrentBookIndex(0);
          }
          showToast('বইটি মুছে ফেলা হয়েছে।');
        } catch {
          showToast('বই মুছে ফেলতে সমস্যা হয়েছে।');
        }
      },
    });
  };

  // Book Folder Handlers
  const handleCreateBookFolder = async () => {
    if (!hasAdminPrivilege) return;
    const trimmed = newBookFolderName.trim();
    if (!trimmed) return;
    try {
      const safeId = trimmed.replace(/[^a-zA-Z0-9_\u0980-\u09FF-]/g, '_');
      const next = [
        ...bookFolders.filter((bf) => bf.name !== trimmed),
        { id: safeId, name: trimmed, description: newBookFolderDesc.trim() },
      ];
      await syncCatalogCollection('book_folders', next, 'raj_tutorial_book_folders_v3');
      if (adminAuth.currentUser) {
        await setDoc(doc(db, 'book_folders', safeId), {
          name: trimmed,
          description: newBookFolderDesc.trim(),
        }).catch(() => {});
      }
      setBookFolders(next);
      setNewBookFolderName('');
      setNewBookFolderDesc('');
      showToast(`বই ফোল্ডার "${trimmed}" তৈরি হয়েছে!`);
    } catch {
      showToast('বই ফোল্ডার তৈরি করতে সমস্যা হয়েছে।');
    }
  };

  const handleStartEditBookFolder = (bf: FolderItem) => {
    setEditingBookFolderId(bf.id);
    setEditingBookFolderOldName(bf.name);
    setEditBookFolderNameVal(bf.name);
    setEditBookFolderDescVal(bf.description || '');
  };

  const handleSaveEditBookFolder = async () => {
    if (!hasAdminPrivilege || !editingBookFolderId) return;
    const name = editBookFolderNameVal.trim();
    if (!name) return;
    const existingBf = bookFolders.find((bf) => bf.id === editingBookFolderId);
    const oldName = editingBookFolderOldName || existingBf?.name || '';
    const desc = editBookFolderDescVal.trim();
    try {
      const exists = bookFolders.some((bf) => bf.id === editingBookFolderId);
      const nextBookFolders = exists
        ? bookFolders.map((bf) =>
            bf.id === editingBookFolderId ? { ...bf, name, description: desc } : bf
          )
        : [...bookFolders, { id: editingBookFolderId, name, description: desc }];
      await syncCatalogCollection('book_folders', nextBookFolders, 'raj_tutorial_book_folders_v3');
      if (adminAuth.currentUser) {
        await setDoc(
          doc(db, 'book_folders', editingBookFolderId),
          { name, description: desc },
          { merge: true }
        ).catch(() => {});
      }
      setBookFolders(nextBookFolders);
      if (oldName && oldName !== name) {
        const updatedBooks = books.map((b) =>
          b.folder === oldName ? { ...b, folder: name } : b
        );
        await syncCatalogCollection('books', updatedBooks, 'raj_tutorial_books_v3');
        setBooks(updatedBooks);
        if (adminAuth.currentUser) {
          books
            .filter((b) => b.folder === oldName)
            .forEach((b) => {
              setDoc(doc(db, 'books', b.id), { folder: name }, { merge: true }).catch(() => {});
            });
        }
        const affectedDevicePdfs = devicePdfs.filter((dp) => dp.folder === oldName);
        if (affectedDevicePdfs.length > 0) {
          await Promise.all(
            affectedDevicePdfs.map((dp) =>
              updateDevicePdfMeta(dp.id, {
                name: dp.name,
                author: dp.author || '',
                folder: name,
                description: dp.description || '',
              }).catch(() => null)
            )
          );
          setDevicePdfs((prev) =>
            prev.map((dp) => (dp.folder === oldName ? { ...dp, folder: name } : dp))
          );
        }
        if (currentBookFilter === oldName) {
          setCurrentBookFilter(name);
        }
      }
      setEditingBookFolderId(null);
      setEditingBookFolderOldName('');
      showToast(`বই ফোল্ডার তথ্য আপডেট হয়েছে!`);
    } catch {
      showToast('বই ফোল্ডার আপডেট করতে সমস্যা হয়েছে।');
    }
  };

  const handleDeleteBookFolder = (bf: FolderItem) => {
    if (!hasAdminPrivilege) return;
    setConfirmDialog({
      message: `"${bf.name}" বই ফোল্ডারটি মুছে ফেলতে চান?`,
      confirmLabel: 'মুছে ফেলুন',
      onConfirm: async () => {
        try {
          const next = bookFolders.filter((item) => item.id !== bf.id);
          await syncCatalogCollection('book_folders', next, 'raj_tutorial_book_folders_v3');
          if (adminAuth.currentUser) {
            await deleteDoc(doc(db, 'book_folders', bf.id)).catch(() => {});
          }
          setBookFolders(next);
          if (currentBookFilter === bf.name) {
            setCurrentBookFilter('all');
          }
          showToast(`"${bf.name}" ফোল্ডার মুছে ফেলা হয়েছে।`);
        } catch {
          showToast('বই ফোল্ডার মুছে ফেলতে সমস্যা হয়েছে।');
        }
      },
    });
  };

  // Filtered tracks for Video tab (device-local videos are strictly included only for logged-in admin on this device)
  const displayedTracks = useMemo(() => {
    const cloudEntries = videos.map((item, originalIndex) => ({ ...item, originalIndex }));
    const deviceEntries = effectiveAdminPrivilege
      ? deviceVideoTracks.map((item) => ({ ...item, originalIndex: -1 }))
      : [];
    return [...deviceEntries, ...cloudEntries].filter((item) => {
      const folderName = item.folder || 'সাধারণ';
      if (!effectiveAdminPrivilege && (item.hiddenForUsers || hiddenFolderNamesSet.has(folderName))) {
        return false;
      }
      if (currentFilter !== 'all' && folderName !== currentFilter) {
        return false;
      }
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchFolder = (item.folder || '').toLowerCase().includes(q);
        const matchDesc = (item.description || '').toLowerCase().includes(q);
        return matchName || matchFolder || matchDesc;
      }
      return true;
    });
  }, [videos, deviceVideoTracks, currentFilter, searchQuery, effectiveAdminPrivilege, hiddenFolderNamesSet]);

  const groupedTracks = useMemo(() => {
    const map: Record<string, typeof displayedTracks> = {};
    displayedTracks.forEach((t) => {
      const f = t.folder || 'সাধারণ';
      if (!map[f]) map[f] = [];
      map[f].push(t);
    });
    Object.values(map).forEach((list) => {
      list.sort((a, b) =>
        (a.name || '').localeCompare(b.name || '', undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      );
    });
    return map;
  }, [displayedTracks]);

  const orderedPlaylistTracks = useMemo(() => {
    return Object.values(groupedTracks).flat();
  }, [groupedTracks]);

  const activeOrderedTrackIndex = useMemo(() => {
    if (!currentTrack) return -1;
    return orderedPlaylistTracks.findIndex((t) =>
      t.isDeviceVideo ? t.id === currentTrack.id : !currentTrack.isDeviceVideo && t.id === currentTrack.id
    );
  }, [orderedPlaylistTracks, currentTrack]);

  const playOrderedTrackAt = (targetIdx: number) => {
    const target = orderedPlaylistTracks[targetIdx];
    if (!target) return;
    if (target.isDeviceVideo) {
      loadAndPlayDeviceTrack(target.id, true);
    } else {
      loadAndPlayTrack(target.originalIndex, true);
    }
  };

  const handlePlayPreviousVideo = () => {
    if (orderedPlaylistTracks.length === 0) return;
    if (activeOrderedTrackIndex === -1) {
      playOrderedTrackAt(0);
      return;
    }
    if (activeOrderedTrackIndex > 0) {
      playOrderedTrackAt(activeOrderedTrackIndex - 1);
    }
  };

  const handlePlayNextVideo = () => {
    if (orderedPlaylistTracks.length === 0) return;
    if (activeOrderedTrackIndex === -1) {
      playOrderedTrackAt(0);
      return;
    }
    if (activeOrderedTrackIndex < orderedPlaylistTracks.length - 1) {
      playOrderedTrackAt(activeOrderedTrackIndex + 1);
    }
  };

  // Filtered books for Books tab (device-local PDFs are strictly included only for logged-in admin on this device)
  const displayedBooks = useMemo(() => {
    const cloudEntries = books.map((item, originalIndex) => ({ ...item, originalIndex }));
    const deviceEntries = effectiveAdminPrivilege
      ? devicePdfBooks.map((item) => ({ ...item, originalIndex: -1 }))
      : [];
    return [...deviceEntries, ...cloudEntries].filter((item) => {
      if (currentBookFilter !== 'all' && (item.folder || 'সাধারণ') !== currentBookFilter) {
        return false;
      }
      if (bookSearchQuery) {
        const q = bookSearchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchFolder = (item.folder || '').toLowerCase().includes(q);
        const matchDesc = (item.description || '').toLowerCase().includes(q);
        return matchName || matchFolder || matchDesc;
      }
      return true;
    });
  }, [books, devicePdfBooks, currentBookFilter, bookSearchQuery, effectiveAdminPrivilege]);

  const groupedBooks = useMemo(() => {
    const map: Record<string, typeof displayedBooks> = {};
    displayedBooks.forEach((b) => {
      const f = b.folder || 'সাধারণ';
      if (!map[f]) map[f] = [];
      map[f].push(b);
    });
    return map;
  }, [displayedBooks]);

  // Find description for a video folder
  const getFolderDescription = (folderName: string): string => {
    const found = folders.find((f) => f.name === folderName);
    return found?.description || '';
  };

  // Find description for a book folder
  const getBookFolderDescription = (folderName: string): string => {
    const found = bookFolders.find((f) => f.name === folderName);
    return found?.description || '';
  };

  return (
    <div ref={playerScopeRef} className="rs-player-wrapper relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div data-site-editor-ui="true" className="fixed top-5 z-[9999] bg-[#00d2ff] text-[#12121e] px-4 py-2 rounded-xl shadow-2xl font-bold text-xs flex items-center gap-2 animate-bounce border border-white/20">
          <i className="fa-solid fa-circle-check text-sm"></i>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* User Preview Mode Floating Exit Pill (Visible to Admin when previewing as regular user) */}
      {hasAdminPrivilege && isUserPreviewMode && (
        <div
          data-site-editor-ui="true"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[9995] bg-[#16162b]/95 border border-cyan-400/60 text-cyan-200 px-3.5 py-2 rounded-2xl shadow-2xl backdrop-blur-md flex items-center gap-3 text-xs"
        >
          <span className="flex items-center gap-1.5 font-semibold">
            <i className="fa-solid fa-eye text-cyan-400"></i>
            <span>সাধারণ ব্যবহারকারী প্রিভিউ মোড</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setIsUserPreviewMode(false);
              showToast('এডমিন ভিউতে ফিরে এসেছেন।');
            }}
            className="bg-cyan-500 hover:bg-cyan-400 text-[#061524] font-extrabold px-3 py-1 rounded-xl cursor-pointer transition-colors"
          >
            এডমিন মোডে ফিরুন
          </button>
        </div>
      )}

      <div
        className={`player-container ${
          activeTab === 'home'
            ? 'home-mode'
            : activeTab === 'portfolio'
              ? 'portfolio-mode'
              : activeTab === 'business' || activeTab === 'budget'
                ? 'proposal-mode'
                : activeTab === 'bill'
                  ? 'bill-mode'
                  : activeTab === 'receipt'
                    ? 'receipt-mode'
                    : activeTab === 'drafts'
                      ? 'drafts-mode'
                      : activeTab === 'books'
                        ? 'books-mode'
                        : activeTab === 'gimmick'
                          ? 'gimmick-mode'
                          : ''
        }`}
      >
        {/* Header */}
        <div className="header">
          <div className="flex items-center gap-2 flex-wrap">
            <h2
              onClick={() => {
                if (!standaloneApp) setActiveTab('home');
              }}
              className={!standaloneApp ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''}
              title={!standaloneApp ? 'হোম পেজে ফিরে যান' : undefined}
            >
              <img
                src={
                  standaloneApp
                    ? STANDALONE_APP_META[standaloneApp].logo
                    : './assets/aistudio/Headline_Logo_41f367d1.png'
                }
                alt={
                  standaloneApp
                    ? STANDALONE_APP_META[standaloneApp].title
                    : 'Midnight Magician'
                }
                className="w-14 h-14 sm:w-16 sm:h-16 object-contain flex-shrink-0 drop-shadow-[0_0_12px_rgba(255,255,255,0.5)]"
              />
              <span>
                {standaloneApp
                  ? STANDALONE_APP_META[standaloneApp].title
                  : 'Midnight Magician'}
              </span>
            </h2>
            {effectiveMainAdmin && (
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full font-bold">
                Owner Admin
              </span>
            )}
            {isCoAdmin && effectiveAdminPrivilege && (
              <span className="text-[10px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-2 py-0.5 rounded-full font-bold">
                Co-Admin
              </span>
            )}
          </div>

          <div className="top-actions flex items-center gap-2">
            {!standaloneApp && activeTab !== 'home' && (
              <button
                type="button"
                onClick={() => setActiveTab('home')}
                className="h-9 px-3 rounded-xl bg-[#202038] hover:bg-[#00d2ff] text-zinc-200 hover:text-[#12121e] border border-white/15 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                title="হোম পেজ"
              >
                <i className="fa-solid fa-house text-xs"></i>
                <span className="hidden sm:inline">হোম</span>
              </button>
            )}
            {/* Contextual Action Buttons based on Active Tab (Admin / Co-Admin Only for Video, Books, Contacts, Gimmick) */}
            {activeTab === 'videos' && effectiveAdminPrivilege && (
              <button
                type="button"
                className="h-9 px-3 sm:px-3.5 rounded-xl bg-gradient-to-r from-[#00d2ff] to-blue-500 hover:brightness-110 text-[#061524] border border-cyan-200/70 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-lg shadow-cyan-500/30 transition-all hover:scale-105 cursor-pointer"
                onClick={() => {
                  setModalSelectedFolder(allVideoFolders[0] || 'সাধারণ');
                  setAddMode('single');
                  setIsAddTrackModalOpen(true);
                }}
                title="নতুন ভিডিও যোগ করুন"
              >
                <i className="fa-solid fa-plus text-sm sm:text-base"></i> <span className="hidden sm:inline">ভিডিও যোগ</span>
              </button>
            )}

            {activeTab === 'books' && effectiveAdminPrivilege && (
              <button
                type="button"
                className="h-9 px-3 sm:px-3.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:brightness-110 text-[#051f17] border border-emerald-200/70 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/30 transition-all hover:scale-105 cursor-pointer"
                onClick={() => {
                  setNewBookFolder(allBookFolders[0] || 'ম্যাজিক বই');
                  setBookAddMode('cloud');
                  setIsAddBookModalOpen(true);
                }}
                title="নতুন বই যোগ করুন"
              >
                <i className="fa-solid fa-plus text-sm sm:text-base"></i> <span className="hidden sm:inline">বই যোগ</span>
              </button>
            )}

            {activeTab === 'contacts' && effectiveAdminPrivilege && (
              <button
                type="button"
                className="h-9 px-3 sm:px-3.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 hover:brightness-110 text-white border border-fuchsia-300/60 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-lg shadow-purple-500/30 transition-all hover:scale-105 cursor-pointer"
                onClick={() => {
                  setNewContactName('');
                  setNewContactPhoto('');
                  setNewContactPhone('');
                  setNewContactEmail('');
                  setNewContactFacebook('');
                  setNewContactYoutube('');
                  setNewContactWebsite('');
                  setNewContactOtherInfo('');
                  setIsAddContactModalOpen(true);
                }}
                title="নতুন কন্টাক্ট যোগ করুন"
              >
                <i className="fa-solid fa-plus text-sm sm:text-base"></i> <span className="hidden sm:inline">কন্টাক্ট যোগ</span>
              </button>
            )}

            {activeTab === 'drafts' && standaloneApp !== 'bill' && standaloneApp !== 'receipt' && (
              <button
                type="button"
                className="h-9 px-3 sm:px-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-[#1c1002] border border-amber-200/70 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/30 transition-all hover:scale-105 cursor-pointer"
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('raj_create_new_draft'));
                }}
                title="নতুন খসড়া তৈরি করুন"
              >
                <i className="fa-solid fa-plus-circle text-sm sm:text-base"></i>
                <span className="hidden sm:inline">নতুন খসড়া</span>
              </button>
            )}

            {activeTab === 'gimmick' && effectiveAdminPrivilege && (
              <button
                type="button"
                className="h-9 px-3 sm:px-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 hover:brightness-110 text-white border border-rose-300/60 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-lg shadow-rose-500/30 transition-all hover:scale-105 cursor-pointer"
                onClick={() => setGimmickAddSignal((prev) => prev + 1)}
                title="নতুন গিমিক পণ্য বিক্রি করতে যোগ করুন"
              >
                <i className="fa-solid fa-plus text-sm sm:text-base"></i> <span className="hidden sm:inline">পণ্য যোগ</span>
              </button>
            )}

            {/* Right Side Menu Toggle Button & Dropdown */}
            <div className="relative" data-site-editor-ui="true">
              <button
                id="header-menu-toggle-btn"
                className="w-9 h-9 rounded-xl bg-[#202038] hover:bg-[#00d2ff] text-[#00d2ff] hover:text-[#12121e] border border-white/20 flex items-center justify-center transition-all cursor-pointer shadow-md"
                onClick={() => setIsHeaderMenuOpen((prev) => !prev)}
                title="মেনু খুলুন"
              >
                <i className={`fa-solid ${isHeaderMenuOpen ? 'fa-xmark' : 'fa-bars'} text-sm`}></i>
              </button>

              {/* Header Dropdown Menu Panel (Closes on Mouse Leave or Click Outside) */}
              {isHeaderMenuOpen && (
                <div
                  id="header-dropdown-menu"
                  onMouseLeave={() => setIsHeaderMenuOpen(false)}
                  className="absolute right-0 top-10 z-[999] w-60 bg-[#18182d] border border-[#00d2ff]/40 rounded-2xl p-2 shadow-2xl space-y-1 animate-in fade-in slide-in-from-top-2 duration-150"
                >
                  {/* Account badge */}
                  {effectiveAdminPrivilege ? (
                    <div className="px-3 py-2 bg-[#101020] rounded-xl border border-white/10 mb-1">
                      <div className="text-[10px] text-zinc-400">লগইন অ্যাকাউন্ট:</div>
                      <div className="text-xs font-bold text-white truncate">{loggedInEmail || 'Admin'}</div>
                      <div className="text-[10px] text-[#00d2ff] font-semibold">
                        {isMainAdmin ? 'মূল এডমিন (Owner)' : 'কো-এডমিন (Co-Admin)'}
                      </div>
                    </div>
                  ) : (
                    <div className="px-3 py-1.5 text-[11px] text-zinc-400 font-medium border-b border-white/10">
                      মেনু অপশনস
                    </div>
                  )}

                  {/* App Install Button */}
                  <button
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-amber-300 hover:bg-amber-500/20 flex items-center gap-2.5 transition-colors"
                    onClick={() => {
                      setIsHeaderMenuOpen(false);
                      handleInstallClick();
                    }}
                  >
                    <i className="fa-solid fa-mobile-screen-button text-sm w-4 text-center"></i>
                    <span>{isInstalled ? 'অ্যাপ ইনস্টলড' : 'অ্যাপ ইনস্টল করুন'}</span>
                  </button>

                  {/* User Preview Mode Toggle (Admin / Co-Admin) */}
                  {hasAdminPrivilege && (
                    <button
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 flex items-center gap-2.5 transition-colors"
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        const next = !isUserPreviewMode;
                        setIsUserPreviewMode(next);
                        if (next) {
                          setIsSiteTextEditMode(false);
                          setIsSiteTextModalOpen(false);
                          showToast('সাধারণ ব্যবহারকারী প্রিভিউ মোড চালু হয়েছে।');
                        } else {
                          showToast('এডমিন মোডে ফিরে এসেছেন।');
                        }
                      }}
                    >
                      <i className={`fa-solid ${isUserPreviewMode ? 'fa-user-shield' : 'fa-eye'} text-sm w-4 text-center`}></i>
                      <span>{isUserPreviewMode ? 'এডমিন মোডে ফিরুন' : 'প্রিভিউ (সাধারণ ভিউ)'}</span>
                    </button>
                  )}

                  {/* Site-Wide Text Editor Button (Admin / Co-Admin) */}
                  {effectiveAdminPrivilege && (
                    <button
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-amber-200 hover:bg-amber-500/20 flex items-center gap-2.5 transition-colors"
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        setIsSiteTextModalOpen(true);
                      }}
                    >
                      <i className="fa-solid fa-pen-to-square text-sm w-4 text-center"></i>
                      <span>ওয়েবসাইট টেক্সট এডিট</span>
                    </button>
                  )}

                  {/* Share Current Page Button */}
                  <button
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#00d2ff] hover:bg-[#00d2ff]/20 flex items-center gap-2.5 transition-colors"
                    onClick={() => {
                      setIsHeaderMenuOpen(false);
                      void handleShareSite();
                    }}
                  >
                    <i className="fa-solid fa-share-nodes text-sm w-4 text-center"></i>
                    <span>এই পেজ শেয়ার করুন</span>
                  </button>

                  {/* Co-Admin Management Button (Main Admin) */}
                  {effectiveMainAdmin && (
                    <button
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-purple-300 hover:bg-purple-500/20 flex items-center gap-2.5 transition-colors"
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        setCoAdminFormError('');
                        setIsCoAdminModalOpen(true);
                      }}
                    >
                      <i className="fa-solid fa-users-gear text-sm w-4 text-center"></i>
                      <span>কো-এডমিন পরিচালনা</span>
                    </button>
                  )}

                  {/* Extra Folder Tools if logged in */}
                  {effectiveAdminPrivilege && (
                    <div className="pt-1 border-t border-white/10">
                      {activeTab === 'videos' && (
                        <button
                          className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-zinc-300 hover:bg-white/10 flex items-center gap-2.5 transition-colors"
                          onClick={() => {
                            setIsHeaderMenuOpen(false);
                            setIsFolderModalOpen(true);
                          }}
                        >
                          <i className="fa-solid fa-folder-tree text-sm w-4 text-center text-cyan-400"></i>
                          <span>ভিডিও ফোল্ডার পরিচালনা</span>
                        </button>
                      )}
                      {activeTab === 'books' && (
                        <button
                          className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-zinc-300 hover:bg-white/10 flex items-center gap-2.5 transition-colors"
                          onClick={() => {
                            setIsHeaderMenuOpen(false);
                            setIsBookFolderModalOpen(true);
                          }}
                        >
                          <i className="fa-solid fa-folder-closed text-sm w-4 text-center text-cyan-400"></i>
                          <span>বই ফোল্ডার পরিচালনা</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Login / Logout Button */}
                  <div className="pt-1 border-t border-white/10">
                    {hasAdminPrivilege ? (
                      <button
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-red-400 hover:bg-red-500/20 flex items-center gap-2.5 transition-colors"
                        onClick={() => {
                          setIsHeaderMenuOpen(false);
                          handleLogout();
                        }}
                      >
                        <i className="fa-solid fa-right-from-bracket text-sm w-4 text-center"></i>
                        <span>লগআউট করুন</span>
                      </button>
                    ) : (
                      <button
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 flex items-center gap-2.5 transition-colors"
                        onClick={() => {
                          setIsHeaderMenuOpen(false);
                          setLoginError('');
                          setSetupConfirmPassword('');
                          void refreshAdminStatus();
                          setIsLoginModalOpen(true);
                        }}
                      >
                        <i className="fa-solid fa-lock text-sm w-4 text-center"></i>
                        <span>এডমিন লগইন</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ==================== MAIN TAB SWITCHER ==================== */}
        {!standaloneApp && (
        <div className="main-tab-bar">
          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'videos' ? 'active' : ''}`}
            onClick={() => setActiveTab('videos')}
            title={`ভিডিও (${visibleVideos.length})`}
            aria-label={`ভিডিও (${visibleVideos.length})`}
          >
            <img
              src="/assets/aistudio/33333333333333333333333333_1eec2629.png"
              alt="ভিডিও"
              className="tab-icon-img"
            />
          </button>
          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'books' ? 'active' : ''}`}
            onClick={() => setActiveTab('books')}
            title={`বই (${visibleBooks.length})`}
            aria-label={`বই (${visibleBooks.length})`}
          >
            <img
              src="/assets/aistudio/Booooooooooooo_cd018c22.png"
              alt="বই"
              className="tab-icon-img"
            />
          </button>
          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'gimmick' ? 'active' : ''}`}
            onClick={() => setActiveTab('gimmick')}
            title="ম্যাজিক গিমিক"
            aria-label="ম্যাজিক গিমিক"
          >
            <img
              src="/assets/aistudio/111111111111111111_65ba576e.png"
              alt="গিমিক"
              className="tab-icon-img"
            />
          </button>
          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'portfolio' ? 'active' : ''}`}
            onClick={() => setActiveTab('portfolio')}
            title="পোর্টফোলিও"
            aria-label="পোর্টফোলিও"
          >
            <img
              src="./assets/aistudio/Portf_c24ea21d.png"
              alt="পোর্টফোলিও"
              className="tab-icon-img"
            />
          </button>
          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'budget' ? 'active' : ''}`}
            onClick={() => setActiveTab('budget')}
            title="বাজেট প্রোপোজাল"
            aria-label="বাজেট প্রোপোজাল"
          >
            <img
              src="./assets/aistudio/Budget_Proposal_81e62bc8.png"
              alt="বাজেট প্রোপোজাল"
              className="tab-icon-img"
            />
          </button>
          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'bill' ? 'active' : ''}`}
            onClick={() => setActiveTab('bill')}
            title="বিল"
            aria-label="বিল"
          >
            <img
              src="./assets/aistudio/Bill_Logo_831f8727.png"
              alt="বিল"
              className="tab-icon-img"
            />
          </button>
          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'receipt' ? 'active' : ''}`}
            onClick={() => setActiveTab('receipt')}
            title="মানি রিসিট"
            aria-label="মানি রিসিট"
          >
            <img
              src="/assets/aistudio/22222222222222222_5f0d6cdf.png"
              alt="মানি রিসিট"
              className="tab-icon-img"
            />
          </button>
          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'business' ? 'active' : ''}`}
            onClick={() => setActiveTab('business')}
            title="বিজনেস প্রোপোজাল"
            aria-label="বিজনেস প্রোপোজাল"
          >
            <img
              src="./assets/aistudio/Business_Proposal_dcf72ec7.png"
              alt="বিজনেস প্রোপোজাল"
              className="tab-icon-img"
            />
          </button>
        </div>
        )}

        {/* ==================== HOME PAGE VIEW ==================== */}
        {activeTab === 'home' && (
          <div className="pt-1">
            <HomeShowcaseView
              onSelectTab={(tab) => setActiveTab(tab)}
              counts={{ videos: visibleVideos.length, books: visibleBooks.length }}
              isAdmin={effectiveAdminPrivilege}
              savedOverrides={homeTabOverrides}
              onSaveOverrides={persistHomeTabOverrides}
              onForceSyncServer={async () => {
                await persistHomeTabOverrides(homeTabOverridesRef.current);
                if (siteTextRulesRef.current.length > 0) {
                  await persistSiteTextRules(siteTextRulesRef.current);
                }
              }}
              onConnectCloudSync={handleConnectCloudAdmin}
              syncInfo={catalogSyncInfo}
              showToast={showToast}
            />
          </div>
        )}

        {/* ==================== TAB 1: VIDEOS CONTENT ==================== */}
        {activeTab === 'videos' && (
          <div>
            {/* Multi-Platform Video Player Display (YouTube / Facebook / Google Drive / Device-Local) */}
            {currentTrack && (() => {
              const isLocalDeviceVideo = Boolean(currentTrack.isDeviceVideo);
              const videoInput = currentTrack.videoUrl || currentTrack.youtubeId;
              const embedData = isLocalDeviceVideo
                ? {
                    platform: 'direct' as const,
                    embedUrl: currentTrack.videoUrl || '',
                    directUrl: '',
                    platformLabel: 'ডিভাইস ভিডিও (শুধু এই ডিভাইস)',
                    platformColor: '#34d399',
                    platformIcon: 'fa-solid fa-mobile-screen-button',
                  }
                : getVideoEmbedData(videoInput, isPlaying);
              const isDriveVideo = !isLocalDeviceVideo && isGoogleDriveTrack(currentTrack);
              const isDriveRestricted = isDriveVideo && !effectiveAdminPrivilege;
              const driveThumbUrl = getTrackDriveThumbnailUrl(currentTrack);

              return (
                <>
                  <div id="youtubePlayerContainer" style={{ position: 'relative' }}>
                    {isDriveRestricted ? (
                      <div
                        className="w-full h-full relative bg-[#0b0b14] select-none overflow-hidden"
                        onContextMenu={(e) => e.preventDefault()}
                      >
                        <SafeImage
                          src={driveThumbUrl}
                          alt={currentTrack.name}
                          className="w-full h-full object-cover"
                          fallbackIcon="fa-film"
                          draggable={false}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/20 flex flex-col items-center justify-end p-3 text-center">
                          <div className="bg-[#12121e]/90 border border-amber-500/40 rounded-xl px-3 py-2 max-w-[92%] shadow-xl backdrop-blur-sm">
                            <div className="flex items-center justify-center gap-1.5 text-amber-300 text-xs font-bold mb-0.5">
                              <i className="fa-solid fa-lock"></i>
                              <span>শুধুমাত্র অ্যাডমিন ও কো-অ্যাডমিনের জন্য</span>
                            </div>
                            <p className="text-[10px] text-zinc-300 m-0 leading-snug">
                              গুগল ড্রাইভ ভিডিওর থাম্বনেইল দেখতে পারবেন, তবে চালু বা ডাউনলোড করা যাবে না।
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : isLocalDeviceVideo ? (
                      activeDeviceVideoLoading || !currentTrack.videoUrl ? (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-black text-emerald-300 text-xs gap-2 rounded-lg">
                          <i className="fa-solid fa-spinner fa-spin text-xl"></i>
                          <span>ভিডিও লোড হচ্ছে...</span>
                        </div>
                      ) : (
                        <video
                          key={currentTrack.id}
                          src={currentTrack.videoUrl}
                          controls
                          playsInline
                          preload="metadata"
                          autoPlay={isPlaying}
                          className="w-full h-full object-contain bg-black rounded-lg"
                        />
                      )
                    ) : embedData.platform === 'direct' ? (
                      <video
                        src={embedData.embedUrl}
                        controls
                        autoPlay={isPlaying}
                        className="w-full h-full object-contain bg-black rounded-lg"
                      />
                    ) : (
                      <iframe
                        id="ytIframe"
                        src={embedData.embedUrl}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        title={currentTrack.name}
                      />
                    )}
                    {/* Platform Badge Overlay */}
                    <div
                      className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 shadow-md backdrop-blur-sm pointer-events-none"
                      style={{
                        backgroundColor: 'rgba(18, 18, 30, 0.85)',
                        color: embedData.platformColor,
                        border: `1px solid ${embedData.platformColor}55`,
                      }}
                    >
                      <i className={embedData.platformIcon}></i>
                      <span>{embedData.platformLabel}</span>
                    </div>
                  </div>

                  {/* Previous / Next Video Controls */}
                  {orderedPlaylistTracks.length > 0 && (() => {
                    const isAtStart = activeOrderedTrackIndex === 0;
                    const isAtEnd =
                      activeOrderedTrackIndex !== -1 &&
                      activeOrderedTrackIndex >= orderedPlaylistTracks.length - 1;
                    const onlyOne = orderedPlaylistTracks.length <= 1;
                    return (
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <button
                          type="button"
                          onClick={handlePlayPreviousVideo}
                          disabled={onlyOne || isAtStart}
                          className="flex-1 h-10 px-3 rounded-xl bg-[#1a1a2e] hover:bg-[#242442] active:scale-[0.99] border border-cyan-400/35 text-cyan-200 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          title="আগের ভিডিও চালু করুন"
                          aria-label="আগের ভিডিও"
                        >
                          <i className="fa-solid fa-backward-step text-sm sm:text-base"></i>
                          <span>আগের ভিডিও</span>
                        </button>
                        <div className="px-2.5 h-10 rounded-xl bg-[#141424] border border-white/10 text-[11px] sm:text-xs font-bold text-zinc-300 inline-flex items-center justify-center shrink-0 tabular-nums">
                          {activeOrderedTrackIndex >= 0
                            ? `${activeOrderedTrackIndex + 1} / ${orderedPlaylistTracks.length}`
                            : `0 / ${orderedPlaylistTracks.length}`}
                        </div>
                        <button
                          type="button"
                          onClick={handlePlayNextVideo}
                          disabled={onlyOne || isAtEnd}
                          className="flex-1 h-10 px-3 rounded-xl bg-[#1a1a2e] hover:bg-[#242442] active:scale-[0.99] border border-cyan-400/35 text-cyan-200 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          title="পরের ভিডিও চালু করুন"
                          aria-label="পরের ভিডিও"
                        >
                          <span>পরের ভিডিও</span>
                          <i className="fa-solid fa-forward-step text-sm sm:text-base"></i>
                        </button>
                      </div>
                    );
                  })()}

                  {/* Direct Open in Platform (Hidden for restricted Google Drive & device-local videos) */}
                  {!isDriveRestricted && !isLocalDeviceVideo && (
                    <div className="video-action-bar" style={{ marginBottom: '8px' }}>
                      <a
                        id="directYtLink"
                        href={embedData.directUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-direct-yt"
                        style={{
                          borderColor: `${embedData.platformColor}55`,
                        }}
                      >
                        <i className={embedData.platformIcon} style={{ color: embedData.platformColor }}></i>{' '}
                        {embedData.platformLabel}-এ সরাসরি খুলুন
                      </a>
                    </div>
                  )}
                </>
              );
            })()}

            {/* Video / Tutorial Info */}
            <div className="track-info">
              <div className="track-title" id="trackTitle">
                {currentTrack ? currentTrack.name : 'ভিডিও নির্বাচন করুন...'}
              </div>
              <div className="track-artist" id="trackArtist">
                ক্যাটাগরি: {currentTrack ? currentTrack.folder || 'সাধারণ' : 'সাধারণ'}
              </div>
            </div>

            {/* Video Description / Text (Non-admin users see "Paid Vedio" for Google Drive videos) */}
            {isGoogleDriveTrack(currentTrack) && !effectiveAdminPrivilege ? (
              <div className="bg-[#24243b]/95 border border-amber-500/40 rounded-xl p-3 my-2 text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap shadow-inner relative overflow-hidden">
                <div className="text-[11px] font-bold text-amber-400 mb-1 flex items-center gap-1.5">
                  <i className="fa-solid fa-file-lines text-xs"></i>
                  <span>ভিডিও নোট / বিবরণ</span>
                </div>
                <p className="text-amber-300 font-bold text-xs leading-relaxed m-0">Paid Vedio</p>
                {currentTrack?.description?.trim() && (
                  <p className="text-zinc-300 text-xs leading-relaxed m-0 mt-1">{currentTrack.description}</p>
                )}
              </div>
            ) : currentTrack?.description?.trim() ? (
              <div className="bg-[#24243b]/95 border border-[#00d2ff]/30 rounded-xl p-3 my-2 text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap shadow-inner relative overflow-hidden">
                <div className="text-[11px] font-bold text-[#00d2ff] mb-1 flex items-center gap-1.5">
                  <i className="fa-solid fa-file-lines text-xs"></i>
                  <span>ভিডিও নোট / বিবরণ</span>
                </div>
                <p className="text-zinc-200 text-xs leading-relaxed m-0">{currentTrack.description}</p>
              </div>
            ) : null}

            {/* Filter & Search */}
            <div className="filter-section">
              <div className="search-box">
                <i className="fa-solid fa-magnifying-glass"></i>
                <input
                  type="text"
                  id="searchInput"
                  className="search-input"
                  placeholder="ভিডিও বা ক্যাটাগরি খুঁজুন..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="folder-row" style={{ gap: '8px', flexWrap: 'wrap' }}>
                <select
                  id="folderSelect"
                  className="folder-select"
                  value={currentFilter}
                  onChange={(e) => setCurrentFilter(e.target.value)}
                >
                  <option value="all">📁 সব ক্যাটাগরি ({visibleVideos.length})</option>
                  {visibleVideoFolders.map((f) => {
                    const count = visibleVideos.filter((t) => (t.folder || 'সাধারণ') === f).length;
                    const isHidden = hiddenFolderNamesSet.has(f);
                    return (
                      <option key={f} value={f}>
                        📁 {f} ({count}){effectiveAdminPrivilege && isHidden ? ' [হাইড]' : ''}
                      </option>
                    );
                  })}
                </select>
                {effectiveAdminPrivilege && (
                  <>
                    <input
                      key="device-folder-picker"
                      ref={deviceFolderInputRef}
                      type="file"
                      multiple
                      accept="video/*"
                      style={{ display: 'none' }}
                      {...({
                        webkitdirectory: '',
                        directory: '',
                      } as React.InputHTMLAttributes<HTMLInputElement>)}
                      onChange={(e) => {
                        void handleImportDeviceFolder(e.target.files);
                      }}
                    />
                    <button
                      type="button"
                      disabled={isSavingDeviceVideo}
                      onClick={() => setBatchImportModalKind('video')}
                      className="h-9 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60 transition-all"
                      title="ডিভাইস থেকে এক বা একাধিক ফোল্ডার অথবা ZIP / RAR ফাইল থেকে ভিডিও যোগ করুন (শুধু এই ডিভাইসে সংরক্ষিত থাকবে)"
                    >
                      {deviceFolderImportProgress ? (
                        <>
                          <i className="fa-solid fa-spinner fa-spin"></i>
                          <span>
                            যোগ হচ্ছে {deviceFolderImportProgress.current}/{deviceFolderImportProgress.total}...
                          </span>
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-folder-plus"></i>
                          <span>ফোল্ডার / ZIP</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExcelImportInitialFolder(
                          currentFilter !== 'all' ? currentFilter : allVideoFolders[0] || 'সাধারণ'
                        );
                        setIsExcelVideoModalOpen(true);
                      }}
                      className="h-9 px-3 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/45 text-teal-200 text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all"
                      title="Excel / Google Sheets লিংক বা ফাইল থেকে একাধিক YouTube ভিডিও ফোল্ডারে যোগ করুন"
                    >
                      <i className="fa-solid fa-file-excel"></i>
                      <span>Excel লিংক</span>
                    </button>
                  </>
                )}
              </div>

              {/* Folder Description when filtered by specific folder (Requirement 2) */}
              {currentFilter !== 'all' && getFolderDescription(currentFilter) && (
                <div className="bg-[#212136] border-l-2 border-[#00d2ff] p-2.5 rounded-r-xl text-xs text-zinc-300 leading-relaxed">
                  <div className="text-[10px] text-[#00d2ff] font-bold uppercase tracking-wider mb-0.5">
                    ফোল্ডার বিবরণ
                  </div>
                  <div>{getFolderDescription(currentFilter)}</div>
                </div>
              )}
            </div>

            {/* Video List */}
            <div className="playlist-container" id="playlist" style={{ maxHeight: '560px' }}>
              {Object.keys(groupedTracks).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '15px', color: '#888', fontSize: '12px' }}>
                  কোনো ভিডিও পাওয়া যায়নি
                </div>
              ) : (
                Object.entries(groupedTracks).map(([folderName, tracks]) => {
                  const folderDesc = getFolderDescription(folderName);
                  const folderObj = folders.find((f) => f.name === folderName);
                  const isFolderHidden = Boolean(folderObj?.hiddenForUsers);
                  const fItemForControls: FolderItem = folderObj || {
                    id: folderName.replace(/[^a-zA-Z0-9_\u0980-\u09FF-]/g, '_'),
                    name: folderName,
                    description: folderDesc || '',
                    hiddenForUsers: isFolderHidden,
                  };
                  return (
                    <div key={folderName} className="mb-2">
                      <div className="category-heading flex items-center justify-between">
                        <span className="flex items-center gap-1.5 flex-1 min-w-0">
                          <i className="fa-solid fa-folder" style={{ color: '#00d2ff', marginRight: '4px' }}></i>
                          <span className="truncate">{folderName}</span>
                          {effectiveAdminPrivilege && (
                            <>
                              <button
                                type="button"
                                className="btn-icon-action"
                                style={{ padding: '2px 6px', fontSize: '11px', marginLeft: '4px' }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleStartEditFolder(fItemForControls);
                                  setIsFolderModalOpen(true);
                                }}
                                title="ফোল্ডার নাম ও বিবরণ এডিট করুন"
                              >
                                <i className="fa-solid fa-pen text-[#00d2ff]"></i>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleToggleFolderVisibility(fItemForControls);
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer ml-1 shrink-0 ${
                                  isFolderHidden
                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/45 hover:bg-amber-500/30'
                                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
                                }`}
                                title={
                                  isFolderHidden
                                    ? 'বর্তমানে হাইড করা আছে — সাধারণ ব্যবহারকারীরা দেখবে না (শো করতে ক্লিক করুন)'
                                    : 'বর্তমানে শো করা আছে — সকল ব্যবহারকারী দেখবে (হাইড করতে ক্লিক করুন)'
                                }
                              >
                                <i className={`fa-solid ${isFolderHidden ? 'fa-eye-slash' : 'fa-eye'} text-[9px]`}></i>
                                <span>{isFolderHidden ? 'হাইড' : 'শো'}</span>
                              </button>
                              <button
                                type="button"
                                className="btn-icon-action shrink-0"
                                style={{ padding: '2px 6px', fontSize: '12px', marginLeft: '2px' }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteFolder(fItemForControls);
                                }}
                                title="ফোল্ডার মুছে ফেলুন"
                              >
                                <i className="fa-solid fa-trash text-red-400"></i>
                              </button>
                            </>
                          )}
                        </span>
                        <span style={{ fontSize: '10px', color: '#888' }} className="flex-shrink-0">{tracks.length} টি ভিডিও</span>
                      </div>

                      {/* Folder description under heading (Requirement 2) */}
                      {folderDesc && currentFilter === 'all' && (
                        <div className="bg-[#202035] border-l-2 border-[#00d2ff]/60 px-2.5 py-1.5 rounded-r-lg text-[11px] text-zinc-300 mb-2 leading-relaxed">
                          {folderDesc}
                        </div>
                      )}

                      {tracks.map((track) => {
                        const isDevice = Boolean(track.isDeviceVideo);
                        const isActive = isDevice
                          ? activeDeviceVideoId === track.id
                          : activeDeviceVideoId === null && track.originalIndex === currentIndex;
                        const isDriveTrack = !isDevice && isGoogleDriveTrack(track);
                        const driveThumb = isDriveTrack ? getTrackDriveThumbnailUrl(track) : '';
                        return (
                          <div
                            key={track.id}
                            className={`playlist-item ${isActive ? 'active' : ''}`}
                            onClick={() =>
                              isDevice
                                ? loadAndPlayDeviceTrack(track.id, true)
                                : loadAndPlayTrack(track.originalIndex, true)
                            }
                          >
                            <div className="track-left">
                              {isDevice ? (
                                <div
                                  className={`w-28 h-[63px] sm:w-40 sm:h-[90px] rounded-xl overflow-hidden flex-shrink-0 border bg-[#10101c] relative select-none flex items-center justify-center ${
                                    isActive ? 'border-white/80 shadow-sm' : 'border-emerald-400/50'
                                  }`}
                                >
                                  {track.thumbnailDataUrl ? (
                                    <img
                                      src={track.thumbnailDataUrl}
                                      alt={track.name}
                                      className="w-full h-full object-cover"
                                      draggable={false}
                                    />
                                  ) : (
                                    <i className="fa-solid fa-film text-emerald-300 text-lg"></i>
                                  )}
                                </div>
                              ) : isDriveTrack && driveThumb ? (
                                <div
                                  className={`w-28 h-[63px] sm:w-40 sm:h-[90px] rounded-xl overflow-hidden flex-shrink-0 border bg-[#10101c] relative select-none ${
                                    isActive ? 'border-white/80 shadow-sm' : 'border-amber-500/40'
                                  }`}
                                  onContextMenu={(e) => e.preventDefault()}
                                >
                                  <SafeImage
                                    src={driveThumb}
                                    alt={track.name}
                                    className="w-full h-full object-cover"
                                    fallbackIcon="fa-film"
                                    draggable={false}
                                  />
                                </div>
                              ) : (
                                (() => {
                                  const videoInput = track.videoUrl || track.youtubeId || '';
                                  const p = track.platform || detectVideoPlatform(videoInput);
                                  if (p === 'youtube') {
                                    return (
                                      <YoutubePlaylistThumb
                                        videoInput={videoInput || track.youtubeId || ''}
                                        alt={track.name}
                                        isActive={isActive}
                                      />
                                    );
                                  }
                                  if (p === 'facebook') {
                                    return (
                                      <FacebookPlaylistThumb
                                        videoInput={videoInput}
                                        alt={track.name}
                                        isActive={isActive}
                                      />
                                    );
                                  }
                                  let iconClass = 'fa-brands fa-youtube';
                                  let iconColor = '#ff4b4b';
                                  if (p === 'facebook') {
                                    iconClass = 'fa-brands fa-facebook';
                                    iconColor = '#1877f2';
                                  } else if (p === 'drive') {
                                    iconClass = 'fa-brands fa-google-drive';
                                    iconColor = '#fbbc05';
                                  } else if (p === 'direct') {
                                    iconClass = 'fa-solid fa-file-video';
                                    iconColor = '#00d2ff';
                                  }
                                  return (
                                    <i
                                      className={iconClass}
                                      style={{
                                        fontSize: '20px',
                                        color: isActive ? '#12121e' : iconColor,
                                      }}
                                    ></i>
                                  );
                                })()
                              )}
                              <span className="line-clamp-2 break-words">{track.name}</span>
                              {isDevice && (
                                <span
                                  title="শুধু এই ডিভাইসে সংরক্ষিত"
                                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ml-1 flex items-center gap-1 ${
                                    isActive
                                      ? 'bg-black/25 text-[#062218]'
                                      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                                  }`}
                                >
                                  <i className="fa-solid fa-mobile-screen-button text-[8px]"></i>
                                  <span>ডিভাইস</span>
                                </span>
                              )}
                              {track.description && (
                                <span
                                  title="বিবরণ রয়েছে"
                                  className={`text-[10px] ml-1 ${isActive ? 'text-[#12121e]' : 'text-[#00d2ff]/80'}`}
                                >
                                  <i className="fa-solid fa-align-left"></i>
                                </span>
                              )}
                            </div>
                            <div className="track-right">
                              {isDriveTrack && !effectiveAdminPrivilege && (
                                <span
                                  title="শুধুমাত্র অ্যাডমিন ও কো-অ্যাডমিন দেখতে পারবেন"
                                  className={`text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 ${
                                    isActive ? 'bg-black/20 text-[#12121e]' : 'bg-amber-500/15 text-amber-300'
                                  }`}
                                >
                                  <i className="fa-solid fa-lock text-[9px]"></i>
                                </span>
                              )}
                              {/* Allowed for both Main Admin and Co-Admin */}
                              {effectiveAdminPrivilege && (
                                <>
                                  {!isDevice && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        void handleToggleTrackVisibility(track);
                                      }}
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer shrink-0 mr-1 ${
                                        track.hiddenForUsers
                                          ? isActive
                                            ? 'bg-amber-900/80 text-amber-200 border-amber-300/70 hover:bg-amber-900'
                                            : 'bg-amber-500/20 text-amber-300 border-amber-500/45 hover:bg-amber-500/30'
                                          : isActive
                                            ? 'bg-emerald-950/75 text-emerald-200 border-emerald-200/70 hover:bg-emerald-950'
                                            : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
                                      }`}
                                      title={
                                        track.hiddenForUsers
                                          ? 'বর্তমানে হাইড করা আছে — সাধারণ দর্শকরা দেখবে না (শো করতে ক্লিক করুন)'
                                          : 'বর্তমানে শো করা আছে — সকল দর্শক দেখবে (হাইড করতে ক্লিক করুন)'
                                      }
                                    >
                                      <i
                                        className={`fa-solid ${track.hiddenForUsers ? 'fa-eye-slash' : 'fa-eye'} text-[9px]`}
                                      ></i>
                                      <span>{track.hiddenForUsers ? 'হাইড' : 'শো'}</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="btn-icon-action"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openEditModal(track);
                                    }}
                                    title="এডিট"
                                  >
                                    <i className="fa-solid fa-pen"></i>
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-icon-action"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteTrack(track);
                                    }}
                                    title="মুছুন"
                                  >
                                    <i className="fa-solid fa-trash"></i>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: BOOKS CONTENT ==================== */}
        {activeTab === 'books' && (
          <div>
            {/* 1. Book Filter & Search Bar */}
            <div className="filter-section mt-1 mb-3">
              <div className="search-box">
                <i className="fa-solid fa-magnifying-glass text-[#00d2ff]"></i>
                <input
                  type="text"
                  className="search-input"
                  placeholder="বইয়ের নাম বা ফোল্ডার খুঁজুন..."
                  value={bookSearchQuery}
                  onChange={(e) => setBookSearchQuery(e.target.value)}
                />
              </div>
              <div className="folder-row" style={{ gap: '8px', flexWrap: 'wrap' }}>
                <select
                  className="folder-select"
                  value={currentBookFilter}
                  onChange={(e) => setCurrentBookFilter(e.target.value)}
                >
                  <option value="all">📚 সব বইয়ের ফোল্ডার ({visibleBooks.length})</option>
                  {allBookFolders.map((bf) => {
                    const count = visibleBooks.filter((b) => (b.folder || 'সাধারণ') === bf).length;
                    return (
                      <option key={bf} value={bf}>
                        📁 {bf} ({count})
                      </option>
                    );
                  })}
                </select>
                {effectiveAdminPrivilege && (
                  <>
                    <input
                      key="device-pdf-folder-picker"
                      ref={devicePdfFolderInputRef}
                      type="file"
                      multiple
                      accept="application/pdf,.pdf"
                      style={{ display: 'none' }}
                      {...({
                        webkitdirectory: '',
                        directory: '',
                      } as React.InputHTMLAttributes<HTMLInputElement>)}
                      onChange={(e) => {
                        void handleImportDevicePdfFolder(e.target.files);
                      }}
                    />
                    <button
                      type="button"
                      disabled={isSavingDevicePdf}
                      onClick={() => setBatchImportModalKind('pdf')}
                      className="h-9 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60 transition-all"
                      title="ডিভাইস থেকে এক বা একাধিক ফোল্ডার অথবা ZIP / RAR ফাইল থেকে PDF যোগ করুন (শুধু এই ডিভাইসে সংরক্ষিত থাকবে)"
                    >
                      {devicePdfFolderProgress ? (
                        <>
                          <i className="fa-solid fa-spinner fa-spin"></i>
                          <span>
                            যোগ হচ্ছে {devicePdfFolderProgress.current}/{devicePdfFolderProgress.total}...
                          </span>
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-folder-plus"></i>
                          <span>PDF / ZIP</span>
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>

              {/* Book Folder Description when filtered */}
              {currentBookFilter !== 'all' && getBookFolderDescription(currentBookFilter) && (
                <div className="bg-[#212136] border-l-2 border-[#00d2ff] p-2.5 rounded-r-xl text-xs text-zinc-300 leading-relaxed mt-2">
                  <div className="text-[10px] text-[#00d2ff] font-bold uppercase tracking-wider mb-0.5">
                    বই ফোল্ডার তথ্য
                  </div>
                  <div>{getBookFolderDescription(currentBookFilter)}</div>
                </div>
              )}
            </div>

            {/* 2. Books List Grouped by Folder in CSS Grid View - Show all covers without container scrollbar, optimized for mobile */}
            <div className="mb-4 space-y-4 overflow-visible">
              {Object.keys(groupedBooks).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px', color: '#888', fontSize: '12px' }}>
                  কোনো বই পাওয়া যায়নি
                </div>
              ) : (
                Object.entries(groupedBooks).map(([folderName, folderBooks]) => {
                  const bFolderDesc = getBookFolderDescription(folderName);
                  return (
                    <div key={folderName} className="overflow-visible">
                      <div className="category-heading flex items-center justify-between">
                        <span className="flex items-center gap-1.5 flex-1 min-w-0">
                          <i className="fa-solid fa-folder-open text-[#00d2ff] mr-1"></i>
                          <span className="truncate">বই ফোল্ডার: {folderName}</span>
                          {effectiveAdminPrivilege && (
                            <button
                              type="button"
                              className="btn-icon-action"
                              style={{ padding: '2px 6px', fontSize: '11px', marginLeft: '6px' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                const bfItem = bookFolders.find((bf) => bf.name === folderName) || {
                                  id: folderName.replace(/[^a-zA-Z0-9_\u0980-\u09FF-]/g, '_'),
                                  name: folderName,
                                  description: bFolderDesc || '',
                                };
                                handleStartEditBookFolder(bfItem);
                                setIsBookFolderModalOpen(true);
                              }}
                              title="বই ফোল্ডার নাম ও বিবরণ এডিট করুন"
                            >
                              <i className="fa-solid fa-pen text-[#00d2ff]"></i>
                            </button>
                          )}
                        </span>
                        <span style={{ fontSize: '10px', color: '#888' }} className="flex-shrink-0">{folderBooks.length} টি বই</span>
                      </div>

                      {bFolderDesc && currentBookFilter === 'all' && (
                        <div className="bg-[#202035] border-l-2 border-[#00d2ff]/60 px-2.5 py-1.5 rounded-r-lg text-[11px] text-zinc-300 mb-2 leading-relaxed">
                          {bFolderDesc}
                        </div>
                      )}

                      {/* Responsive CSS Grid of All Book Covers (3 cols mobile, 4 cols desktop, no inner scrollbar) */}
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-3 my-2 overflow-visible">
                        {folderBooks.map((book) => {
                          const isDevicePdf = Boolean(book.isDevicePdf);
                          const isActive = isDevicePdf
                            ? activeDevicePdfId === book.id
                            : activeDevicePdfId === null && book.originalIndex === currentBookIndex;
                          return (
                            <div
                              key={book.id}
                              className={`bg-[#18182b] hover:bg-[#202038] border ${
                                isActive
                                  ? isDevicePdf
                                    ? 'border-emerald-400 bg-[#132620] shadow-md'
                                    : 'border-[#00d2ff] bg-[#1e1e38] shadow-md'
                                  : isDevicePdf
                                    ? 'border-emerald-400/35'
                                    : 'border-white/10'
                              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 flex flex-col items-center text-center cursor-pointer transition-all hover:-translate-y-0.5 relative group`}
                              onClick={() => {
                                if (isDevicePdf) {
                                  setActiveDevicePdfId(book.id);
                                } else {
                                  setActiveDevicePdfId(null);
                                  setCurrentBookIndex(book.originalIndex);
                                }
                                document.getElementById('pdf-reader-section')?.scrollIntoView({ behavior: 'smooth' });
                              }}
                            >
                              {isDevicePdf && (
                                <span
                                  title="শুধু এই ডিভাইসে সংরক্ষিত"
                                  className="absolute top-2 right-2 z-10 text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/90 text-[#052016] shadow flex items-center gap-0.5"
                                >
                                  <i className="fa-solid fa-mobile-screen-button text-[7px]"></i>
                                  <span>ডিভাইস</span>
                                </span>
                              )}
                              {/* Book cover / thumbnail badge with 14cm x 21.6cm aspect ratio — clicking opens the PDF below */}
                              <div className="w-full aspect-[14/21.6] rounded-lg sm:rounded-xl overflow-hidden flex-shrink-0 shadow-lg border border-amber-500/40 bg-[#161626] relative mb-1.5 sm:mb-2 flex items-center justify-center">
                                {isDevicePdf && !book.coverImage ? (
                                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0f2922] to-[#121629] text-emerald-300 p-2">
                                    <i className="fa-solid fa-file-pdf text-2xl sm:text-3xl mb-1"></i>
                                    <span className="text-[9px] text-emerald-200/80 font-semibold">
                                      {book.deviceSize ? formatFileSize(book.deviceSize) : 'PDF'}
                                    </span>
                                  </div>
                                ) : (
                                  <SafeImage
                                    src={book.coverImage}
                                    alt={book.name}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    fallbackIcon="fa-book-open"
                                  />
                                )}
                              </div>

                              <div className="w-full min-w-0">
                                <div className="font-bold text-[10.5px] sm:text-xs text-white leading-tight line-clamp-2">
                                  {book.name}
                                </div>
                                {book.author && (
                                  <div className="text-[9px] sm:text-[10px] text-cyan-300/80 mt-0.5 truncate">
                                    {book.author}
                                  </div>
                                )}
                                {book.description && (
                                  <div className="text-[9px] sm:text-[10px] text-zinc-400 mt-0.5 line-clamp-1 italic hidden sm:block">
                                    {book.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* 3. PDF Reader Viewer & Action Options (at bottom) */}
            <div id="pdf-reader-section" className="pt-2 border-t border-white/10">
              {currentBook ? (
                <div>
                  <div
                    className={`w-full bg-[#0e0e1a] rounded-xl overflow-hidden border shadow-lg relative mb-2 pdf-preview-frame ${
                      currentBook.isDevicePdf ? 'is-device border-emerald-400/45' : 'border-[#00d2ff]/30'
                    }`}
                  >
                    {currentBook.isDevicePdf ? (
                      activeDevicePdfLoading || (!activeDevicePdfBlob && !activeDevicePdfUrl) ? (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-[#111320] text-emerald-300 text-xs gap-2">
                          <i className="fa-solid fa-spinner fa-spin text-xl"></i>
                          <span>PDF লোড হচ্ছে...</span>
                        </div>
                      ) : (
                        <DevicePdfCanvasViewer
                          key={`top-device-${currentBook.id}`}
                          blob={activeDevicePdfBlob}
                          fallbackUrl={activeDevicePdfUrl || undefined}
                          title={currentBook.name}
                        />
                      )
                    ) : (
                      <iframe
                        key={`top-${bookViewerMode}-${currentBook.id}`}
                        src={
                          bookViewerMode === 'drive'
                            ? getEmbedPdfUrl(currentBook.url)
                            : getDocsViewerEmbedUrl(currentBook.url)
                        }
                        className="w-full h-full border-0 bg-[#161622]"
                        title={currentBook.name}
                        allow="autoplay; fullscreen"
                      >
                        এই ব্রাউজারে সরাসরি পিডিএফ প্রদর্শিত হচ্ছে না। অনুগ্রহ করে{' '}
                        <a
                          href={getDriveDirectViewUrl(currentBook.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#00d2ff] underline font-semibold"
                        >
                          গুগল ড্রাইভ বা নতুন ট্যাবে পড়ুন
                        </a>।
                      </iframe>
                    )}
                  </div>

                  {/* Device PDF / Google Drive Guidance Notice */}
                  {currentBook.isDevicePdf ? (
                    <div className="w-full bg-emerald-500/10 border border-emerald-400/30 rounded-xl px-3 py-1.5 mb-2 text-[11px] text-emerald-200 flex items-center gap-1.5">
                      <i className="fa-solid fa-shield-halved text-emerald-300 text-xs flex-shrink-0"></i>
                      <span>
                        শুধু এই ডিভাইসে সংরক্ষিত। বড় করে পড়তে <strong>'পড়তে ক্লিক করুন'</strong> চাপুন বা প্রয়োজনে <strong>'ডাউনলোড'</strong> করুন।
                      </span>
                    </div>
                  ) : extractDriveId(currentBook.url) ? (
                    <div className="w-full bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-1.5 mb-2 text-[11px] text-amber-200/90 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <i className="fa-solid fa-circle-info text-amber-400 text-xs flex-shrink-0"></i>
                        <span>
                          প্রিভিউ না আসলে <strong>'বিকল্প ডক্স'</strong> বা <strong>'ড্রাইভে খুলুন'</strong> চাপুন।
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {/* Book Action Bar (Read & Download & Admin Edit/Delete) */}
                  <div className="flex items-center justify-center gap-2 flex-wrap mb-2">
                    {/* Engine Switcher (Cloud / Drive books only) */}
                    {!currentBook.isDevicePdf && (
                      <div className="flex items-center bg-[#1c1c30] p-0.5 rounded-full border border-white/10 text-xs">
                        <button
                          type="button"
                          onClick={() => setBookViewerMode('drive')}
                          className={`px-2.5 py-1 rounded-full transition-all text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                            bookViewerMode === 'drive'
                              ? 'bg-amber-500 text-black font-bold shadow'
                              : 'text-zinc-300 hover:text-white'
                          }`}
                        >
                          <i className="fa-brands fa-google-drive"></i>
                          <span>ড্রাইভ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBookViewerMode('docs')}
                          className={`px-2.5 py-1 rounded-full transition-all text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                            bookViewerMode === 'docs'
                              ? 'bg-amber-500 text-black font-bold shadow'
                              : 'text-zinc-300 hover:text-white'
                          }`}
                          title="বিকল্প গুগল ডক্স ভিউয়ার"
                        >
                          <i className="fa-solid fa-file-pdf"></i>
                          <span>বিকল্প ডক্স</span>
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsFullscreenReaderOpen(true)}
                      className="bg-[#00d2ff] hover:bg-cyan-400 text-[#12121e] px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
                    >
                      <i className="fa-solid fa-book-open text-xs"></i>
                      <span>পড়তে ক্লিক করুন</span>
                    </button>

                    {!currentBook.isDevicePdf && (
                      <a
                        href={getDriveDirectViewUrl(currentBook.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-[#25253b] hover:bg-[#00d2ff] hover:text-[#12121e] text-[#00d2ff] border border-[#00d2ff]/40 px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
                        title="সরাসরি গুগল ড্রাইভে খুলুন"
                      >
                        <i className="fa-solid fa-arrow-up-right-from-square"></i>
                        <span>ড্রাইভে খুলুন</span>
                      </a>
                    )}

                    <a
                      href={
                        currentBook.isDevicePdf
                          ? activeDevicePdfUrl || undefined
                          : getDownloadPdfUrl(currentBook.url)
                      }
                      target={currentBook.isDevicePdf ? undefined : '_blank'}
                      rel={currentBook.isDevicePdf ? undefined : 'noopener noreferrer'}
                      download={currentBook.isDevicePdf ? `${currentBook.name}.pdf` : true}
                      className="bg-emerald-500/20 hover:bg-emerald-500 hover:text-white text-emerald-300 border border-emerald-500/40 px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
                    >
                      <i className="fa-solid fa-download"></i>
                      <span>ডাউনলোড</span>
                    </a>

                    {currentBook.coverImage && (
                      <button
                        type="button"
                        onClick={() => setCoverPreviewModalImage(currentBook.coverImage || null)}
                        className="bg-purple-500/20 hover:bg-purple-500 hover:text-white text-purple-300 border border-purple-500/40 px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
                        title="বইয়ের কভার দেখতে ক্লিক করুন"
                      >
                        <i className="fa-solid fa-image"></i>
                        <span>কভার ছবি</span>
                      </button>
                    )}

                    {/* Admin Edit & Delete Icons */}
                    {effectiveAdminPrivilege && (
                      <div className="flex items-center gap-1.5 bg-[#202038] px-3 py-1.5 rounded-full border border-white/10">
                        <button
                          type="button"
                          onClick={() => openEditBookModal(currentBook)}
                          className="text-cyan-300 hover:text-white text-xs cursor-pointer px-1"
                          title="বই এডিট করুন"
                        >
                          <i className="fa-solid fa-pen"></i>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBook(currentBook)}
                          className="text-red-400 hover:text-red-300 text-xs cursor-pointer px-1"
                          title="বই মুছুন"
                        >
                          <i className="fa-solid fa-trash"></i>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Book Info Line */}
                  <div className="text-center my-2 px-2">
                    <div className="text-xs font-bold text-white bg-[#1b1b2f] border border-[#00d2ff]/30 rounded-xl px-3 py-2 inline-block shadow">
                      {currentBook.name} | {currentBook.author || 'শাহানী রাজীব'}
                    </div>
                  </div>

                  {/* Optional Book Description / Purchase Notice */}
                  {currentBook.description?.trim() && (
                    <div className="bg-[#24243b]/95 border border-[#00d2ff]/30 rounded-xl p-3 my-2 text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap shadow-inner relative overflow-hidden">
                      <div className="text-[11px] font-bold text-[#00d2ff] mb-1 flex items-center gap-1.5">
                        <i className="fa-solid fa-circle-info"></i>
                        <span>বইয়ের বিবরণ / নির্দেশিকা:</span>
                      </div>
                      <p className="text-zinc-200 text-xs leading-relaxed m-0">{currentBook.description}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-[#202033] p-6 rounded-2xl text-center text-zinc-400 text-xs border border-white/5 my-3">
                  কোনো বই নির্বাচিত নেই
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: BILL BUILDER ==================== */}
        {activeTab === 'bill' && (
          <div className="pt-1">
            <MagicBillBuilder />
          </div>
        )}

        {/* ==================== TAB 4: RECEIPT (AND STANDALONE KHOSRA) ==================== */}
        {(activeTab === 'receipt' || activeTab === 'drafts') && (
          <div className="pt-1">
            {activeTab === 'receipt' ? (
              <KhosraMoneyReceiptView />
            ) : (
              <KhosraNotepad standaloneMode={standaloneApp === 'khosra'} />
            )}
          </div>
        )}

        {/* ==================== TAB 4: CONTACTS VIEW ==================== */}
        {activeTab === 'contacts' && (
          <div className="bg-[#141424] border border-[#00d2ff]/30 rounded-2xl p-4 text-center space-y-4 my-3">
            {/* Top Search Input with Google-like Autocomplete Suggestions Dropdown */}
            <div id="contact-search-wrapper" className="relative w-full">
              <div className="search-box w-full">
                <i className="fa-solid fa-magnifying-glass text-[#00d2ff]"></i>
                <input
                  type="text"
                  className="search-input w-full"
                  placeholder="ম্যাজিসিয়ানের নাম দিয়ে খুঁজুন..."
                  value={contactSearchQuery}
                  onFocus={() => setIsContactDropdownOpen(true)}
                  onChange={(e) => {
                    setContactSearchQuery(e.target.value);
                    setIsContactDropdownOpen(true);
                  }}
                />
                {contactSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setContactSearchQuery('');
                      setIsContactDropdownOpen(false);
                    }}
                    className="text-zinc-400 hover:text-white px-2"
                    title="মুছে ফেলুন"
                  >
                    <i className="fa-solid fa-xmark"></i>
                  </button>
                )}
              </div>

              {/* Search Dropdown Suggestions (Click to open Card View) */}
              {isContactDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-[#18182d] border border-[#00d2ff]/40 rounded-xl shadow-2xl max-h-60 overflow-y-auto text-left divide-y divide-white/5">
                  {displayedContacts.length === 0 ? (
                    <div className="p-3 text-xs text-zinc-400 text-center">
                      কোনো ম্যাজিসিয়ান পাওয়া যায়নি
                    </div>
                  ) : (
                    displayedContacts.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedContactId(c.id);
                          setActiveCardContactId(c.id);
                          setIsContactDropdownOpen(false);
                        }}
                        className="w-full px-3 py-2.5 flex items-center gap-3 hover:bg-[#232342] transition-colors cursor-pointer text-left"
                      >
                        <SafeImage
                          src={c.photo}
                          alt={c.name}
                          className="w-8 h-8 rounded-full object-cover border border-[#00d2ff]/40 flex-shrink-0"
                          fallbackIcon="fa-user"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-white truncate">{c.name}</div>
                          {(c.phone || c.otherInfo) && (
                            <div className="text-[10px] text-zinc-400 truncate">
                              {c.phone || c.otherInfo}
                            </div>
                          )}
                        </div>
                        <span className="text-[10px] text-[#00d2ff] font-semibold flex-shrink-0">
                          কার্ড দেখুন
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Selected Contact Card View (Opens when clicked from search bar or table row) */}
            {selectedContact && (
              <div className="bg-[#1b1b2d] border border-[#00d2ff]/50 rounded-2xl p-6 max-w-lg mx-auto shadow-2xl relative animate-in fade-in duration-150">
                <button
                  type="button"
                  onClick={() => setActiveCardContactId(null)}
                  className="absolute top-4 left-4 px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-200 text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer"
                  title="কার্ড বন্ধ করুন"
                >
                  <i className="fa-solid fa-xmark"></i>
                  <span>বন্ধ করুন</span>
                </button>

                {effectiveAdminPrivilege && (
                  <div className="absolute top-4 right-4 flex items-center gap-1.5">
                    <button
                      onClick={() => openEditContactModal(selectedContact)}
                      className="w-8 h-8 rounded-xl bg-cyan-500/20 hover:bg-cyan-500 hover:text-black text-cyan-300 flex items-center justify-center transition-all shadow"
                      title="এডিট কন্টাক্ট"
                    >
                      <i className="fa-solid fa-pen text-xs"></i>
                    </button>
                    {effectiveMainAdmin && (
                      <button
                        onClick={() => handleDeleteContact(selectedContact)}
                        className="w-8 h-8 rounded-xl bg-red-500/20 hover:bg-red-500 hover:text-white text-red-300 flex items-center justify-center transition-all shadow"
                        title="ডিলিট কন্টাক্ট"
                      >
                        <i className="fa-solid fa-trash text-xs"></i>
                      </button>
                    )}
                  </div>
                )}

                <div className="mb-3 mt-4 flex justify-center">
                  <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-[#00d2ff] shadow-xl bg-[#10101c]">
                    <SafeImage
                      src={selectedContact.photo}
                      alt={selectedContact.name}
                      className="w-full h-full object-cover"
                      fallbackIcon="fa-user"
                    />
                  </div>
                </div>

                <h3 className="text-lg font-bold text-white mb-1">{selectedContact.name}</h3>
                {selectedContact.otherInfo && (
                  <p className="text-xs text-cyan-300/90 mb-4 italic">{selectedContact.otherInfo}</p>
                )}

                <div className="space-y-2 text-left max-w-sm mx-auto pt-2 border-t border-white/10">
                  {selectedContact.phone && (
                    <a
                      href={`https://wa.me/${selectedContact.phone.replace(/[^0-9]/g, '').startsWith('01') ? '88' + selectedContact.phone.replace(/[^0-9]/g, '') : selectedContact.phone.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 bg-[#12121e] hover:bg-[#1a1a2e] border border-white/10 px-4 py-2.5 rounded-xl text-xs text-zinc-200 transition-colors shadow-sm group"
                    >
                      <i className="fa-brands fa-whatsapp text-[#25d366] text-lg w-6 text-center group-hover:scale-110 transition-transform"></i>
                      <span className="font-semibold flex-1">{selectedContact.phone}</span>
                      <span className="text-[10px] text-emerald-400/90 font-medium bg-emerald-500/10 px-2 py-0.5 rounded-md">মেসেজ দিন</span>
                    </a>
                  )}

                  {selectedContact.email && (
                    <a
                      href={`mailto:${selectedContact.email}`}
                      className="flex items-center gap-3 bg-[#12121e] hover:bg-[#1a1a2e] border border-white/10 px-4 py-2.5 rounded-xl text-xs text-zinc-200 transition-colors shadow-sm"
                    >
                      <i className="fa-solid fa-envelope text-[#ea4335] text-base w-6 text-center"></i>
                      <span className="font-semibold flex-1 truncate">{selectedContact.email}</span>
                      <span className="text-[10px] text-zinc-400">মেইল</span>
                    </a>
                  )}

                  {selectedContact.facebook && (
                    <a
                      href={selectedContact.facebook}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 bg-[#12121e] hover:bg-[#1a1a2e] border border-white/10 px-4 py-2.5 rounded-xl text-xs text-zinc-200 transition-colors shadow-sm"
                    >
                      <i className="fa-brands fa-facebook text-[#1877f2] text-base w-6 text-center"></i>
                      <span className="font-semibold flex-1 truncate">ফেসবুক প্রোফাইল / পেজ</span>
                      <i className="fa-solid fa-arrow-up-right-from-square text-[10px] text-zinc-500"></i>
                    </a>
                  )}

                  {selectedContact.youtube && (
                    <a
                      href={selectedContact.youtube}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 bg-[#12121e] hover:bg-[#1a1a2e] border border-white/10 px-4 py-2.5 rounded-xl text-xs text-zinc-200 transition-colors shadow-sm"
                    >
                      <i className="fa-brands fa-youtube text-[#ff0000] text-base w-6 text-center"></i>
                      <span className="font-semibold flex-1 truncate">ইউটিউব চ্যানেল</span>
                      <i className="fa-solid fa-arrow-up-right-from-square text-[10px] text-zinc-500"></i>
                    </a>
                  )}

                  {selectedContact.website && (
                    <a
                      href={selectedContact.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 bg-[#12121e] hover:bg-[#1a1a2e] border border-white/10 px-4 py-2.5 rounded-xl text-xs text-zinc-200 transition-colors shadow-sm"
                    >
                      <i className="fa-solid fa-globe text-[#00d2ff] text-base w-6 text-center"></i>
                      <span className="font-semibold flex-1 truncate">অফিশিয়াল ওয়েবসাইট</span>
                      <i className="fa-solid fa-arrow-up-right-from-square text-[10px] text-zinc-500"></i>
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Always-Visible All Contacts Table View (Sorted A - Z) */}
            <div>
              <div className="flex items-center justify-between px-1 mb-1.5 text-[11px] text-zinc-400">
                <span className="font-semibold text-[#00d2ff]">
                  <i className="fa-solid fa-table mr-1"></i>
                  সকল কন্টাক্ট তালিকা (A - Z ক্রমানুসারে: {sortedContacts.length} জন)
                </span>
                <span>নামে ক্লিক করে কার্ড দেখুন</span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#10101c]">
                <table className="w-full text-left text-xs text-zinc-300">
                  <thead className="bg-[#1b1b2d] text-[#00d2ff] border-b border-white/10 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-3 w-10">#</th>
                      <th className="p-3">ছবি ও নাম</th>
                      <th className="p-3">মোবাইল</th>
                      <th className="p-3">ই-মেইল</th>
                      <th className="p-3">সোশ্যাল লিংক</th>
                      {effectiveAdminPrivilege && <th className="p-3 text-right">অ্যাকশন</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {sortedContacts.length === 0 ? (
                      <tr>
                        <td colSpan={effectiveAdminPrivilege ? 6 : 5} className="p-4 text-center text-zinc-500">
                          কোনো কন্টাক্ট পাওয়া যায়নি
                        </td>
                      </tr>
                    ) : (
                      sortedContacts.map((c, idx) => (
                        <tr
                          key={c.id}
                          onClick={() => {
                            setSelectedContactId(c.id);
                            setActiveCardContactId(c.id);
                          }}
                          className={`hover:bg-[#18182b] transition-colors cursor-pointer ${
                            selectedContact?.id === c.id ? 'bg-[#1a2238]' : ''
                          }`}
                        >
                          <td className="p-3 text-zinc-500 font-mono text-[11px]">{idx + 1}</td>
                          <td className="p-3 flex items-center gap-2.5">
                            <SafeImage
                              src={c.photo}
                              alt={c.name}
                              className="w-8 h-8 rounded-full object-cover border border-[#00d2ff]/40 flex-shrink-0"
                              fallbackIcon="fa-user"
                            />
                            <span className="font-bold text-white">{c.name}</span>
                          </td>
                          <td className="p-3" onClick={(e) => e.stopPropagation()}>
                            {c.phone ? (
                              <a
                                href={`https://wa.me/${c.phone.replace(/[^0-9]/g, '').startsWith('01') ? '88' + c.phone.replace(/[^0-9]/g, '') : c.phone.replace(/[^0-9]/g, '')}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-zinc-200 hover:text-[#25d366] transition-colors"
                                title="হোয়াটসঅ্যাপে মেসেজ পাঠান"
                              >
                                <i className="fa-brands fa-whatsapp text-[#25d366] text-sm"></i>
                                <span>{c.phone}</span>
                              </a>
                            ) : (
                              'N/A'
                            )}
                          </td>
                          <td className="p-3">{c.email || 'N/A'}</td>
                          <td className="p-3" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center gap-2">
                              {c.facebook && (
                                <a href={c.facebook} target="_blank" rel="noopener noreferrer" className="text-[#1877f2] hover:scale-110" title="Facebook">
                                  <i className="fa-brands fa-facebook text-sm"></i>
                                </a>
                              )}
                              {c.youtube && (
                                <a href={c.youtube} target="_blank" rel="noopener noreferrer" className="text-[#ff0000] hover:scale-110" title="YouTube">
                                  <i className="fa-brands fa-youtube text-sm"></i>
                                </a>
                              )}
                              {c.website && (
                                <a href={c.website} target="_blank" rel="noopener noreferrer" className="text-[#00d2ff] hover:scale-110" title="Website">
                                  <i className="fa-solid fa-globe text-sm"></i>
                                </a>
                              )}
                            </div>
                          </td>
                          {effectiveAdminPrivilege && (
                            <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => openEditContactModal(c)}
                                  className="p-1.5 bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500 hover:text-black rounded-lg transition-all"
                                  title="এডিট"
                                >
                                  <i className="fa-solid fa-pen text-[10px]"></i>
                                </button>
                                {effectiveMainAdmin && (
                                  <button
                                    onClick={() => handleDeleteContact(c)}
                                    className="p-1.5 bg-red-500/20 text-red-300 hover:bg-red-500 hover:text-white rounded-lg transition-all"
                                    title="ডিলিট"
                                  >
                                    <i className="fa-solid fa-trash text-[10px]"></i>
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 5: GIMMICK MARKETPLACE ==================== */}
        {activeTab === 'gimmick' && (
          <div className="bg-[#141424] border border-[#00d2ff]/30 rounded-2xl p-3 sm:p-4 my-3">
            <GimmickPage
              hasAdminPrivilege={effectiveAdminPrivilege}
              isMainAdmin={effectiveMainAdmin}
              showToast={showToast}
              workspaceToken={workspaceToken}
              workspaceUserEmail={workspaceUserEmail}
              isConnectingWorkspace={isConnectingWorkspace}
              ensureWorkspaceToken={ensureWorkspaceToken}
              onWorkspaceTokenInvalidated={resetWorkspaceToken}
              getCachedToken={getWorkspaceAccessToken}
              openAddSignal={gimmickAddSignal}
              serverGimmicks={serverGimmicks}
              onSyncGimmicks={(items) =>
                syncCatalogCollection('gimmicks', items, 'raj_tutorial_gimmicks_v1')
              }
            />
          </div>
        )}

        {/* ==================== TAB 6: PORTFOLIO ==================== */}
        {activeTab === 'portfolio' && (
          <div className="pt-1">
            <PortfolioView />
          </div>
        )}

        {/* ==================== TAB 7: BUSINESS PROPOSAL ==================== */}
        {activeTab === 'business' && (
          <div className="pt-1">
            <BusinessProposalView />
          </div>
        )}

        {/* ==================== TAB 8: BUDGET PROPOSAL ==================== */}
        {activeTab === 'budget' && (
          <div className="pt-1">
            <BudgetProposalView />
          </div>
        )}

        {/* Social Media Links at Bottom */}
        <div className="mt-4 pt-3.5 border-t border-white/10 flex flex-col items-center gap-2.5">
          <span className="text-[11px] text-zinc-300 font-semibold tracking-wide">
            যোগাযোগ ও সোশ্যাল মিডিয়া
          </span>
          <div className="flex items-center justify-center gap-1.5 sm:gap-2.5 flex-nowrap max-w-full">
            {SOCIAL_ITEMS.map((item) => (
              <a
                key={item.name}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-[30px] h-[30px] sm:w-9 sm:h-9 shrink-0 rounded-full bg-[#1e1e33] text-zinc-300 border border-white/10 flex items-center justify-center text-xs sm:text-sm transition-all duration-200 hover:bg-[#00d2ff] hover:text-[#0d0d17] hover:border-[#00d2ff] hover:-translate-y-0.5 hover:shadow-lg hover:shadow-cyan-500/25"
                title={item.name}
                aria-label={item.name}
              >
                <i className={item.icon}></i>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* ========================== MODALS ============================ */}
      {/* ============================================================== */}

      {/* Admin / Co-Admin Login & First-Run Setup Modal */}
      {isLoginModalOpen && (
        <div className="modal-overlay" id="loginModal">
          <div className="modal-card" style={{ maxWidth: '395px' }}>
            <div className="modal-header">
              <h3>
                <i className="fa-solid fa-user-shield text-[#00d2ff]"></i>{' '}
                {adminStatus.needsSetup ? 'এডমিন পাসওয়ার্ড সেটআপ' : 'এডমিন / কো-এডমিন লগইন'}
              </h3>
              <button
                className="modal-close"
                onClick={() => {
                  setIsLoginModalOpen(false);
                  setLoginError('');
                  setSetupConfirmPassword('');
                }}
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleLoginSubmit}>
              <div className="modal-body">
                {adminAuthConfigured && (
                  <div className="mb-3 pb-3 border-b border-white/10 space-y-1.5">
                    <button
                      type="button"
                      disabled={isSubmittingAuth}
                      onClick={() => void handleConnectCloudAdmin()}
                      className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 text-[#041815] font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-all"
                    >
                      <i className="fa-brands fa-google text-sm"></i>
                      <span>গুগল দিয়ে অ্যাডমিন লগইন (স্থায়ী ক্লাউড সেভ)</span>
                    </button>
                    <p className="text-[10px] text-emerald-300/90 text-center leading-snug">
                      সব ডিভাইসে হোম ও সাইট টেক্সট স্থায়ীভাবে সংরক্ষণের জন্য গুগল অ্যাকাউন্ট ({FIREBASE_OWNER_EMAIL}) ব্যবহার করুন।
                    </p>
                  </div>
                )}

                {loginError && (
                  <div className="bg-red-500/20 border border-red-500/50 text-red-300 text-xs px-3 py-2 rounded-lg mb-3 flex items-center gap-2">
                    <i className="fa-solid fa-circle-exclamation text-sm shrink-0"></i>
                    <span>{loginError}</span>
                  </div>
                )}

                {adminAuthConfigured &&
                adminStatus.backendAvailable === false &&
                !showPasswordFallbackForm ? (
                  <div className="bg-sky-500/12 border border-sky-400/30 text-sky-100 text-xs px-3 py-2.5 rounded-xl mb-1 leading-relaxed flex flex-col gap-2">
                    <span>
                      এই ইনস্টল করা অ্যাপের হোস্টিংয়ে সার্ভার পাসওয়ার্ড লগইন চালু নেই। তাই উপরে সবুজ{' '}
                      <strong>“গুগল দিয়ে অ্যাডমিন লগইন”</strong> বাটনে ক্লিক করে{' '}
                      <strong>{FIREBASE_OWNER_EMAIL}</strong> দিয়ে সরাসরি লগইন করুন।
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPasswordFallbackForm(true)}
                      className="self-start text-[11px] font-semibold text-zinc-300 underline hover:text-white cursor-pointer"
                    >
                      ইমেইল ও পাসওয়ার্ড ফর্ম দেখুন
                    </button>
                  </div>
                ) : (
                  <>
                    {adminStatus.needsSetup ? (
                      <div className="bg-cyan-500/15 border border-cyan-500/35 text-cyan-200 text-xs px-3 py-2.5 rounded-xl mb-3 leading-relaxed">
                        প্রথমবার ব্যবহারের জন্য মূল এডমিন (<strong>{adminStatus.adminEmail}</strong>)-এর পাসওয়ার্ড সেট করুন। একবার সেট করার পর এই পাসওয়ার্ড দিয়েই লগইন করতে পারবেন।
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-300 mb-3 leading-relaxed">
                        অথবা ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন:
                      </p>
                    )}

                    <div className="form-group">
                      <label htmlFor="admin-email">ইমেইল এড্রেস:</label>
                      <input
                        id="admin-email"
                        autoComplete="username"
                        type="email"
                        className="form-control"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder={adminStatus.adminEmail || OWNER_EMAIL}
                        readOnly={adminStatus.needsSetup}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="admin-password">
                        {adminStatus.needsSetup ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর):' : 'পাসওয়ার্ড:'}
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="admin-password"
                          autoComplete={adminStatus.needsSetup ? 'new-password' : 'current-password'}
                          type={showPassword ? 'text' : 'password'}
                          className="form-control"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="পাসওয়ার্ড দিন..."
                          required
                          autoFocus={adminStatus.backendAvailable !== false}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          className="absolute right-3 text-zinc-400 hover:text-white text-xs cursor-pointer"
                          title={showPassword ? 'লুকান' : 'দেখুন'}
                        >
                          <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                        </button>
                      </div>
                    </div>

                    {adminStatus.needsSetup && (
                      <div className="form-group">
                        <label htmlFor="admin-password-confirm">পাসওয়ার্ড নিশ্চিত করুন:</label>
                        <input
                          id="admin-password-confirm"
                          autoComplete="new-password"
                          type={showPassword ? 'text' : 'password'}
                          className="form-control"
                          value={setupConfirmPassword}
                          onChange={(e) => setSetupConfirmPassword(e.target.value)}
                          placeholder="পুনরায় পাসওয়ার্ড দিন..."
                          required
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => {
                    setIsLoginModalOpen(false);
                    setLoginError('');
                    setSetupConfirmPassword('');
                    setShowPasswordFallbackForm(false);
                  }}
                >
                  বাতিল
                </button>
                {!(
                  adminAuthConfigured &&
                  adminStatus.backendAvailable === false &&
                  !showPasswordFallbackForm
                ) && (
                  <button type="submit" className="btn-submit" disabled={isSubmittingAuth}>
                    {isSubmittingAuth
                      ? 'যাচাই হচ্ছে...'
                      : adminStatus.needsSetup
                      ? 'সেটআপ ও লগইন'
                      : 'লগইন করুন'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Co-Admin Management Modal (Main Admin Only) */}
      {isMainAdmin && isCoAdminModalOpen && (
        <div className="modal-overlay" id="coAdminModal">
          <div className="modal-card" style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <h3>
                <i className="fa-solid fa-users-gear text-purple-400"></i> কো-এডমিন পরিচালনা
              </h3>
              <button
                className="modal-close"
                onClick={() => setIsCoAdminModalOpen(false)}
              >
                &times;
              </button>
            </div>

            <div className="modal-body">
              <p className="text-[11px] text-zinc-300 mb-3 leading-relaxed">
                কো-এডমিনের ইমেইল ও পাসওয়ার্ড সেট করুন। তারা উক্ত ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করতে পারবেন।
              </p>

              {coAdminFormError && (
                <div className="bg-red-500/20 border border-red-500/50 text-red-300 text-xs px-3 py-1.5 rounded-lg mb-3">
                  {coAdminFormError}
                </div>
              )}

              {/* Add New Co-Admin Form */}
              <form
                onSubmit={handleAddCoAdmin}
                className="bg-[#27273d] p-3 rounded-xl border border-purple-500/25 mb-4"
              >
                <div className="text-xs font-bold text-purple-300 mb-2 flex items-center gap-1.5">
                  <i className="fa-solid fa-user-plus"></i> নতুন কো-এডমিন তৈরি করুন:
                </div>

                <div className="form-group mb-2">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="নাম বা নোট (ঐচ্ছিক, যেমন: আরিফ - সহকর্মী)"
                    value={newCoAdminNote}
                    onChange={(e) => setNewCoAdminNote(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                  <div>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="কো-এডমিন ইমেইল..."
                      value={newCoAdminEmail}
                      onChange={(e) => setNewCoAdminEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <input
                      type="password"
                      className="form-control"
                      placeholder="পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)..."
                      value={newCoAdminPassword}
                      onChange={(e) => setNewCoAdminPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn-submit w-full"
                  style={{
                    background: 'linear-gradient(90deg, #9333ea, #00d2ff)',
                    color: '#fff',
                    padding: '7px 12px',
                  }}
                >
                  <i className="fa-solid fa-plus mr-1"></i> কো-এডমিন যুক্ত করুন
                </button>
              </form>

              {/* Co-Admins List */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-zinc-300 flex justify-between items-center px-1">
                  <span>সক্রিয় কো-এডমিন তালিকা:</span>
                  <span className="text-[10px] text-zinc-400">({coAdmins.length} জন)</span>
                </div>

                {coAdmins.length === 0 ? (
                  <div className="text-center py-4 bg-[#232338] rounded-xl text-zinc-400 text-xs">
                    এখনও কোনো কো-এডমিন যুক্ত করা হয়নি।
                  </div>
                ) : (
                  coAdmins.map((ca) => (
                    <div
                      key={ca.id}
                      className="bg-[#242438] border border-white/5 p-2.5 rounded-xl flex justify-between items-center text-xs"
                    >
                      <div className="overflow-hidden mr-2">
                        <div className="font-bold text-white flex items-center gap-1.5 truncate">
                          <i className="fa-solid fa-user-check text-purple-400 text-[11px]"></i>
                          <span>{ca.email}</span>
                        </div>
                        <div className="text-[10px] text-zinc-400 flex items-center gap-2 mt-0.5">
                          {ca.note && <span>নোট: {ca.note}</span>}

                        </div>
                      </div>

                      <button
                        className="btn-icon-action"
                        onClick={() => handleDeleteCoAdmin(ca.id, ca.email)}
                        title="কো-এডমিন মুছুন"
                        style={{ color: '#ff6666' }}
                      >
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn-cancel"
                onClick={() => setIsCoAdminModalOpen(false)}
              >
                সম্পন্ন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Video Folder Manager Modal (with Text/Description - Requirement 2) */}
      {hasAdminPrivilege && isFolderModalOpen && (
        <div className="modal-overlay" id="folderModal">
          <div className="modal-card">
            <div className="modal-header">
              <h3>
                <i className="fa-solid fa-folder-tree"></i> ভিডিও ক্যাটাগরি ও বিবরণ
              </h3>
              <button className="modal-close" onClick={() => setIsFolderModalOpen(false)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              {/* Create New Folder with optional description */}
              <div className="bg-[#26263d] p-3 rounded-xl border border-white/5 mb-3">
                <div className="text-xs font-bold text-[#00d2ff] mb-2">
                  <i className="fa-solid fa-plus-circle mr-1"></i> নতুন ভিডিও ফোল্ডার তৈরি:
                </div>
                <div className="form-group mb-2">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="ফোল্ডারের নাম (যেমন: গণিত ম্যাজিক)..."
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                  />
                </div>
                <div className="form-group mb-2">
                  <textarea
                    className="form-control"
                    rows={2}
                    placeholder="ফোল্ডার বিবরণ / টেক্সট (ঐচ্ছিক)..."
                    value={newFolderDesc}
                    onChange={(e) => setNewFolderDesc(e.target.value)}
                  />
                </div>
                <button className="btn-submit w-full" onClick={handleCreateFolder}>
                  ফোল্ডার তৈরি করুন
                </button>
              </div>

              {/* Edit Existing Folder Sub-Form */}
              {editingFolderId && (
                <div className="bg-[#2f2f4a] p-3 rounded-xl border border-[#00d2ff]/40 mb-3">
                  <div className="text-xs font-bold text-[#00d2ff] mb-2 flex items-center justify-between">
                    <span>ফোল্ডার তথ্য পরিবর্তন:</span>
                    <button
                      className="text-zinc-400 hover:text-white text-xs"
                      onClick={() => setEditingFolderId(null)}
                    >
                      বাতিল
                    </button>
                  </div>
                  <div className="form-group mb-2">
                    <input
                      type="text"
                      className="form-control"
                      value={editFolderName}
                      onChange={(e) => setEditFolderName(e.target.value)}
                    />
                  </div>
                  <div className="form-group mb-2">
                    <textarea
                      className="form-control"
                      rows={2}
                      placeholder="ফোল্ডার বিবরণ / টেক্সট..."
                      value={editFolderDesc}
                      onChange={(e) => setEditFolderDesc(e.target.value)}
                    />
                  </div>
                  <button className="btn-submit w-full" onClick={handleSaveEditFolder}>
                    আপডেট সংরক্ষণ করুন
                  </button>
                </div>
              )}

              {/* Folder list */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-zinc-300">বিদ্যমান ফোল্ডারসমূহ:</div>
                {folders.map((f) => {
                  const count = videos.filter((t) => t.folder === f.name).length;
                  return (
                    <div
                      key={f.id}
                      className="bg-[#242438] p-2.5 rounded-xl border border-white/5 flex flex-col gap-1 text-xs"
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <strong className="text-[#00d2ff]">📁 {f.name}</strong>{' '}
                          <span className="text-[10px] text-zinc-400">({count}টি ভিডিও)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleFolderVisibility(f)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer ${
                              f.hiddenForUsers
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/45 hover:bg-amber-500/30'
                                : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
                            }`}
                            title={f.hiddenForUsers ? 'শো করুন' : 'হাইড করুন'}
                          >
                            <i className={`fa-solid ${f.hiddenForUsers ? 'fa-eye-slash' : 'fa-eye'} text-[9px]`}></i>
                            <span>{f.hiddenForUsers ? 'হাইড' : 'শো'}</span>
                          </button>
                          <button
                            className="btn-icon-action"
                            onClick={() => handleStartEditFolder(f)}
                            title="এডিট"
                          >
                            <i className="fa-solid fa-pen text-xs"></i>
                          </button>
                          <button
                            className="btn-icon-action"
                            onClick={() => handleDeleteFolder(f)}
                            title="মুছুন"
                            style={{ color: '#ff6666' }}
                          >
                            <i className="fa-solid fa-trash text-xs"></i>
                          </button>
                        </div>
                      </div>
                      {f.description && (
                        <div className="text-[10px] text-zinc-300 bg-black/20 p-1.5 rounded">
                          {f.description}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => setIsFolderModalOpen(false)}>
                সম্পন্ন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Video Modal (with YouTube / Facebook / Google Drive / Device-Local Support) */}
      {effectiveAdminPrivilege && isAddTrackModalOpen && (
        <div className="modal-overlay" id="addTrackModal">
          <div className="modal-card">
            <div className="modal-header">
              <h3>
                <i className="fa-solid fa-film text-[#00d2ff]"></i> ভিডিও যোগ করুন (YouTube / Facebook / Drive / Device)
              </h3>
              <button
                className="modal-close"
                disabled={isSavingDeviceVideo}
                onClick={() => setIsAddTrackModalOpen(false)}
              >
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>ক্যাটাগরি / ফোল্ডার নির্বাচন:</label>
                <select
                  className="form-control"
                  value={modalSelectedFolder}
                  onChange={(e) => setModalSelectedFolder(e.target.value)}
                >
                  {allVideoFolders.map((f) => (
                    <option key={f} value={f}>
                      📁 {f}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-small"
                    style={{
                      background: addMode === 'single' ? '#00d2ff' : '#2a2a40',
                      color: addMode === 'single' ? '#12121e' : '#00d2ff',
                    }}
                    onClick={() => setAddMode('single')}
                  >
                    একটি ভিডিও
                  </button>
                  <button
                    type="button"
                    className="btn-small"
                    style={{
                      background: addMode === 'bulk' ? '#00d2ff' : '#2a2a40',
                      color: addMode === 'bulk' ? '#12121e' : '#00d2ff',
                    }}
                    onClick={() => setAddMode('bulk')}
                  >
                    বাল্ক পেস্ট (একাধিক)
                  </button>
                  <button
                    type="button"
                    className="btn-small"
                    style={{
                      background: addMode === 'device' ? '#34d399' : '#2a2a40',
                      color: addMode === 'device' ? '#062218' : '#34d399',
                    }}
                    onClick={() => setAddMode('device')}
                  >
                    <i className="fa-solid fa-mobile-screen-button mr-1"></i> ডিভাইস ভিডিও
                  </button>
                  <button
                    type="button"
                    className="btn-small"
                    style={{
                      background: '#2a2a40',
                      color: '#2dd4bf',
                      border: '1px solid rgba(45, 212, 191, 0.4)',
                    }}
                    onClick={() => {
                      setExcelImportInitialFolder(modalSelectedFolder || allVideoFolders[0] || 'সাধারণ');
                      setIsAddTrackModalOpen(false);
                      setIsExcelVideoModalOpen(true);
                    }}
                  >
                    <i className="fa-solid fa-file-excel mr-1"></i> Excel লিংক / ফাইল
                  </button>
                </div>
              </div>

              {addMode === 'device' ? (
                <div key="add-mode-device">
                  <div className="mb-3 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/35 text-[11px] text-emerald-200 leading-relaxed flex items-start gap-2">
                    <i className="fa-solid fa-shield-halved mt-0.5 text-emerald-300"></i>
                    <span>
                      এই ভিডিওগুলো শুধু আপনার এই ডিভাইসে সংরক্ষিত থাকবে। লগআউট করলে বা সাধারণ ব্যবহারকারীর কাছে দেখাবে না; একই ডিভাইসে আবার লগইন করলেই দেখা যাবে।
                    </span>
                  </div>
                  <div className="mb-3">
                    <button
                      type="button"
                      disabled={isSavingDeviceVideo}
                      onClick={() => setBatchImportModalKind('video')}
                      className="w-full py-2.5 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-all"
                    >
                      {deviceFolderImportProgress ? (
                        <>
                          <i className="fa-solid fa-spinner fa-spin"></i>
                          <span>
                            “{deviceFolderImportProgress.folderName}” থেকে যোগ হচ্ছে ({deviceFolderImportProgress.current}/{deviceFolderImportProgress.total})...
                          </span>
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-folder-plus text-emerald-300"></i>
                          <span>একাধিক ফোল্ডার / ZIP / RAR যোগ করুন</span>
                        </>
                      )}
                    </button>
                    <p className="text-[10px] text-zinc-400 mt-1 mb-0 text-center">
                      ফোল্ডার বা ZIP/RAR চিনিয়ে দিলে ভেতরের ফোল্ডার নাম অনুযায়ী ভিডিওগুলো যোগ হবে।
                    </p>
                  </div>
                  <div className="form-group">
                    <label>অথবা একটি ভিডিও ফাইল নির্বাচন করুন:</label>
                    <input
                      key="device-file-input"
                      ref={deviceFileInputRef}
                      type="file"
                      accept="video/*"
                      className="form-control"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setDeviceVideoFile(file);
                        if (file && !singleTrackName.trim()) {
                          setSingleTrackName(stripFileExtension(file.name));
                        }
                      }}
                    />
                    {deviceVideoFile && (
                      <div className="mt-1.5 text-[11px] text-emerald-300 flex items-center justify-between gap-2 bg-[#1a1a2e] border border-emerald-500/25 rounded-lg px-2.5 py-1.5">
                        <span className="truncate flex items-center gap-1.5">
                          <i className="fa-solid fa-file-video"></i>
                          {deviceVideoFile.name}
                        </span>
                        <span className="shrink-0 text-zinc-300 font-semibold">
                          {formatFileSize(deviceVideoFile.size)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="form-group">
                    <label>ভিডিওর নাম / শিরোনাম:</label>
                    <input
                      key="device-track-name"
                      type="text"
                      className="form-control"
                      placeholder="ভিডিওর নাম..."
                      value={singleTrackName}
                      onChange={(e) => setSingleTrackName(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>ভিডিও বিবরণ / টেক্সট (ঐচ্ছিক):</label>
                    <textarea
                      key="device-track-desc"
                      className="form-control"
                      rows={3}
                      placeholder="এই ভিডিওর সাথে কোনো লেখা বা বিবরণ রাখতে চাইলে এখানে লিখুন..."
                      value={singleTrackDesc}
                      onChange={(e) => setSingleTrackDesc(e.target.value)}
                    />
                  </div>
                </div>
              ) : addMode === 'single' ? (
                <div key="add-mode-single">
                  <div className="form-group">
                    <label>ভিডিওর নাম / শিরোনাম:</label>
                    <input
                      key="single-track-name"
                      type="text"
                      className="form-control"
                      placeholder="ভিডিওর নাম..."
                      value={singleTrackName}
                      onChange={(e) => setSingleTrackName(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>ভিডিও লিংক বা আইডি (ইউটিউব, ফেসবুক বা গুগল ড্রাইভ):</label>
                    <input
                      key="single-track-url"
                      type="text"
                      className="form-control"
                      placeholder="ইউটিউব, ফেসবুক ভিডিও লিংক অথবা গুগল ড্রাইভ ভিডিও লিংক পেস্ট করুন..."
                      value={singleTrackUrl}
                      onChange={(e) => setSingleTrackUrl(e.target.value)}
                    />
                    {singleTrackUrl.trim() && (() => {
                      const p = detectVideoPlatform(singleTrackUrl.trim());
                      return (
                        <div className="mt-1 text-[11px] flex items-center gap-1.5 text-zinc-300">
                          <span className="text-zinc-400">চিহ্নিত প্ল্যাটফর্ম:</span>
                          {p === 'youtube' && <span className="text-red-400 font-medium flex items-center gap-1"><i className="fa-brands fa-youtube"></i> YouTube</span>}
                          {p === 'facebook' && <span className="text-blue-400 font-medium flex items-center gap-1"><i className="fa-brands fa-facebook"></i> Facebook Video</span>}
                          {p === 'drive' && <span className="text-amber-400 font-medium flex items-center gap-1"><i className="fa-brands fa-google-drive"></i> Google Drive Video</span>}
                          {p === 'direct' && <span className="text-cyan-400 font-medium flex items-center gap-1"><i className="fa-solid fa-video"></i> Direct Video URL</span>}
                        </div>
                      );
                    })()}
                  </div>
                  {/* Requirement 1: Optional text field under video link */}
                  <div className="form-group">
                    <label>ভিডিও বিবরণ / টেক্সট (ঐচ্ছিক):</label>
                    <textarea
                      key="single-track-desc"
                      className="form-control"
                      rows={3}
                      placeholder="এই ভিডিওর সাথে কোনো লেখা বা বিবরণ রাখতে চাইলে এখানে লিখুন..."
                      value={singleTrackDesc}
                      onChange={(e) => setSingleTrackDesc(e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <div key="add-mode-bulk">
                  <div className="form-group">
                    <label>প্রতি লাইনে পেস্ট করুন (ঐচ্ছিক: নাম | লিংক | বিবরণ):</label>
                    <p className="text-[10px] text-zinc-400 mb-1">
                      ইউটিউব, ফেসবুক ভিডিও লিংক অথবা গুগল ড্রাইভ ভিডিও লিংক সাপোর্ট করে।
                    </p>
                    <textarea
                      key="bulk-track-text"
                      className="form-control"
                      rows={5}
                      placeholder={`ভিডিও ১ | https://youtu.be/jTtdGFSoIZQ | বিবরণ নোট\nফেসবুক ভিডিও | https://www.facebook.com/watch/?v=123456 | বিবরণ\nগুগল ড্রাইভ ভিডিও | https://drive.google.com/file/d/1a2b3c4d5e/preview | বিবরণ`}
                      value={bulkTrackText}
                      onChange={(e) => setBulkTrackText(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button
                className="btn-cancel"
                disabled={isSavingDeviceVideo}
                onClick={() => setIsAddTrackModalOpen(false)}
              >
                বাতিল
              </button>
              <button
                className="btn-submit"
                disabled={isSavingDeviceVideo}
                onClick={handleSubmitNewTracks}
              >
                {addMode === 'device' ? (
                  isSavingDeviceVideo ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin mr-1"></i> সংরক্ষণ হচ্ছে...
                    </>
                  ) : (
                    'এই ডিভাইসে যোগ করুন'
                  )
                ) : (
                  'ক্লাউডে যোগ করুন'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Video Modal (with YouTube / Facebook / Google Drive Support) */}
      {hasAdminPrivilege && isEditModalOpen && (
        <div className="modal-overlay" id="editTrackModal">
          <div className="modal-card">
            <div className="modal-header">
              <h3>
                <i className="fa-solid fa-pen-to-square text-[#00d2ff]"></i> ভিডিও তথ্য এডিট করুন
              </h3>
              <button className="modal-close" onClick={() => setIsEditModalOpen(false)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>ভিডিওর নাম:</label>
                <input
                  type="text"
                  className="form-control"
                  value={editTrackName}
                  onChange={(e) => setEditTrackName(e.target.value)}
                />
              </div>
              {editTrackIsDevice ? (
                <div className="form-group">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/35 text-[11px] text-emerald-200 flex items-center gap-2">
                    <i className="fa-solid fa-mobile-screen-button text-emerald-300"></i>
                    <span>
                      শুধু এই ডিভাইসের ভিডিও — ফাইলটি এই ব্রাউজারে সংরক্ষিত আছে।
                      {(() => {
                        const dv = deviceVideos.find((item) => item.id === editTrackId);
                        return dv ? ` (${formatFileSize(dv.size)})` : '';
                      })()}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="form-group">
                  <label>ভিডিও লিংক বা আইডি (ইউটিউব, ফেসবুক বা গুগল ড্রাইভ):</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editTrackUrl}
                    onChange={(e) => setEditTrackUrl(e.target.value)}
                  />
                  {editTrackUrl.trim() && (() => {
                    const p = detectVideoPlatform(editTrackUrl.trim());
                    return (
                      <div className="mt-1 text-[11px] flex items-center gap-1.5 text-zinc-300">
                        <span className="text-zinc-400">চিহ্নিত প্ল্যাটফর্ম:</span>
                        {p === 'youtube' && <span className="text-red-400 font-medium flex items-center gap-1"><i className="fa-brands fa-youtube"></i> YouTube</span>}
                        {p === 'facebook' && <span className="text-blue-400 font-medium flex items-center gap-1"><i className="fa-brands fa-facebook"></i> Facebook Video</span>}
                        {p === 'drive' && <span className="text-amber-400 font-medium flex items-center gap-1"><i className="fa-brands fa-google-drive"></i> Google Drive Video</span>}
                        {p === 'direct' && <span className="text-cyan-400 font-medium flex items-center gap-1"><i className="fa-solid fa-video"></i> Direct Video URL</span>}
                      </div>
                    );
                  })()}
                </div>
              )}
              <div className="form-group">
                <label>ক্যাটাগরি / ফোল্ডার:</label>
                <select
                  className="form-control"
                  value={editTrackFolder}
                  onChange={(e) => setEditTrackFolder(e.target.value)}
                >
                  {allVideoFolders.map((f) => (
                    <option key={f} value={f}>
                      📁 {f}
                    </option>
                  ))}
                </select>
              </div>
              {/* Requirement 1: Text field under video name & link */}
              <div className="form-group">
                <label>ভিডিও বিবরণ / টেক্সট (ঐচ্ছিক):</label>
                <textarea
                  className="form-control"
                  rows={3}
                  placeholder="ভিডিও সম্পর্কে টেক্সট লিখুন..."
                  value={editTrackDesc}
                  onChange={(e) => setEditTrackDesc(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => setIsEditModalOpen(false)}>
                বাতিল
              </button>
              <button className="btn-submit" onClick={handleSaveEditedTrack}>
                সংরক্ষণ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Video Confirmation Modal */}
      {hasAdminPrivilege && trackToDelete && (
        <div className="modal-overlay" onClick={() => !isDeletingTrack && setTrackToDelete(null)}>
          <div className="modal-card max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="text-red-400 flex items-center gap-2">
                <i className="fa-solid fa-trash-can"></i> ভিডিও মুছে ফেলুন
              </h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => !isDeletingTrack && setTrackToDelete(null)}
              >
                &times;
              </button>
            </div>
            <div className="modal-body text-xs text-zinc-200 space-y-2 py-2">
              <p className="leading-relaxed">
                আপনি কি নিশ্চিতভাবে <strong className="text-[#00d2ff]">"{trackToDelete.name}"</strong> ভিডিওটি মুছে ফেলতে চান?
              </p>
              <p className="text-[11px] text-zinc-400">
                {trackToDelete.isDeviceVideo
                  ? 'মুছে ফেললে এটি শুধু এই ডিভাইস থেকে স্থায়ীভাবে সরে যাবে।'
                  : 'মুছে ফেললে এটি প্লেলিস্ট এবং ক্লাউড ডাটাবেস থেকে স্থায়ীভাবে সরে যাবে।'}
              </p>
            </div>
            <div className="modal-footer flex items-center justify-end gap-2">
              <button
                type="button"
                className="btn-cancel"
                disabled={isDeletingTrack}
                onClick={() => setTrackToDelete(null)}
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={isDeletingTrack}
                onClick={confirmDeleteTrack}
                className="bg-red-500 hover:bg-red-600 disabled:opacity-60 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              >
                {isDeletingTrack ? (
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

      {/* ============================================================== */}
      {/* ======================== BOOKS MODALS ======================== */}
      {/* ============================================================== */}

      {/* Add Book Modal (Cloud / Device-Local PDF & PDF Folder Support) */}
      {effectiveAdminPrivilege && isAddBookModalOpen && (
        <div className="modal-overlay" id="addBookModal">
          <div className="modal-card">
            <div className="modal-header">
              <h3>
                <i className="fa-solid fa-book-medical text-[#00d2ff]"></i> নতুন বই / PDF যোগ করুন
              </h3>
              <button
                className="modal-close"
                disabled={isSavingDevicePdf}
                onClick={() => setIsAddBookModalOpen(false)}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleAddBookSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <div style={{ display: 'flex', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-small"
                      style={{
                        background: bookAddMode === 'cloud' ? '#00d2ff' : '#2a2a40',
                        color: bookAddMode === 'cloud' ? '#12121e' : '#00d2ff',
                      }}
                      onClick={() => setBookAddMode('cloud')}
                    >
                      ক্লাউড / লিংক
                    </button>
                    <button
                      type="button"
                      className="btn-small"
                      style={{
                        background: bookAddMode === 'device' ? '#34d399' : '#2a2a40',
                        color: bookAddMode === 'device' ? '#062218' : '#34d399',
                      }}
                      onClick={() => setBookAddMode('device')}
                    >
                      <i className="fa-solid fa-mobile-screen-button mr-1"></i> ডিভাইস PDF
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label>বই এর ফোল্ডার / ক্যাটাগরি:</label>
                  <select
                    className="form-control"
                    value={newBookFolder}
                    onChange={(e) => setNewBookFolder(e.target.value)}
                  >
                    {allBookFolders.map((bf) => (
                      <option key={bf} value={bf}>
                        📁 {bf}
                      </option>
                    ))}
                  </select>
                </div>

                {bookAddMode === 'device' ? (
                  <div key="book-add-device">
                    <div className="mb-3 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/35 text-[11px] text-emerald-200 leading-relaxed flex items-start gap-2">
                      <i className="fa-solid fa-shield-halved mt-0.5 text-emerald-300"></i>
                      <span>
                        সব PDF শুধু এই ডিভাইসের লোকাল স্টোরেজে (IndexedDB) সংরক্ষিত থাকবে—লগআউট করলে বা সাধারণ ব্যবহারকারীর কাছে দেখাবে না, আর একই ডিভাইসে আবার লগইন করলেই দেখা ও পড়া যাবে।
                      </span>
                    </div>
                    <div className="mb-3">
                      <button
                        type="button"
                        disabled={isSavingDevicePdf}
                        onClick={() => setBatchImportModalKind('pdf')}
                        className="w-full py-2.5 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-all"
                      >
                        {devicePdfFolderProgress ? (
                          <>
                            <i className="fa-solid fa-spinner fa-spin"></i>
                            <span>
                              “{devicePdfFolderProgress.folderName}” থেকে যোগ হচ্ছে ({devicePdfFolderProgress.current}/{devicePdfFolderProgress.total})...
                            </span>
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-folder-plus text-emerald-300"></i>
                            <span>একাধিক ফোল্ডার / ZIP / RAR যোগ করুন</span>
                          </>
                        )}
                      </button>
                      <p className="text-[10px] text-zinc-400 mt-1 mb-0 text-center">
                        ফোল্ডার বা ZIP/RAR চিনিয়ে দিলে ভেতরের ফোল্ডার নাম অনুযায়ী PDF গুলো যোগ হবে।
                      </p>
                    </div>
                    <div className="form-group">
                      <label>অথবা একটি PDF ফাইল নির্বাচন করুন:</label>
                      <input
                        key="device-pdf-file-input"
                        ref={devicePdfFileInputRef}
                        type="file"
                        accept="application/pdf,.pdf"
                        className="form-control"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setDevicePdfFile(file);
                          if (file) {
                            const parsed = parsePdfTitleAndAuthor(file.name);
                            setNewBookName(parsed.name);
                            setNewBookAuthor(parsed.author);
                          }
                        }}
                      />
                      {devicePdfFile && (
                        <div className="mt-1.5 text-[11px] text-emerald-300 flex items-center justify-between gap-2 bg-[#1a1a2e] border border-emerald-500/25 rounded-lg px-2.5 py-1.5">
                          <span className="truncate flex items-center gap-1.5">
                            <i className="fa-solid fa-file-pdf"></i>
                            {devicePdfFile.name}
                          </span>
                          <span className="shrink-0 text-zinc-300 font-semibold">
                            {formatFileSize(devicePdfFile.size)}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="form-group">
                      <label>বই / PDF এর নাম:</label>
                      <input
                        key="device-pdf-name"
                        type="text"
                        className="form-control"
                        placeholder="ফাইল সিলেক্ট করলে নাম স্বয়ংক্রিয়ভাবে বসবে..."
                        value={newBookName}
                        onChange={(e) => setNewBookName(e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label>লেখক (ঐচ্ছিক):</label>
                      <input
                        key="device-pdf-author"
                        type="text"
                        className="form-control"
                        placeholder="যেমন: শাহানী রাজীব"
                        value={newBookAuthor}
                        onChange={(e) => setNewBookAuthor(e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label>টেক্সট (ঐচ্ছিক):</label>
                      <textarea
                        key="device-pdf-desc"
                        className="form-control"
                        rows={3}
                        placeholder="এই PDF সম্পর্কে কোনো নোট..."
                        value={newBookDesc}
                        onChange={(e) => setNewBookDesc(e.target.value)}
                      />
                    </div>
                  </div>
                ) : (
                  <div key="book-add-cloud">
                    <div className="form-group">
                      <label>বই:</label>
                      <input
                        key="cloud-book-name"
                        type="text"
                        className="form-control"
                        placeholder="যেমন: পাই টেস্ট"
                        value={newBookName}
                        onChange={(e) => setNewBookName(e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>লেখক:</label>
                      <input
                        key="cloud-book-author"
                        type="text"
                        className="form-control"
                        placeholder="যেমন: শাহানী রাজীব"
                        value={newBookAuthor}
                        onChange={(e) => setNewBookAuthor(e.target.value)}
                      />
                    </div>

                    <div className="form-group">
                      <label>বই এর লিংক (গুগল ড্রাইভ লিংক বা পিডিএফ URL):</label>
                      <input
                        key="cloud-book-url"
                        type="text"
                        className="form-control"
                        placeholder="https://drive.google.com/file/d/... বা PDF লিংক"
                        value={newBookUrl}
                        onChange={(e) => setNewBookUrl(e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>বইয়ের কভার ইমেজ লিংক (ঐচ্ছিক):</label>
                      <input
                        key="cloud-book-cover"
                        type="text"
                        className="form-control"
                        placeholder="গুগল ড্রাইভ লিংক, /assets/aistudio/... বা যেকোনো ছবির URL"
                        value={newBookCoverImage}
                        onChange={(e) => setNewBookCoverImage(e.target.value)}
                      />
                      <p className="text-[10px] text-zinc-400 mt-1">
                        💡 গুগল ড্রাইভের ছবি বা যেকোনো ওয়েবসাইটের ছবির লিংক দিতে পারেন। ড্রাইভে ফাইলটি 'Anyone with the link' শেয়ার করা থাকলে স্বয়ংক্রিয়ভাবে ছবি দেখাবে।
                      </p>
                      {newBookCoverImage.trim() && (
                        <div className="mt-1.5 flex items-center gap-2.5 bg-[#25253b] p-2 rounded-lg border border-white/10">
                          <div className="w-10 h-14 rounded overflow-hidden shadow flex-shrink-0 bg-[#141424]">
                            <SafeImage
                              src={newBookCoverImage.trim()}
                              alt="কভার প্রিভিউ"
                              className="w-full h-full object-cover"
                              fallbackIcon="fa-image"
                            />
                          </div>
                          <div className="text-[11px] text-zinc-300">
                            <div className="font-semibold text-amber-300">কভার লাইভ প্রিভিউ</div>
                            <div className="text-[10px] text-zinc-400 truncate max-w-[220px]">{newBookCoverImage.trim()}</div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="form-group">
                      <label>টেক্সট (ঐচ্ছিক):</label>
                      <textarea
                        key="cloud-book-desc"
                        className="form-control"
                        rows={3}
                        placeholder="যেমন: বইটি সংগ্রহ করতে হোম পেজ থাকা কন্টাক্টস এ যোগাযোগ করুন।"
                        value={newBookDesc}
                        onChange={(e) => setNewBookDesc(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-cancel"
                  disabled={isSavingDevicePdf}
                  onClick={() => setIsAddBookModalOpen(false)}
                >
                  বাতিল
                </button>
                <button type="submit" className="btn-submit" disabled={isSavingDevicePdf}>
                  {bookAddMode === 'device' ? (
                    isSavingDevicePdf ? (
                      <>
                        <i className="fa-solid fa-spinner fa-spin mr-1"></i> সংরক্ষণ হচ্ছে...
                      </>
                    ) : (
                      'এই ডিভাইসে যোগ করুন'
                    )
                  ) : (
                    'বই যোগ করুন'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Book Modal */}
      {hasAdminPrivilege && isEditBookModalOpen && (
        <div className="modal-overlay" id="editBookModal">
          <div className="modal-card">
            <div className="modal-header">
              <h3>
                <i className="fa-solid fa-book text-[#00d2ff]"></i> বইয়ের তথ্য এডিট করুন
              </h3>
              <button className="modal-close" onClick={() => setIsEditBookModalOpen(false)}>
                &times;
              </button>
            </div>
            <form onSubmit={handleSaveEditedBook}>
              <div className="modal-body">
                <div className="form-group">
                  <label>বই এর ফোল্ডার:</label>
                  <select
                    className="form-control"
                    value={editBookFolder}
                    onChange={(e) => setEditBookFolder(e.target.value)}
                  >
                    {allBookFolders.map((bf) => (
                      <option key={bf} value={bf}>
                        📁 {bf}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>বই:</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editBookName}
                    onChange={(e) => setEditBookName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>লেখক:</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editBookAuthor}
                    onChange={(e) => setEditBookAuthor(e.target.value)}
                  />
                </div>

                {editBookIsDevice ? (
                  <div key="edit-book-device-notice" className="form-group">
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/35 text-[11px] text-emerald-200 flex items-center gap-2">
                      <i className="fa-solid fa-mobile-screen-button text-emerald-300"></i>
                      <span>
                        শুধু এই ডিভাইসের PDF — ফাইলটি এই ব্রাউজারে সংরক্ষিত আছে।
                        {(() => {
                          const dp = devicePdfs.find((item) => item.id === editBookId);
                          return dp ? ` (${formatFileSize(dp.size)})` : '';
                        })()}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div key="edit-book-cloud-fields">
                    <div className="form-group">
                      <label>বই এর লিংক (গুগল ড্রাইভ বা PDF URL):</label>
                      <input
                        key="edit-book-url"
                        type="text"
                        className="form-control"
                        value={editBookUrl}
                        onChange={(e) => setEditBookUrl(e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>বইয়ের কভার ইমেজ লিংক (ঐচ্ছিক):</label>
                      <input
                        key="edit-book-cover"
                        type="text"
                        className="form-control"
                        placeholder="গুগল ড্রাইভ লিংক, /assets/aistudio/... বা যেকোনো ছবির URL"
                        value={editBookCoverImage}
                        onChange={(e) => setEditBookCoverImage(e.target.value)}
                      />
                      <p className="text-[10px] text-zinc-400 mt-1">
                        💡 গুগল ড্রাইভের ছবি বা যেকোনো ওয়েবসাইটের ছবির লিংক দিতে পারেন। ড্রাইভে ফাইলটি 'Anyone with the link' শেয়ার করা থাকলে স্বয়ংক্রিয়ভাবে ছবি দেখাবে।
                      </p>
                      {editBookCoverImage.trim() && (
                        <div className="mt-1.5 flex items-center gap-2.5 bg-[#25253b] p-2 rounded-lg border border-white/10">
                          <div className="w-10 h-14 rounded overflow-hidden shadow flex-shrink-0 bg-[#141424]">
                            <SafeImage
                              src={editBookCoverImage.trim()}
                              alt="কভার প্রিভিউ"
                              className="w-full h-full object-cover"
                              fallbackIcon="fa-image"
                            />
                          </div>
                          <div className="text-[11px] text-zinc-300">
                            <div className="font-semibold text-amber-300">কভার লাইভ প্রিভিউ</div>
                            <div className="text-[10px] text-zinc-400 truncate max-w-[220px]">{editBookCoverImage.trim()}</div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label>টেক্সট (ঐচ্ছিক):</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    value={editBookDesc}
                    onChange={(e) => setEditBookDesc(e.target.value)}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setIsEditBookModalOpen(false)}
                >
                  বাতিল
                </button>
                <button type="submit" className="btn-submit">
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Book Folder Manager Modal */}
      {hasAdminPrivilege && isBookFolderModalOpen && (
        <div className="modal-overlay" id="bookFolderModal">
          <div className="modal-card">
            <div className="modal-header">
              <h3>
                <i className="fa-solid fa-folder-closed text-[#00d2ff]"></i> বই ফোল্ডার পরিচালনা
              </h3>
              <button className="modal-close" onClick={() => setIsBookFolderModalOpen(false)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              {/* Create new book folder */}
              <div className="bg-[#26263d] p-3 rounded-xl border border-white/5 mb-3">
                <div className="text-xs font-bold text-[#00d2ff] mb-2">
                  <i className="fa-solid fa-plus-circle mr-1"></i> নতুন বই ফোল্ডার:
                </div>
                <div className="form-group mb-2">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="ফোল্ডারের নাম (যেমন: ম্যাজিক বই)..."
                    value={newBookFolderName}
                    onChange={(e) => setNewBookFolderName(e.target.value)}
                  />
                </div>
                <div className="form-group mb-2">
                  <textarea
                    className="form-control"
                    rows={2}
                    placeholder="ফোল্ডার বিবরণ / টেক্সট (ঐচ্ছিক)..."
                    value={newBookFolderDesc}
                    onChange={(e) => setNewBookFolderDesc(e.target.value)}
                  />
                </div>
                <button className="btn-submit w-full" onClick={handleCreateBookFolder}>
                  ফোল্ডার তৈরি করুন
                </button>
              </div>

              {/* Edit Book Folder Subform */}
              {editingBookFolderId && (
                <div className="bg-[#2f2f4a] p-3 rounded-xl border border-[#00d2ff]/40 mb-3">
                  <div className="text-xs font-bold text-[#00d2ff] mb-2 flex items-center justify-between">
                    <span>বই ফোল্ডার আপডেট:</span>
                    <button
                      className="text-zinc-400 hover:text-white text-xs"
                      onClick={() => setEditingBookFolderId(null)}
                    >
                      বাতিল
                    </button>
                  </div>
                  <div className="form-group mb-2">
                    <input
                      type="text"
                      className="form-control"
                      value={editBookFolderNameVal}
                      onChange={(e) => setEditBookFolderNameVal(e.target.value)}
                    />
                  </div>
                  <div className="form-group mb-2">
                    <textarea
                      className="form-control"
                      rows={2}
                      value={editBookFolderDescVal}
                      onChange={(e) => setEditBookFolderDescVal(e.target.value)}
                    />
                  </div>
                  <button className="btn-submit w-full" onClick={handleSaveEditBookFolder}>
                    সংরক্ষণ করুন
                  </button>
                </div>
              )}

              {/* Book folders list */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-zinc-300">বিদ্যমান বই ফোল্ডারসমূহ:</div>
                {bookFolders.map((bf) => {
                  const count = books.filter((b) => b.folder === bf.name).length;
                  return (
                    <div
                      key={bf.id}
                      className="bg-[#242438] p-2.5 rounded-xl border border-white/5 flex flex-col gap-1 text-xs"
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <strong className="text-[#00d2ff]">📁 {bf.name}</strong>{' '}
                          <span className="text-[10px] text-zinc-400">({count}টি বই)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            className="btn-icon-action"
                            onClick={() => handleStartEditBookFolder(bf)}
                            title="এডিট"
                          >
                            <i className="fa-solid fa-pen text-xs"></i>
                          </button>
                          <button
                            className="btn-icon-action"
                            onClick={() => handleDeleteBookFolder(bf)}
                            title="মুছুন"
                            style={{ color: '#ff6666' }}
                          >
                            <i className="fa-solid fa-trash text-xs"></i>
                          </button>
                        </div>
                      </div>
                      {bf.description && (
                        <div className="text-[10px] text-zinc-300 bg-black/20 p-1.5 rounded">
                          {bf.description}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => setIsBookFolderModalOpen(false)}>
                সম্পন্ন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ==================== FULLSCREEN PDF READER ==================== */}
      {/* ============================================================== */}
      {isFullscreenReaderOpen && currentBook && (
        <div
          className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex flex-col justify-between items-center p-2 sm:p-4 animate-fadeIn"
          style={{ height: '100vh', margin: 0 }}
        >
          {/* Top Control Bar */}
          <div className="w-full max-w-6xl flex items-center justify-between pb-2.5 border-b border-zinc-800 px-2 flex-wrap gap-2">
            <div className="flex items-center gap-2 overflow-hidden">
              <i className="fa-solid fa-book-open text-amber-400 text-lg"></i>
              <span className="font-bold text-sm sm:text-base text-white truncate max-w-xs sm:max-w-md">
                {currentBook.name}
              </span>
              <span className="text-[11px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full hidden sm:inline-block">
                📁 {currentBook.folder}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Engine Switcher (Cloud / Drive books only) */}
              {!currentBook.isDevicePdf && (
                <div className="flex items-center bg-[#1c1c30] p-0.5 rounded-lg border border-white/10 text-xs">
                  <button
                    type="button"
                    onClick={() => setBookViewerMode('drive')}
                    className={`px-2.5 py-1 rounded-md transition-all font-medium flex items-center gap-1 cursor-pointer ${
                      bookViewerMode === 'drive'
                        ? 'bg-amber-500 text-black font-bold shadow'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                    title="স্ট্যান্ডার্ড গুগল ড্রাইভ প্রিভিউ"
                  >
                    <i className="fa-brands fa-google-drive text-[11px]"></i>
                    <span className="hidden sm:inline">ড্রাইভ প্রিভিউ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookViewerMode('docs')}
                    className={`px-2.5 py-1 rounded-md transition-all font-medium flex items-center gap-1 cursor-pointer ${
                      bookViewerMode === 'docs'
                        ? 'bg-amber-500 text-black font-bold shadow'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                    title="বিকল্প গুগল ডক্স ভিউয়ার (কুকিজ সমস্যা হলে এটি কাজ করে)"
                  >
                    <i className="fa-solid fa-file-pdf text-[11px]"></i>
                    <span className="hidden sm:inline">বিকল্প ডক্স ভিউয়ার</span>
                  </button>
                </div>
              )}

              {!currentBook.isDevicePdf && (
                <a
                  href={getDriveDirectViewUrl(currentBook.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#24243b] hover:bg-cyan-500 hover:text-black text-cyan-300 border border-cyan-400/30 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
                  title="সরাসরি গুগল ড্রাইভে পড়ুন বা খুলুন"
                >
                  <i className="fa-solid fa-arrow-up-right-from-square text-xs"></i>
                  <span className="hidden sm:inline">ড্রাইভে খুলুন</span>
                </a>
              )}
              <a
                href={
                  currentBook.isDevicePdf
                    ? activeDevicePdfUrl || undefined
                    : getDownloadPdfUrl(currentBook.url)
                }
                target={currentBook.isDevicePdf ? undefined : '_blank'}
                rel={currentBook.isDevicePdf ? undefined : 'noopener noreferrer'}
                download={currentBook.isDevicePdf ? `${currentBook.name}.pdf` : true}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
                title="বইটি ডাউনলোড করুন"
              >
                <i className="fa-solid fa-download text-xs"></i>
                <span className="hidden sm:inline">ডাউনলোড</span>
              </a>
              <button
                onClick={() => setIsFullscreenReaderOpen(false)}
                className="bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white border border-red-500/30 px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                title="ফুল স্ক্রিন বন্ধ করুন"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
                <span>বন্ধ</span>
              </button>
            </div>
          </div>

          {/* Device PDF / Google Drive Sharing Guidance Notice */}
          {currentBook.isDevicePdf ? (
            <div className="w-full max-w-6xl bg-emerald-500/10 border border-emerald-400/30 rounded-xl px-3 py-1.5 my-1 text-[11px] text-emerald-200 flex items-center gap-1.5">
              <i className="fa-solid fa-mobile-screen-button text-emerald-300 text-xs flex-shrink-0"></i>
              <span>শুধু এই ডিভাইসে সংরক্ষিত PDF (লগআউট করলে বা সাধারণ ব্যবহারকারীর কাছে দেখাবে না)।</span>
            </div>
          ) : extractDriveId(currentBook.url) ? (
            <div className="w-full max-w-6xl bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-1.5 my-1 text-[11px] text-amber-200/90 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <i className="fa-solid fa-circle-info text-amber-400 text-xs flex-shrink-0"></i>
                <span>
                  প্রিভিউ না আসলে <strong>'বিকল্প ডক্স ভিউয়ার'</strong> বা <strong>'ড্রাইভে খুলুন'</strong> চাপুন।
                </span>
              </div>
            </div>
          ) : null}

          {/* User's Specified Centered Fullscreen Iframe Viewport */}
          <div
            className="w-full flex-1 my-2 flex items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#12121e] shadow-2xl relative"
            style={{ width: '92%', height: '88%' }}
          >
            {currentBook.isDevicePdf ? (
              activeDevicePdfLoading || (!activeDevicePdfBlob && !activeDevicePdfUrl) ? (
                <div className="w-full h-full flex flex-col items-center justify-center bg-[#111320] text-emerald-300 text-xs gap-2">
                  <i className="fa-solid fa-spinner fa-spin text-xl"></i>
                  <span>PDF লোড হচ্ছে...</span>
                </div>
              ) : (
                <DevicePdfCanvasViewer
                  key={`full-device-${currentBook.id}`}
                  blob={activeDevicePdfBlob}
                  fallbackUrl={activeDevicePdfUrl || undefined}
                  title={currentBook.name}
                  fullscreen
                />
              )
            ) : (
              <iframe
                key={`full-${bookViewerMode}-${currentBook.id}`}
                src={
                  bookViewerMode === 'drive'
                    ? getEmbedPdfUrl(currentBook.url)
                    : getDocsViewerEmbedUrl(currentBook.url)
                }
                className="w-full h-full border-none bg-[#12121e]"
                title={currentBook.name}
                allow="autoplay; fullscreen"
              >
                এই ব্রাউজারে সরাসরি পিডিএফ প্রদর্শিত হচ্ছে না। অনুগ্রহ করে{' '}
                <a
                  href={getDriveDirectViewUrl(currentBook.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-400 font-bold underline"
                >
                  গুগল ড্রাইভে পিডিএফ পড়ুন
                </a>।
              </iframe>
            )}
          </div>

          {/* Bottom Footer Info */}
          <div className="w-full max-w-6xl flex items-center justify-between pt-1.5 text-[11px] text-zinc-400 px-2 flex-wrap gap-2">
            <span>
              <i className="fa-regular fa-lightbulb text-amber-400 mr-1"></i>
              বই পড়ার জন্য মাউস দিয়ে স্ক্রোল করুন অথবা মোবাইল স্ক্রিনে উপরে-নিচে সোয়াইপ করুন।
            </span>
            {currentBook.description && (
              <span className="text-amber-300/80 truncate max-w-lg hidden md:inline">
                {currentBook.description}
              </span>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ==================== COVER PREVIEW MODAL ===================== */}
      {/* ============================================================== */}
      {coverPreviewModalImage && (
        <div
          className="modal-overlay"
          onClick={() => setCoverPreviewModalImage(null)}
          style={{ zIndex: 10000 }}
        >
          <div
            className="relative max-w-md w-full bg-[#1b1b2d] rounded-2xl p-4 border border-amber-500/40 shadow-2xl flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setCoverPreviewModalImage(null)}
              className="absolute top-3 right-3 text-zinc-400 hover:text-white bg-black/50 hover:bg-black/80 rounded-full w-8 h-8 flex items-center justify-center transition-all cursor-pointer"
            >
              &times;
            </button>
            <div className="text-xs font-bold text-amber-300 mb-2 flex items-center gap-1.5">
              <i className="fa-solid fa-image"></i>
              <span>বইয়ের কভারের মূল ছবি</span>
            </div>
            <div className="rounded-xl overflow-hidden shadow-2xl border border-white/10 max-h-[70vh] w-full flex items-center justify-center bg-[#10101c]">
              <SafeImage
                src={coverPreviewModalImage}
                alt="বইয়ের কভার"
                className="w-full max-h-[70vh] object-contain rounded-xl"
                fallbackIcon="fa-image"
              />
            </div>
            <button
              onClick={() => setCoverPreviewModalImage(null)}
              className="btn-submit mt-3"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ================== IOS PWA INSTALL GUIDE ===================== */}
      {/* ============================================================== */}
      {isIOSInstallModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => setIsIOSInstallModalOpen(false)}
          style={{ zIndex: 10000 }}
        >
          <div
            className="modal-card max-w-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="text-amber-400 flex items-center gap-2">
                <i className="fa-brands fa-apple text-lg"></i> আইফোনে অ্যাপ ইনস্টল করুন
              </h3>
              <button
                className="modal-close"
                onClick={() => setIsIOSInstallModalOpen(false)}
              >
                &times;
              </button>
            </div>
            <div className="modal-body text-xs text-zinc-300 space-y-3 py-2">
              <p className="text-zinc-200 leading-relaxed">
                আপনার আইফোন বা আইপ্যাডে <strong>Midnight Magician</strong> অ্যাপ হিসেবে যুক্ত করতে নিচের ৩টি সহজ ধাপ অনুসরণ করুন:
              </p>
              <div className="bg-[#26263e] p-3 rounded-xl border border-white/10 space-y-2">
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 font-bold flex items-center justify-center flex-shrink-0 text-[11px]">
                    ১
                  </span>
                  <span>সাফারি (Safari) ব্রাউজারের নিচের <strong>শেয়ার বাটন</strong> (<i className="fa-solid fa-arrow-up-from-bracket text-cyan-400"></i> Share) ট্যাপ করুন।</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 font-bold flex items-center justify-center flex-shrink-0 text-[11px]">
                    ২
                  </span>
                  <span>মেন্যু স্ক্রোল করে <strong>'Add to Home Screen'</strong> (হোম স্ক্রিনে যোগ করুন <i className="fa-regular fa-square-plus text-amber-400"></i>) নির্বাচন করুন।</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 font-bold flex items-center justify-center flex-shrink-0 text-[11px]">
                    ৩
                  </span>
                  <span>উপরে ডানদিকের <strong>'Add'</strong> বাটনে চাপুন। আপনার ফোনের হোমস্ক্রিনে অ্যাপটি সরাসরি ইনস্টল হয়ে যাবে!</span>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="btn-submit w-full"
                onClick={() => setIsIOSInstallModalOpen(false)}
              >
                বুঝেছি, ধন্যবাদ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden Inputs for Google Drive Image Upload & VCF Contact Import */}
      {/* Hidden input for uploading Contact photo to shahanirajib9 Google Drive */}
      <input
        id="contact-drive-photo-input"
        ref={drivePhotoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleDrivePhotoFileChange}
      />
      <input
        ref={vcfInputRef}
        type="file"
        accept=".vcf,text/vcard"
        className="hidden"
        onChange={handleVcfFileImport}
      />

      {/* ============================================================== */}
      {/* ===================== ADD CONTACT MODAL ====================== */}
      {/* ============================================================== */}
      {isAddContactModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => {
            setPendingContactDriveFile(null);
            setContactDriveUploadError(null);
            setIsAddContactModalOpen(false);
          }}
        >
          <div className="modal-card max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="text-[#00d2ff] flex items-center gap-2">
                <i className="fa-solid fa-user-plus text-base"></i> নতুন কন্টাক্ট যোগ করুন
              </h3>
              <button
                className="modal-close"
                onClick={() => {
                  setPendingContactDriveFile(null);
                  setContactDriveUploadError(null);
                  setIsAddContactModalOpen(false);
                }}
              >
                &times;
              </button>
            </div>

            {/* Drive storage folder upload & auto-link */}
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 my-1 text-[11px] text-amber-200 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="flex items-center gap-1.5">
                  <i className="fa-brands fa-google-drive text-amber-400 text-sm"></i>
                  <span>স্টোরেজ মুক্ত রাখতে ফাইল/ছবি <strong>shahanirajib9</strong> ড্রাইভে আপলোড করুন:</span>
                </span>
                <a
                  href="https://drive.google.com/drive/folders/1XoDEXGYDyj1akwMF0lytFvUyvrpwwz8o?usp=sharing"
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
                    htmlFor={isUploadingDrivePhoto ? undefined : 'contact-drive-photo-input'}
                    onClick={() => {
                      setDriveUploadTarget('add');
                      setContactDriveUploadError(null);
                    }}
                    className={`bg-amber-500 hover:bg-amber-400 text-black px-3 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1.5 transition-all shadow ${
                      isUploadingDrivePhoto ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                    }`}
                  >
                    {isUploadingDrivePhoto ? (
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

                  {(!workspaceToken && !getWorkspaceAccessToken()) || pendingContactDriveFile ? (
                    <button
                      type="button"
                      disabled={isConnectingWorkspace || isUploadingDrivePhoto}
                      onClick={() => handleConnectAndUploadContactDrive('add')}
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
                          : pendingContactDriveFile
                            ? 'Google দিয়ে আপলোড সম্পন্ন করুন'
                            : 'Sign in with Google'}
                      </span>
                    </button>
                  ) : null}
                </div>
                {workspaceUserEmail && (workspaceToken || getWorkspaceAccessToken()) && (
                  <span className="text-[10px] text-emerald-300 flex items-center gap-1 truncate max-w-[180px]">
                    <i className="fa-solid fa-circle-check"></i>
                    <span className="truncate">{workspaceUserEmail}</span>
                  </span>
                )}
              </div>
              {contactDriveUploadError && (
                <div className="text-[10px] text-amber-300 bg-black/30 border border-amber-500/40 rounded-lg px-2 py-1">
                  {contactDriveUploadError}
                </div>
              )}
            </div>

            <form onSubmit={handleAddContactSubmit} className="modal-body space-y-3 text-xs">
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">নাম: *</label>
                <input
                  type="text"
                  required
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="ম্যাজিসিয়ানের নাম..."
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                  <label className="text-zinc-300 font-semibold">মোবাইল নম্বর:</label>
                  <div className="flex items-center gap-1.5">
                    {'contacts' in navigator && (
                      <button
                        type="button"
                        onClick={() => handleNativeDeviceContactPick('add')}
                        className="bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <i className="fa-solid fa-mobile-screen-button"></i>
                        <span>ফোন কন্টাক্ট</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const next = isPhonePickerOpen === 'add' ? null : 'add';
                        setIsPhonePickerOpen(next);
                        if (next && workspaceToken && phoneContactsList.length === 0) {
                          handleLoadGoogleContacts();
                        }
                      }}
                      className="bg-[#00d2ff]/15 hover:bg-[#00d2ff]/25 text-[#00d2ff] border border-[#00d2ff]/40 px-2 py-0.5 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <i className="fa-solid fa-address-book"></i>
                      <span>{isPhonePickerOpen === 'add' ? 'তালিকা বন্ধ করুন' : 'কন্টাক্ট তালিকা থেকে বাছুন'}</span>
                    </button>
                  </div>
                </div>
                <input
                  type="tel"
                  autoComplete="tel"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="+8801..."
                  value={newContactPhone}
                  onChange={(e) => setNewContactPhone(e.target.value)}
                />

                {/* Mobile / Google Contacts Number Picker Dropdown */}
                {isPhonePickerOpen === 'add' && (
                  <div className="mt-2 bg-[#161628] border border-[#00d2ff]/35 rounded-xl p-2.5 space-y-2 shadow-xl">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {!workspaceToken ? (
                        <button
                          type="button"
                          disabled={isConnectingWorkspace || isLoadingPhoneContacts}
                          onClick={handleLoadGoogleContacts}
                          className="bg-white hover:bg-zinc-100 text-[#1f1f1f] px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 shadow cursor-pointer"
                        >
                          <svg className="w-3.5 h-3.5" viewBox="0 0 48 48">
                            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                          </svg>
                          <span>{isLoadingPhoneContacts ? 'লোড হচ্ছে...' : 'Sign in with Google (মোবাইল কন্টাক্ট আনুন)'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isLoadingPhoneContacts}
                          onClick={handleLoadGoogleContacts}
                          className="bg-[#00d2ff]/20 hover:bg-[#00d2ff]/30 text-[#00d2ff] px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <i className={`fa-solid ${isLoadingPhoneContacts ? 'fa-spinner fa-spin' : 'fa-rotate'}`}></i>
                          <span>গুগল কন্টাক্ট রিফ্রেশ ({phoneContactsList.length})</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => vcfInputRef.current?.click()}
                        className="bg-zinc-700/70 hover:bg-zinc-700 text-zinc-200 px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                        title="ফোন থেকে এক্সপোর্ট করা .vcf কন্টাক্ট ফাইল লোড করুন"
                      >
                        <i className="fa-solid fa-file-import"></i>
                        <span>VCF ফাইল</span>
                      </button>
                    </div>

                    <input
                      type="text"
                      className="w-full bg-[#10101c] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white focus:border-[#00d2ff] outline-none"
                      placeholder="নাম বা নম্বর লিখে খুঁজুন..."
                      value={phonePickerSearch}
                      onChange={(e) => setPhonePickerSearch(e.target.value)}
                    />

                    <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                      {availablePhoneChoices.length === 0 ? (
                        <div className="text-[11px] text-zinc-400 text-center py-2">
                          কোনো নম্বর পাওয়া যায়নি। Google বা VCF থেকে কন্টাক্ট লোড করুন।
                        </div>
                      ) : (
                        availablePhoneChoices.map((entry) => (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => handleSelectPickedContact(entry, 'add')}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#10101c] hover:bg-[#00d2ff]/15 border border-white/5 hover:border-[#00d2ff]/40 flex items-center justify-between gap-2 transition-all cursor-pointer"
                          >
                            <span className="font-semibold text-zinc-100 truncate text-[11px]">{entry.name}</span>
                            <span className="text-[#00d2ff] font-mono text-[11px] shrink-0">{entry.phone}</span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">ই-মেইল:</label>
                <input
                  type="email"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="email@example.com"
                  value={newContactEmail}
                  onChange={(e) => setNewContactEmail(e.target.value)}
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-zinc-300 font-semibold">ছবির লিংক:</label>
                  <label
                    htmlFor={isUploadingDrivePhoto ? undefined : 'contact-drive-photo-input'}
                    onClick={() => {
                      setDriveUploadTarget('add');
                      setContactDriveUploadError(null);
                    }}
                    className={`text-[10px] text-amber-300 hover:text-amber-200 flex items-center gap-1 ${
                      isUploadingDrivePhoto ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                    }`}
                  >
                    <i className="fa-solid fa-upload"></i>
                    <span>ড্রাইভে ছবি আপলোড</span>
                  </label>
                </div>
                <input
                  type="text"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="ড্রাইভে ইমেজ আপলোড করলে অটোমেটিক লিংক আসবে বা পেস্ট করুন..."
                  value={newContactPhoto}
                  onChange={(e) => setNewContactPhoto(e.target.value)}
                />
                {newContactPhoto.trim() && (
                  <div className="mt-1.5 flex items-center gap-2 bg-[#161628] p-1.5 rounded-lg border border-white/10">
                    <SafeImage
                      src={newContactPhoto}
                      alt="Preview"
                      className="w-9 h-9 rounded-lg object-cover shrink-0"
                      fallbackIcon="fa-user"
                    />
                    <span className="text-[10px] text-emerald-300 truncate">ছবির লিংক যুক্ত হয়েছে</span>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">ফেসবুক প্রোফাইল লিংক:</label>
                <input
                  type="text"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="https://www.facebook.com/..."
                  value={newContactFacebook}
                  onChange={(e) => {
                    setNewContactFacebook(e.target.value);
                    if (!newContactPhoto) {
                      setNewContactPhoto(getFacebookAvatar(e.target.value, ''));
                    }
                  }}
                />
              </div>
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">ইউটিউব লিংক:</label>
                <input
                  type="text"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="https://youtube.com/..."
                  value={newContactYoutube}
                  onChange={(e) => setNewContactYoutube(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">ওয়েবসাইট লিংক:</label>
                <input
                  type="text"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="https://..."
                  value={newContactWebsite}
                  onChange={(e) => setNewContactWebsite(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">অন্যান্য তথ্য / বিবরণ:</label>
                <textarea
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none resize-none h-16"
                  placeholder="সংক্ষিপ্ত পরিচয় বা বিশেষ তথ্য..."
                  value={newContactOtherInfo}
                  onChange={(e) => setNewContactOtherInfo(e.target.value)}
                />
              </div>
              <div className="modal-footer pt-2 flex items-center justify-end gap-2">
                <button type="button" className="btn-small bg-zinc-700 text-white" onClick={() => setIsAddContactModalOpen(false)}>
                  বাতিল
                </button>
                <button type="submit" className="btn-submit bg-gradient-to-r from-[#00d2ff] to-cyan-500 text-black font-bold flex items-center gap-1.5 px-4 py-2 rounded-xl shadow-lg hover:scale-105 transition-all">
                  <i className="fa-solid fa-bolt-lightning text-xs"></i>
                  <span>দ্রুত সংরক্ষণ</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ===================== EDIT CONTACT MODAL ===================== */}
      {/* ============================================================== */}
      {isEditContactModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => {
            setPendingContactDriveFile(null);
            setContactDriveUploadError(null);
            setIsEditContactModalOpen(false);
          }}
        >
          <div className="modal-card max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="text-[#00d2ff] flex items-center gap-2">
                <i className="fa-solid fa-pen text-base"></i> কন্টাক্ট এডিট করুন
              </h3>
              <button
                className="modal-close"
                onClick={() => {
                  setPendingContactDriveFile(null);
                  setContactDriveUploadError(null);
                  setIsEditContactModalOpen(false);
                }}
              >
                &times;
              </button>
            </div>

            {/* Drive storage folder upload & auto-link */}
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 my-1 text-[11px] text-amber-200 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="flex items-center gap-1.5">
                  <i className="fa-brands fa-google-drive text-amber-400 text-sm"></i>
                  <span>স্টোরেজ মুক্ত রাখতে ছবি <strong>shahanirajib9</strong> ড্রাইভে আপলোড করুন:</span>
                </span>
                <a
                  href="https://drive.google.com/drive/folders/1XoDEXGYDyj1akwMF0lytFvUyvrpwwz8o?usp=sharing"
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
                    htmlFor={isUploadingDrivePhoto ? undefined : 'contact-drive-photo-input'}
                    onClick={() => {
                      setDriveUploadTarget('edit');
                      setContactDriveUploadError(null);
                    }}
                    className={`bg-amber-500 hover:bg-amber-400 text-black px-2.5 py-1 rounded-lg font-bold text-[10px] inline-flex items-center gap-1 transition-all shadow ${
                      isUploadingDrivePhoto ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                    }`}
                  >
                    <i className={`fa-solid ${isUploadingDrivePhoto ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'}`}></i>
                    <span>{isUploadingDrivePhoto ? 'আপলোড হচ্ছে...' : 'ইমেজ আপলোড করুন (অটো লিংক)'}</span>
                  </label>
                  {(!workspaceToken && !getWorkspaceAccessToken()) || pendingContactDriveFile ? (
                    <button
                      type="button"
                      disabled={isConnectingWorkspace || isUploadingDrivePhoto}
                      onClick={() => handleConnectAndUploadContactDrive('edit')}
                      className="bg-white hover:bg-zinc-100 disabled:opacity-60 text-[#1f1f1f] px-2.5 py-1 rounded-lg font-semibold text-[10px] inline-flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      <svg className="w-3 h-3 shrink-0" viewBox="0 0 48 48">
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      </svg>
                      <span>
                        {isConnectingWorkspace
                          ? 'সংযুক্ত হচ্ছে...'
                          : pendingContactDriveFile
                            ? 'Google দিয়ে আপলোড সম্পন্ন করুন'
                            : 'Sign in with Google'}
                      </span>
                    </button>
                  ) : null}
                </div>
                {workspaceUserEmail && (workspaceToken || getWorkspaceAccessToken()) && (
                  <span className="text-[10px] text-emerald-300 flex items-center gap-1 truncate max-w-[160px]">
                    <i className="fa-solid fa-circle-check"></i>
                    <span className="truncate">{workspaceUserEmail}</span>
                  </span>
                )}
              </div>
              {contactDriveUploadError && (
                <div className="text-[10px] text-amber-300 bg-black/30 border border-amber-500/40 rounded-lg px-2 py-1">
                  {contactDriveUploadError}
                </div>
              )}
            </div>

            <form onSubmit={handleSaveEditedContact} className="modal-body space-y-3 text-xs">
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">নাম: *</label>
                <input
                  type="text"
                  required
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  value={editContactName}
                  onChange={(e) => setEditContactName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">ফেসবুক প্রোফাইল লিংক:</label>
                <input
                  type="text"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  value={editContactFacebook}
                  onChange={(e) => setEditContactFacebook(e.target.value)}
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-zinc-300 font-semibold">ছবির লিংক:</label>
                  <label
                    htmlFor={isUploadingDrivePhoto ? undefined : 'contact-drive-photo-input'}
                    onClick={() => {
                      setDriveUploadTarget('edit');
                      setContactDriveUploadError(null);
                    }}
                    className={`text-[10px] text-amber-300 hover:text-amber-200 flex items-center gap-1 ${
                      isUploadingDrivePhoto ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                    }`}
                  >
                    <i className="fa-solid fa-upload"></i>
                    <span>ড্রাইভে ছবি আপলোড</span>
                  </label>
                </div>
                <input
                  type="text"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  placeholder="ড্রাইভে ইমেজ আপলোড করলে অটোমেটিক লিংক আসবে বা পেস্ট করুন..."
                  value={editContactPhoto}
                  onChange={(e) => setEditContactPhoto(e.target.value)}
                />
                {editContactPhoto.trim() && (
                  <div className="mt-1.5 flex items-center gap-2 bg-[#161628] p-1.5 rounded-lg border border-white/10">
                    <SafeImage
                      src={editContactPhoto}
                      alt="Preview"
                      className="w-9 h-9 rounded-lg object-cover shrink-0"
                      fallbackIcon="fa-user"
                    />
                    <span className="text-[10px] text-emerald-300 truncate">ছবির লিংক যুক্ত হয়েছে</span>
                  </div>
                )}
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                  <label className="text-zinc-300 font-semibold">মোবাইল নম্বর:</label>
                  <div className="flex items-center gap-1.5">
                    {'contacts' in navigator && (
                      <button
                        type="button"
                        onClick={() => handleNativeDeviceContactPick('edit')}
                        className="bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <i className="fa-solid fa-mobile-screen-button"></i>
                        <span>ফোন কন্টাক্ট</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const next = isPhonePickerOpen === 'edit' ? null : 'edit';
                        setIsPhonePickerOpen(next);
                        if (next && workspaceToken && phoneContactsList.length === 0) {
                          handleLoadGoogleContacts();
                        }
                      }}
                      className="bg-[#00d2ff]/15 hover:bg-[#00d2ff]/25 text-[#00d2ff] border border-[#00d2ff]/40 px-2 py-0.5 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <i className="fa-solid fa-address-book"></i>
                      <span>{isPhonePickerOpen === 'edit' ? 'তালিকা বন্ধ করুন' : 'কন্টাক্ট তালিকা থেকে বাছুন'}</span>
                    </button>
                  </div>
                </div>
                <input
                  type="tel"
                  autoComplete="tel"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  value={editContactPhone}
                  onChange={(e) => setEditContactPhone(e.target.value)}
                />
                {isPhonePickerOpen === 'edit' && (
                  <div className="mt-2 bg-[#161628] border border-[#00d2ff]/35 rounded-xl p-2.5 space-y-2 shadow-xl">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {!workspaceToken ? (
                        <button
                          type="button"
                          disabled={isConnectingWorkspace || isLoadingPhoneContacts}
                          onClick={handleLoadGoogleContacts}
                          className="bg-white hover:bg-zinc-100 text-[#1f1f1f] px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 shadow cursor-pointer"
                        >
                          <svg className="w-3.5 h-3.5" viewBox="0 0 48 48">
                            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                          </svg>
                          <span>{isLoadingPhoneContacts ? 'লোড হচ্ছে...' : 'Sign in with Google (মোবাইল কন্টাক্ট আনুন)'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isLoadingPhoneContacts}
                          onClick={handleLoadGoogleContacts}
                          className="bg-[#00d2ff]/20 hover:bg-[#00d2ff]/30 text-[#00d2ff] px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <i className={`fa-solid ${isLoadingPhoneContacts ? 'fa-spinner fa-spin' : 'fa-rotate'}`}></i>
                          <span>গুগল কন্টাক্ট রিফ্রেশ ({phoneContactsList.length})</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => vcfInputRef.current?.click()}
                        className="bg-zinc-700/70 hover:bg-zinc-700 text-zinc-200 px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <i className="fa-solid fa-file-import"></i>
                        <span>VCF ফাইল</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      className="w-full bg-[#10101c] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white focus:border-[#00d2ff] outline-none"
                      placeholder="নাম বা নম্বর লিখে খুঁজুন..."
                      value={phonePickerSearch}
                      onChange={(e) => setPhonePickerSearch(e.target.value)}
                    />
                    <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                      {availablePhoneChoices.length === 0 ? (
                        <div className="text-[11px] text-zinc-400 text-center py-2">
                          কোনো নম্বর পাওয়া যায়নি।
                        </div>
                      ) : (
                        availablePhoneChoices.map((entry) => (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => handleSelectPickedContact(entry, 'edit')}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#10101c] hover:bg-[#00d2ff]/15 border border-white/5 hover:border-[#00d2ff]/40 flex items-center justify-between gap-2 transition-all cursor-pointer"
                          >
                            <span className="font-semibold text-zinc-100 truncate text-[11px]">{entry.name}</span>
                            <span className="text-[#00d2ff] font-mono text-[11px] shrink-0">{entry.phone}</span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">ই-মেইল:</label>
                <input
                  type="email"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  value={editContactEmail}
                  onChange={(e) => setEditContactEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">ইউটিউব লিংক:</label>
                <input
                  type="text"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  value={editContactYoutube}
                  onChange={(e) => setEditContactYoutube(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">ওয়েবসাইট লিংক:</label>
                <input
                  type="text"
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none"
                  value={editContactWebsite}
                  onChange={(e) => setEditContactWebsite(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">অন্যান্য তথ্য:</label>
                <textarea
                  className="w-full bg-[#10101c] border border-white/10 rounded-xl px-3 py-2 text-white focus:border-[#00d2ff] outline-none resize-none h-16"
                  value={editContactOtherInfo}
                  onChange={(e) => setEditContactOtherInfo(e.target.value)}
                />
              </div>
              <div className="modal-footer pt-2">
                <button type="button" className="btn-small bg-zinc-700 text-white" onClick={() => setIsEditContactModalOpen(false)}>
                  বাতিল
                </button>
                <button type="submit" className="btn-submit">
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== CONFIRM DIALOG MODAL ==================== */}
      {confirmDialog && (
        <div
          className="modal-overlay"
          style={{ zIndex: 10050 }}
          onClick={() => setConfirmDialog(null)}
        >
          <div
            className="modal-card"
            style={{ maxWidth: '360px', borderColor: 'rgba(239, 68, 68, 0.45)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center space-y-4 py-1">
              <div className="text-3xl text-amber-400">
                <i className="fa-solid fa-circle-question"></i>
              </div>
              <p className="text-sm font-semibold text-white leading-relaxed">
                {confirmDialog.message}
              </p>
              <div className="flex items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setConfirmDialog(null)}
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-500 text-white cursor-pointer transition-colors"
                  onClick={() => {
                    const action = confirmDialog.onConfirm;
                    setConfirmDialog(null);
                    void action();
                  }}
                >
                  {confirmDialog.confirmLabel || 'নিশ্চিত করুন'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Site-Wide Editable Texts Controller & Live Editor Modal */}
      <SiteTextManager
        scopeRef={playerScopeRef}
        rules={siteTextRules}
        isAdmin={effectiveAdminPrivilege}
        isEditMode={isSiteTextEditMode}
        onSetEditMode={setIsSiteTextEditMode}
        isModalOpen={isSiteTextModalOpen}
        onCloseModal={() => setIsSiteTextModalOpen(false)}
        onSaveRules={persistSiteTextRules}
        onConnectCloudSync={handleConnectCloudAdmin}
        syncInfo={catalogSyncInfo}
        showToast={showToast}
      />
      {/* Admin-only Multi-Folder & ZIP/RAR Batch Import Modal (Videos & PDFs) */}
      {effectiveAdminPrivilege && batchImportModalKind && (
        <DeviceBatchImportModal
          kind={batchImportModalKind}
          isOpen={true}
          onClose={() => setBatchImportModalKind(null)}
          onCommit={
            batchImportModalKind === 'video'
              ? commitStagedDeviceVideos
              : commitStagedDevicePdfs
          }
          isSaving={
            batchImportModalKind === 'video'
              ? isSavingDeviceVideo
              : isSavingDevicePdf
          }
          saveProgress={
            batchImportModalKind === 'video'
              ? deviceFolderImportProgress
              : devicePdfFolderProgress
          }
          onNotify={showToast}
        />
      )}
      {/* Admin-only Excel / Google Sheets Bulk YouTube Video Import Modal */}
      {effectiveAdminPrivilege && (
        <ExcelVideoImportModal
          isOpen={isExcelVideoModalOpen}
          onClose={() => setIsExcelVideoModalOpen(false)}
          existingFolders={allVideoFolders}
          initialFolder={excelImportInitialFolder || allVideoFolders[0] || 'সাধারণ'}
          existingVideoKeysByFolder={existingVideoKeysByFolder}
          onImport={handleImportExcelVideos}
        />
      )}
    </div>
  );
};
