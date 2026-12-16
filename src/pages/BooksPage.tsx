import React, { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { BOOKS } from '../data/appData';
import { Book, PageId, Poem } from '../types';

interface BooksPageProps {
  onNavigate: (page: PageId) => void;
  selectedBookId?: string | null;
  selectedPoemId?: string | null;
}

export type BookCategoryKey = 'all' | 'Poetry' | 'Mathematics' | 'Tutorials';

interface CategoryMeta {
  id: string;
  nameBn: string;
  nameEn: string;
  icon: string;
  color: string;
  badgeClass: string;
  borderClass: string;
  description: string;
}

const CATEGORY_DEFINITIONS: Record<string, CategoryMeta> = {
  Poetry: {
    id: 'Poetry',
    nameBn: 'কবিতা সমগ্র',
    nameEn: 'Poetry',
    icon: 'fa-solid fa-feather-pointed',
    color: 'text-amber-400',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    borderClass: 'border-amber-500/40',
    description: 'শাহানী রাজীবের সকল সৃষ্টিশীল কাব্যগ্রন্থ, কবিতা সমগ্র ও নির্জন অনুভূতির শব্দগাঁথুনি।',
  },
  Mathematics: {
    id: 'Mathematics',
    nameBn: 'গণিত ও গবেষণা',
    nameEn: 'Mathematics',
    icon: 'fa-solid fa-calculator',
    color: 'text-emerald-400',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    borderClass: 'border-emerald-500/40',
    description: 'পাই টেস্ট ও গণিত-ভিত্তিক বিশেষ গবেষণাধর্মী ই-বুক ও মনস্তাত্ত্বিক প্রেজেন্টেশন।',
  },
  Tutorials: {
    id: 'Tutorials',
    nameBn: 'টিউটোরিয়াল ও ম্যাজিক',
    nameEn: 'Tutorials',
    icon: 'fa-solid fa-wand-magic-sparkles',
    color: 'text-cyan-400',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    borderClass: 'border-cyan-500/40',
    description: 'বিশ্বমানের জাদুবিদ্যা, কার্ড ট্রিকস, মেন্টালিজম ও স্কিল টিউটোরিয়াল বই সমগ্র।',
  },
};

// Helper to determine book category
function getBookCategory(book: Book): 'Poetry' | 'Mathematics' | 'Tutorials' | string {
  if (book.category) {
    const cat = book.category.trim();
    if (/poet|কবিতা|কাব্য/i.test(cat)) return 'Poetry';
    if (/math|গণিত|পাই/i.test(cat)) return 'Mathematics';
    if (/tut|mag|জাদু|ম্যাজিক|টিউটোরিয়াল|trick|card/i.test(cat)) return 'Tutorials';
    return cat;
  }
  const text = `${book.title || ''} ${book.name || ''} ${book.folder || ''} ${book.description || ''}`.toLowerCase();
  if (/পাই|pi test|math|গণিত/i.test(text)) return 'Mathematics';
  if (/magic|ম্যাজিক|tutorial|টিউটোরিয়াল|trick|card|midnight|telepathic/i.test(text)) return 'Tutorials';
  if (book.poems && book.poems.length > 0) return 'Poetry';
  return 'Poetry';
}

import { SafeImage } from '../components/SafeImage';
import {
  getEmbedPdfUrl,
  formatGoogleDriveEmbedUrl,
  getDocsViewerEmbedUrl,
  getDownloadPdfUrl,
  getDriveDirectViewUrl,
  extractDriveId,
} from '../utils/urlHelper';

export const BooksPage: React.FC<BooksPageProps> = ({
  onNavigate,
  selectedBookId = null,
  selectedPoemId = null,
}) => {
  // Real-time Firestore Books
  const [firestoreBooks, setFirestoreBooks] = useState<Book[]>([]);

  // Selected Category filter ('all' or 'Poetry' | 'Mathematics' | 'Tutorials')
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');

  // Selected PDF Book for the Secure Modal Overlay
  const [selectedPdfBook, setSelectedPdfBook] = useState<Book | null>(null);
  const [viewerMode, setViewerMode] = useState<'drive' | 'docs'>('drive');

  // Active book for poem reading view
  const [activeBook, setActiveBook] = useState<Book | null>(null);
  const [activePoem, setActivePoem] = useState<Poem | null>(null);
  const [fontSize, setFontSize] = useState<'sm' | 'base' | 'lg'>('base');
  const [copied, setCopied] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');

  // Listen to Firestore 'books' collection in real-time
  useEffect(() => {
    const q = query(collection(db, 'books'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const removedIds = new Set([
          'midnight_magician_rajib',
          'telepathic_sketchbook_rajib',
          'pi_test_rajib',
          '52_amazing_card_tricks',
        ]);
        const list: Book[] = [];
        snapshot.forEach((docSnap) => {
          if (removedIds.has(docSnap.id)) return;
          const d = docSnap.data();
          list.push({
            id: docSnap.id,
            key: docSnap.id,
            title: d.name || d.title || 'বই',
            name: d.name || d.title || 'বই',
            url: d.url || '',
            pdfUrl: d.url || '',
            category: d.category || '',
            coverImage: d.coverImage || '',
            folder: d.folder || 'সাধারণ',
            description: d.description || '',
            poems: [],
          });
        });
        setFirestoreBooks(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'books');
      }
    );
    return () => unsubscribe();
  }, []);

  // Merge static BOOKS and Firestore books
  const mergedBooks = useMemo(() => {
    const map = new Map<string, Book>();
    // Add appData BOOKS first
    BOOKS.forEach((b) => {
      map.set(b.id, b);
    });
    // Add / overwrite with Firestore books
    firestoreBooks.forEach((fb) => {
      map.set(fb.id, {
        ...(map.get(fb.id) || {}),
        ...fb,
      });
    });
    return Array.from(map.values());
  }, [firestoreBooks]);

  // Synchronize initial book if selected via props
  useEffect(() => {
    if (selectedBookId) {
      const b = mergedBooks.find((item) => item.id === selectedBookId);
      if (b) {
        if (b.url || b.pdfUrl) {
          setSelectedPdfBook(b);
        } else {
          setActiveBook(b);
          if (selectedPoemId && b.poems && b.poems.length > 0) {
            const p = b.poems.find((item) => item.id === selectedPoemId);
            setActivePoem(p || b.poems[0] || null);
          } else if (b.poems && b.poems.length > 0) {
            setActivePoem(b.poems[0]);
          }
        }
      }
    }
  }, [selectedBookId, selectedPoemId, mergedBooks]);

  // Group books by category
  const groupedByCategory = useMemo(() => {
    const groups: Record<string, Book[]> = {
      Poetry: [],
      Mathematics: [],
      Tutorials: [],
    };

    mergedBooks.forEach((book) => {
      const cat = getBookCategory(book);
      if (!groups[cat]) {
        groups[cat] = [];
      }
      groups[cat].push(book);
    });

    return groups;
  }, [mergedBooks]);

  // Category list with counts
  const categoriesList = useMemo(() => {
    const standardKeys = ['Poetry', 'Mathematics', 'Tutorials'];
    const otherKeys = Object.keys(groupedByCategory).filter((k) => !standardKeys.includes(k) && groupedByCategory[k].length > 0);
    return [...standardKeys, ...otherKeys];
  }, [groupedByCategory]);

  // Distinct folder names across merged books
  const folderList = useMemo(() => {
    const map = new Map<string, number>();
    mergedBooks.forEach((b) => {
      const folderName = (b.folder || 'সাধারণ').trim();
      map.set(folderName, (map.get(folderName) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [mergedBooks]);

  // Handle clicking on a book entry
  const handleBookClick = (book: Book) => {
    // If book has a PDF or Google Drive URL, open the secure overlay reader
    if (book.url || book.pdfUrl) {
      setSelectedPdfBook(book);
      return;
    }

    // If it's a poetry collection without PDF, open the poem reader view
    if (book.poems && book.poems.length > 0) {
      setActiveBook(book);
      setActivePoem(book.poems[0] || null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Default fallback
    setSelectedPdfBook(book);
  };

  const handleCopyPoem = () => {
    if (!activePoem) return;
    const textToCopy = `${activePoem.title}\n— শাহানী রাজীব\n\n${activePoem.body}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const filteredPoems = activeBook?.poems
    ? activeBook.poems.filter(
        (p) =>
          p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          p.body.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : [];

  const fontSizeClasses = {
    sm: 'text-xs leading-relaxed',
    base: 'text-sm leading-loose',
    lg: 'text-base leading-loose font-medium',
  };

  // If viewing poem reader for a poetry book
  if (activeBook) {
    return (
      <div className="space-y-6">
        {/* Navigation Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setActiveBook(null);
                setActivePoem(null);
              }}
              className="flex items-center gap-1.5 bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black border border-amber-500/30 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer"
            >
              <i className="fa-solid fa-arrow-left text-xs"></i>
              <span>বই তালিকায় ফিরুন</span>
            </button>
            <button
              onClick={() => onNavigate('home')}
              className="flex items-center gap-1.5 bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 px-3 py-1.5 rounded-xl text-xs transition-colors cursor-pointer"
            >
              <i className="fa-solid fa-house text-xs"></i>
              <span>হোম</span>
            </button>
            {(activeBook.url || activeBook.pdfUrl) && (
              <button
                onClick={() => setSelectedPdfBook(activeBook)}
                className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-black px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer"
              >
                <i className="fa-solid fa-book-open text-xs"></i>
                <span>পিডিএফ রিডার খুলুন</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 bg-[#18182b] border border-white/10 rounded-xl p-1">
            <span className="text-[11px] text-zinc-400 px-1.5">হরফের আকার:</span>
            {(['sm', 'base', 'lg'] as const).map((size) => (
              <button
                key={size}
                onClick={() => setFontSize(size)}
                className={`px-2 py-0.5 rounded text-xs transition-all ${
                  fontSize === size
                    ? 'bg-amber-500 text-black font-bold'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                {size === 'sm' ? 'ছোট' : size === 'base' ? 'স্বাভাবিক' : 'বড়'}
              </button>
            ))}
          </div>
        </div>

        {/* Book Header Card */}
        <div className="bg-[#18182b] border border-amber-500/30 rounded-3xl p-5 shadow-2xl flex flex-col sm:flex-row items-center gap-5">
          <div className="w-28 sm:w-36 h-36 sm:h-48 rounded-xl overflow-hidden border border-amber-500/40 shadow-xl flex-shrink-0 bg-[#121220]">
            <SafeImage
              src={activeBook.coverImage}
              alt={activeBook.title}
              className="w-full h-full object-cover"
              fallbackIcon="fa-book-open"
            />
          </div>

          <div className="space-y-2 text-center sm:text-left flex-1">
            <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-start">
              <span className="inline-block bg-amber-500/15 text-amber-400 border border-amber-500/30 px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                {activeBook.folder || 'গ্রন্থাবলী'} • {activeBook.poems?.length || 0} টি কবিতা
              </span>
              {(activeBook.url || activeBook.pdfUrl) && (
                <span className="inline-block bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                  PDF সংযুক্ত
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              {activeBook.title}
            </h2>
            {activeBook.englishTitle && (
              <p className="text-xs text-zinc-400 font-['Poppins',sans-serif]">
                {activeBook.englishTitle}
              </p>
            )}
            <p className="text-xs text-zinc-300 leading-relaxed max-w-xl">
              {activeBook.description}
            </p>

            {(activeBook.url || activeBook.pdfUrl) && (
              <div className="pt-2 flex items-center gap-2 justify-center sm:justify-start">
                <button
                  onClick={() => setSelectedPdfBook(activeBook)}
                  className="bg-amber-500 hover:bg-amber-400 text-black px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
                >
                  <i className="fa-solid fa-expand"></i>
                  <span>বড় পর্দায় পিডিএফ পড়ুন</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Poem Selector & Search */}
        {activeBook.poems && activeBook.poems.length > 0 && (
          <div className="bg-[#18182b] border border-amber-500/25 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-feather text-amber-400"></i>
                <h3 className="text-sm font-semibold text-amber-400">
                  কবিতা নির্বাচন করুন (সূচিপত্র)
                </h3>
              </div>

              <div className="relative w-full sm:w-64">
                <input
                  type="text"
                  placeholder="সূচিপত্রে খুঁজুন..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-[#131322] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder-zinc-400 focus:outline-none focus:border-amber-500/50"
                />
                <i className="fa-solid fa-magnifying-glass absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs"></i>
              </div>
            </div>

            {/* Dropdown Menu */}
            <div>
              <select
                value={activePoem ? activePoem.id : ''}
                onChange={(e) => {
                  const found = activeBook.poems?.find((p) => p.id === e.target.value);
                  setActivePoem(found || null);
                }}
                className="w-full bg-[#1c1c2e] text-white border border-amber-500/40 rounded-xl p-3 text-sm focus:outline-none focus:border-amber-400 cursor-pointer shadow-inner"
              >
                <option value="">-- সূচিপত্র থেকে কবিতা নির্বাচন করুন --</option>
                {filteredPoems.map((p, index) => (
                  <option key={p.id} value={p.id} className="bg-[#18182b] py-1">
                    {index + 1}. {p.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Poem Display Reader */}
            {activePoem && (
              <div className="mt-4 bg-[#141424] border border-amber-500/30 rounded-2xl p-5 sm:p-7 shadow-2xl relative">
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3 mb-4">
                  <div>
                    <h4 className="text-lg sm:text-xl font-bold text-amber-400 tracking-wide">
                      {activePoem.title}
                    </h4>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      — শাহানী রাজীব
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyPoem}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black border border-amber-500/30 text-xs font-semibold transition-all cursor-pointer"
                      title="কবিতা কপি করুন"
                    >
                      <i className={`fa-solid ${copied ? 'fa-check text-green-400' : 'fa-copy'}`}></i>
                      <span>{copied ? 'কপি হয়েছে!' : 'কপি করুন'}</span>
                    </button>
                  </div>
                </div>

                {/* Poem Content */}
                <div
                  className={`text-zinc-200 whitespace-pre-wrap font-serif ${fontSizeClasses[fontSize]} selection:bg-amber-500/40`}
                  style={{
                    fontFamily: "'Tiro Bangla', 'Hind Siliguri', serif",
                    lineHeight: '1.9',
                  }}
                >
                  {activePoem.body}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // Helper to render an individual book card (cover-first vertical grid card optimized for mobile & desktop)
  const renderBookCard = (book: Book) => {
    const displayTitle = book.title || book.name || 'বই';
    const hasPdf = Boolean(book.url || book.pdfUrl);
    const catKey = getBookCategory(book);
    const meta = CATEGORY_DEFINITIONS[catKey] || {
      id: catKey,
      nameBn: catKey,
      nameEn: catKey,
      icon: 'fa-solid fa-book',
      color: 'text-zinc-300',
      badgeClass: 'bg-zinc-800 text-zinc-300 border-zinc-700',
      borderClass: 'border-zinc-700',
      description: '',
    };

    return (
      <div
        key={book.id}
        onClick={() => handleBookClick(book)}
        className="bg-[#18182b] hover:bg-[#1f1f38] border border-amber-500/30 hover:border-amber-400 rounded-xl sm:rounded-2xl p-2 sm:p-3 flex flex-col cursor-pointer transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-amber-500/20 group relative"
      >
        {/* Cover Image */}
        <div className="w-full aspect-[14/21.6] rounded-lg sm:rounded-xl overflow-hidden border border-white/15 shadow-md bg-[#121220] relative mb-2">
          <SafeImage
            src={book.coverImage}
            alt={displayTitle}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            fallbackIcon="fa-book-open"
          />
          <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
            <i className="fa-solid fa-expand text-xs sm:text-sm text-amber-300"></i>
          </div>

          {hasPdf && (
            <span className="absolute top-1.5 right-1.5 text-[8px] sm:text-[9px] text-cyan-200 bg-[#0d0d17]/85 backdrop-blur-sm px-1.5 py-0.5 rounded border border-cyan-500/35 font-bold">
              PDF
            </span>
          )}
        </div>

        {/* Book Info */}
        <div className="flex-1 flex flex-col justify-between gap-1.5 min-w-0">
          <div className="space-y-1">
            <span className={`text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded border inline-flex items-center gap-1 font-semibold max-w-full truncate ${meta.badgeClass}`}>
              <i className={`${meta.icon} text-[8px] sm:text-[9px] shrink-0`}></i>
              <span className="truncate">{meta.nameEn || catKey}</span>
            </span>

            <h3 className="text-[11px] sm:text-xs font-bold text-white group-hover:text-amber-400 transition-colors leading-snug line-clamp-2">
              {displayTitle}
            </h3>
          </div>

          <div className="pt-1 flex items-center justify-between gap-1 border-t border-white/5">
            <span className="text-[10px] sm:text-[11px] text-amber-400 font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform truncate">
              <span className="truncate">{hasPdf ? 'পড়ুন' : 'খুলুন'}</span>
              <i className="fa-solid fa-arrow-right text-[9px] shrink-0"></i>
            </span>
            {hasPdf && (
              <a
                href={getDownloadPdfUrl(book.url || book.pdfUrl)}
                target="_blank"
                rel="noopener noreferrer"
                download
                onClick={(e) => e.stopPropagation()}
                className="text-[9px] sm:text-[10px] text-emerald-300 hover:text-white bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 rounded flex items-center gap-1 transition-colors shrink-0"
                title="সরাসরি ডাউনলোড"
              >
                <i className="fa-solid fa-download text-[9px]"></i>
                <span className="hidden sm:inline">ডাউনলোড</span>
              </a>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ==================== MAIN BOOKS CATALOG ====================
  return (
    <div className="space-y-6">
      {/* Top Header & Search */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-wide flex items-center gap-2">
            <i className="fa-solid fa-book-bookmark text-amber-400"></i>
            <span>বই সমগ্র ও ক্যাটাগরি</span>
          </h2>
          <p className="text-xs text-amber-400/90 mt-1">
            ক্যাটাগরি অনুযায়ী সাজানো শাহানী রাজীবের কবিতা, গণিত ও টিউটোরিয়াল সংগ্রহ
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          <div className="relative flex-1 sm:w-60">
            <input
              type="text"
              placeholder="বই খুঁজুন..."
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              className="w-full bg-[#18182b] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder-zinc-400 focus:outline-none focus:border-amber-500/50"
            />
            <i className="fa-solid fa-magnifying-glass absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs"></i>
          </div>
          <button
            onClick={() => onNavigate('home')}
            className="flex items-center gap-1.5 bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black border border-amber-500/30 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex-shrink-0"
          >
            <i className="fa-solid fa-house"></i>
            <span>হোম</span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* ======= CATEGORY NAVIGATION TABS / PILLS FOR BETTER UX ======= */}
      {/* ============================================================== */}
      <div className="bg-[#18182b] border border-white/10 rounded-2xl p-2.5 sm:p-3 shadow-lg">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-bold text-zinc-400 px-1 uppercase tracking-wider flex items-center gap-1">
            <i className="fa-solid fa-filter text-amber-400"></i> ক্যাটাগরি:
          </span>

          {/* All Books Button */}
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-amber-500 text-black shadow-md font-bold'
                : 'bg-[#202038] text-zinc-300 hover:text-white hover:bg-[#282846] border border-white/5'
            }`}
          >
            <i className="fa-solid fa-layer-group text-[11px]"></i>
            <span>সব ক্যাটাগরি</span>
            <span className="text-[10px] px-1.5 py-0.2 bg-black/25 rounded-full ml-0.5">
              {mergedBooks.length}
            </span>
          </button>

          {/* Individual Category Pills */}
          {categoriesList.map((catKey) => {
            const meta = CATEGORY_DEFINITIONS[catKey] || {
              id: catKey,
              nameBn: catKey,
              nameEn: catKey,
              icon: 'fa-solid fa-folder',
              color: 'text-zinc-300',
              badgeClass: 'bg-zinc-800 text-zinc-300 border-zinc-700',
              borderClass: '',
              description: '',
            };
            const count = (groupedByCategory[catKey] || []).length;
            const isSelected = selectedCategory === catKey;

            return (
              <button
                key={catKey}
                onClick={() => setSelectedCategory(catKey)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                  isSelected
                    ? 'bg-amber-500 text-black shadow-md font-bold'
                    : 'bg-[#202038] text-zinc-300 hover:text-white hover:bg-[#282846] border border-white/5'
                }`}
              >
                <i className={`${meta.icon} text-[11px] ${isSelected ? 'text-black' : meta.color}`}></i>
                <span>{meta.nameBn}</span>
                <span className="text-[10px] text-zinc-400 font-normal">({meta.nameEn})</span>
                <span className="text-[10px] px-1.5 py-0.2 bg-black/25 rounded-full ml-0.5 font-bold">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ============================================================== */}
      {/* ======= FOLDER LIST FILTER (WRAP GRID, NO SCROLLBAR) ========= */}
      {/* ============================================================== */}
      {folderList.length > 1 && (
        <div className="bg-[#18182b] border border-white/10 rounded-2xl p-2.5 sm:p-3 shadow-lg overflow-visible">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-zinc-400 px-1 uppercase tracking-wider flex items-center gap-1">
              <i className="fa-solid fa-folder-open text-cyan-400"></i> ফোল্ডার:
            </span>
            <button
              type="button"
              onClick={() => setSelectedFolder('all')}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                selectedFolder === 'all'
                  ? 'bg-cyan-500 text-black font-bold shadow-md'
                  : 'bg-[#202038] text-zinc-300 hover:text-white hover:bg-[#282846] border border-white/5'
              }`}
            >
              <span>সব ফোল্ডার</span>
              <span className="text-[10px] px-1.5 bg-black/25 rounded-full">{mergedBooks.length}</span>
            </button>
            {folderList.map((f) => {
              const isSelected = selectedFolder === f.name;
              return (
                <button
                  key={f.name}
                  type="button"
                  onClick={() => setSelectedFolder(f.name)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-500 text-black font-bold shadow-md'
                      : 'bg-[#202038] text-zinc-300 hover:text-white hover:bg-[#282846] border border-white/5'
                  }`}
                >
                  <i className={`fa-solid fa-folder text-[10px] ${isSelected ? 'text-black' : 'text-cyan-400'}`}></i>
                  <span>{f.name}</span>
                  <span className="text-[10px] px-1.5 bg-black/25 rounded-full font-bold">{f.count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ======= BOOKS DISPLAY GROUPED BY CATEGORIES (NO SCROLL) ====== */}
      {/* ============================================================== */}
      <div className="space-y-6 sm:space-y-8 overflow-visible">
        {categoriesList.map((catKey) => {
          // If a specific category filter is active, skip other categories
          if (selectedCategory !== 'all' && selectedCategory !== catKey) {
            return null;
          }

          const rawBooks = groupedByCategory[catKey] || [];
          // Filter by folder & search query if present
          const booksInCat = rawBooks.filter((b) => {
            if (selectedFolder !== 'all' && (b.folder || 'সাধারণ').trim() !== selectedFolder) {
              return false;
            }
            if (!catalogSearch) return true;
            const q = catalogSearch.toLowerCase();
            const title = (b.title || b.name || '').toLowerCase();
            const desc = (b.description || '').toLowerCase();
            const folder = (b.folder || '').toLowerCase();
            return title.includes(q) || desc.includes(q) || folder.includes(q);
          });

          if (booksInCat.length === 0) {
            return null;
          }

          const meta = CATEGORY_DEFINITIONS[catKey] || {
            id: catKey,
            nameBn: catKey,
            nameEn: catKey,
            icon: 'fa-solid fa-folder-open',
            color: 'text-amber-400',
            badgeClass: 'bg-zinc-800 text-zinc-300 border-zinc-700',
            borderClass: 'border-zinc-700',
            description: '',
          };

          return (
            <section
              key={catKey}
              id={`category-${catKey.toLowerCase()}`}
              className="space-y-3 scroll-mt-20 overflow-visible"
            >
              {/* Category Section Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-white/10 gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#202036] border border-white/10 flex items-center justify-center text-amber-400 shadow-inner">
                    <i className={`${meta.icon} text-sm ${meta.color}`}></i>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                        <span>{meta.nameBn}</span>
                        <span className="text-xs font-normal text-zinc-400">({meta.nameEn})</span>
                      </h3>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${meta.badgeClass}`}>
                        {booksInCat.length} টি বই
                      </span>
                    </div>
                    {meta.description && (
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {meta.description}
                      </p>
                    )}
                  </div>
                </div>

                {selectedCategory === 'all' && (
                  <button
                    onClick={() => setSelectedCategory(catKey)}
                    className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 self-start sm:self-auto cursor-pointer"
                  >
                    <span>কেবল এই ক্যাটাগরি দেখুন</span>
                    <i className="fa-solid fa-arrow-right text-[10px]"></i>
                  </button>
                )}
              </div>

              {/* Mobile-Optimized Responsive CSS Grid of All Book Covers (No Internal Scrollbar) */}
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 sm:gap-3.5 overflow-visible">
                {booksInCat.map(renderBookCard)}
              </div>
            </section>
          );
        })}
      </div>

      {/* ============================================================== */}
      {/* ======= SECURE OVERLAY / MODAL WITH GOOGLE DRIVE IFRAME ======= */}
      {/* ============================================================== */}
      {selectedPdfBook && (
        <div
          className="fixed inset-0 z-[9999] animate-fadeIn"
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: '100vh',
            margin: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.9)',
            backdropFilter: 'blur(8px)',
          }}
          onClick={() => setSelectedPdfBook(null)}
        >
          {/* Modal Container */}
          <div
            className="relative flex flex-col rounded-2xl bg-[#141424] border border-amber-500/40 shadow-2xl p-3 sm:p-5"
            style={{ width: '92%', height: '90%' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="w-full flex items-center justify-between pb-3 mb-2 border-b border-zinc-700/80 flex-wrap gap-2">
              <div className="flex items-center gap-2 overflow-hidden">
                <i className="fa-solid fa-book-open text-amber-400 text-lg"></i>
                <h3 className="font-bold text-sm sm:text-base text-white truncate max-w-xs sm:max-w-md">
                  {selectedPdfBook.title || selectedPdfBook.name}
                </h3>
                {selectedPdfBook.category && (
                  <span className="text-[11px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full hidden sm:inline-block">
                    📁 {selectedPdfBook.category}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Engine Selector */}
                <div className="flex items-center bg-[#1c1c30] p-0.5 rounded-lg border border-white/10 text-xs">
                  <button
                    type="button"
                    onClick={() => setViewerMode('drive')}
                    className={`px-2.5 py-1 rounded-md transition-all font-medium flex items-center gap-1 cursor-pointer ${
                      viewerMode === 'drive'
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
                    onClick={() => setViewerMode('docs')}
                    className={`px-2.5 py-1 rounded-md transition-all font-medium flex items-center gap-1 cursor-pointer ${
                      viewerMode === 'docs'
                        ? 'bg-amber-500 text-black font-bold shadow'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                    title="বিকল্প গুগল ডক্স ভিউয়ার (কুকিজ সমস্যা হলে এটি কাজ করে)"
                  >
                    <i className="fa-solid fa-file-pdf text-[11px]"></i>
                    <span className="hidden sm:inline">বিকল্প ডক্স ভিউয়ার</span>
                  </button>
                </div>

                <a
                  href={getDriveDirectViewUrl(selectedPdfBook.url || selectedPdfBook.pdfUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#24243b] hover:bg-cyan-500 hover:text-black text-cyan-300 border border-cyan-400/30 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
                  title="নতুন ট্যাবে সরাসরি গুগল ড্রাইভে পড়ুন"
                >
                  <i className="fa-solid fa-arrow-up-right-from-square text-xs"></i>
                  <span className="hidden sm:inline">ড্রাইভে খুলুন</span>
                </a>
                <a
                  href={getDownloadPdfUrl(selectedPdfBook.url || selectedPdfBook.pdfUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
                  title="বইটি ডাউনলোড করুন"
                >
                  <i className="fa-solid fa-download text-xs"></i>
                  <span className="hidden sm:inline">ডাউনলোড</span>
                </a>
                <button
                  onClick={() => setSelectedPdfBook(null)}
                  className="bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white border border-red-500/30 px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                  title="বন্ধ করুন"
                >
                  <i className="fa-solid fa-xmark text-sm"></i>
                  <span>বন্ধ</span>
                </button>
              </div>
            </div>

            {/* Google Drive Sharing Guidance Banner */}
            {extractDriveId(selectedPdfBook.url || selectedPdfBook.pdfUrl) && (
              <div className="w-full bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-1.5 mb-2 text-[11px] text-amber-200/90 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <i className="fa-solid fa-circle-info text-amber-400 text-xs flex-shrink-0"></i>
                  <span>
                    প্রিভিউ না আসলে <strong>'বিকল্প ডক্স ভিউয়ার'</strong> বা <strong>'ড্রাইভে খুলুন'</strong> চাপুন।
                  </span>
                </div>
              </div>
            )}

            {/* The Centered Google Drive / Docs PDF Viewer Iframe */}
            <div
              className="w-full flex-1 flex items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#0d0d17] shadow-inner"
              style={{ width: '100%', height: '88%' }}
            >
              <iframe
                key={`${viewerMode}-${selectedPdfBook.id}`}
                src={
                  viewerMode === 'drive'
                    ? formatGoogleDriveEmbedUrl(selectedPdfBook.url || selectedPdfBook.pdfUrl)
                    : getDocsViewerEmbedUrl(selectedPdfBook.url || selectedPdfBook.pdfUrl)
                }
                className="w-full h-full border-none bg-[#0d0d17]"
                title={selectedPdfBook.title || selectedPdfBook.name}
                allow="autoplay; fullscreen"
              >
                এই ব্রাউজারে সরাসরি পিডিএফ প্রদর্শিত হচ্ছে না। অনুগ্রহ করে{' '}
                <a
                  href={getDriveDirectViewUrl(selectedPdfBook.url || selectedPdfBook.pdfUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-400 font-bold underline"
                >
                  গুগল ড্রাইভে বইটি পড়ুন
                </a>।
              </iframe>
            </div>

            {/* Modal Bottom Bar */}
            <div className="w-full flex items-center justify-between pt-2 text-[11px] text-zinc-400 flex-wrap gap-2">
              <span>
                <i className="fa-regular fa-lightbulb text-amber-400 mr-1"></i>
                বই পড়ার জন্য মাউস দিয়ে স্ক্রোল করুন অথবা মোবাইল স্ক্রিনে সোয়াইপ করুন।
              </span>
              {selectedPdfBook.description && (
                <span className="text-amber-300/80 truncate max-w-lg hidden md:inline">
                  {selectedPdfBook.description}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
