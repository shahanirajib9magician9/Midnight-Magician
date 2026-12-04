import React, { useState, useMemo } from 'react';
import { BOOKS, FEATURED_VIDEOS, APP_INFO } from '../data/appData';
import { Book, PageId, Poem } from '../types';
import { SafeImage } from './SafeImage';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPoem: (book: Book, poem: Poem) => void;
  onNavigate: (page: PageId) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  onSelectPoem,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');

  const searchResults = useMemo(() => {
    if (!query.trim()) return { poems: [], books: [], videos: [] };
    const q = query.toLowerCase().trim();

    const matchedPoems: { book: Book; poem: Poem }[] = [];
    BOOKS.forEach((book) => {
      book.poems?.forEach((poem) => {
        if (
          poem.title.toLowerCase().includes(q) ||
          poem.body.toLowerCase().includes(q)
        ) {
          matchedPoems.push({ book, poem });
        }
      });
    });

    const matchedBooks = BOOKS.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        (b.englishTitle && b.englishTitle.toLowerCase().includes(q)) ||
        b.description.toLowerCase().includes(q)
    );

    const matchedVideos = FEATURED_VIDEOS.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q)
    );

    return {
      poems: matchedPoems.slice(0, 15),
      books: matchedBooks,
      videos: matchedVideos,
    };
  }, [query]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div
        className="w-full max-w-2xl bg-[#18182b] border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="p-4 border-b border-white/10 flex items-center gap-3 bg-[#131322]">
          <i className="fa-solid fa-magnifying-glass text-amber-400 text-base"></i>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="কবিতার নাম, শব্দ বা বইয়ের নাম লিখুন (যেমন: মেঘমালতী, রূপকথা, ডায়েরী)..."
            className="w-full bg-transparent text-white placeholder-zinc-400 text-sm focus:outline-none"
            autoFocus
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="text-zinc-400 hover:text-white p-1"
            >
              <i className="fa-solid fa-xmark text-sm"></i>
            </button>
          )}
          <button
            onClick={onClose}
            className="px-2.5 py-1 text-xs text-zinc-300 bg-white/5 hover:bg-white/10 rounded-lg border border-white/10 transition-colors"
          >
            বন্ধ
          </button>
        </div>

        {/* Content / Results */}
        <div className="p-4 overflow-y-auto space-y-4">
          {!query.trim() ? (
            <div className="text-center py-8">
              <p className="text-sm text-zinc-300 font-medium">
                {APP_INFO.bengaliName}-এর কবিতা, বই বা বিষয় দ্রুত অনুসন্ধান করুন
              </p>
              <div className="flex flex-wrap gap-2 justify-center mt-3">
                {['মেঘমালতী', 'রূপকথা', 'বৃষ্টি', 'ডায়েরী', 'জোছনাবতী', 'কাগজের পাখি'].map((tag) => (
                  <button
                    key={tag}
                    onClick={() => setQuery(tag)}
                    className="text-xs bg-amber-500/10 text-amber-300 border border-amber-500/30 px-2.5 py-1 rounded-full hover:bg-amber-500/20"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* Matched Poems */}
              {searchResults.poems.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-2">
                    কবিতাসমূহ ({searchResults.poems.length})
                  </h4>
                  <div className="space-y-2">
                    {searchResults.poems.map(({ book, poem }) => (
                      <div
                        key={`${book.id}-${poem.id}`}
                        onClick={() => {
                          onSelectPoem(book, poem);
                          onClose();
                        }}
                        className="p-2.5 rounded-xl bg-[#1e1e33] hover:bg-amber-500/15 border border-white/5 hover:border-amber-500/30 cursor-pointer transition-all"
                      >
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-semibold text-white">
                            {poem.title}
                          </span>
                          <span className="text-[10px] text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded">
                            {book.title}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-300 line-clamp-2 mt-1">
                          {poem.body}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Matched Books */}
              {searchResults.books.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-2">
                    বইসমূহ ({searchResults.books.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {searchResults.books.map((b) => (
                      <div
                        key={b.id}
                        onClick={() => {
                          onNavigate('book');
                          onClose();
                        }}
                        className="p-2.5 rounded-xl bg-[#1e1e33] hover:bg-amber-500/15 border border-white/5 hover:border-amber-500/30 flex items-center gap-3 cursor-pointer"
                      >
                        <div className="w-12 h-16 rounded overflow-hidden shadow flex-shrink-0 bg-[#202038]">
                          <SafeImage
                            src={b.coverImage}
                            alt={b.title}
                            className="w-full h-full object-cover"
                            fallbackIcon="fa-book-open"
                          />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-white">
                            {b.title}
                          </p>
                          <p className="text-[11px] text-zinc-400 line-clamp-1">
                            {b.poems && b.poems.length > 0
                              ? `${b.poems.length}টি কবিতা অন্তর্ভুক্ত`
                              : (b.folder || 'PDF বই')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.poems.length === 0 &&
                searchResults.books.length === 0 &&
                searchResults.videos.length === 0 && (
                  <div className="text-center py-8 text-zinc-400 text-sm">
                    "{query}" দিয়ে কোনো ফলাফল পাওয়া যায়নি। অন্য কোনো শব্দ দিয়ে চেষ্টা করুন।
                  </div>
                )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
