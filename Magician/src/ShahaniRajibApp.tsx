import { useState } from 'react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { BottomNav } from './components/BottomNav';
import { SearchModal } from './components/SearchModal';
import { HomePage } from './pages/HomePage';
import { BooksPage } from './pages/BooksPage';
import { MagicPage } from './pages/MagicPage';
import { CubePage } from './pages/CubePage';
import { ChessPage } from './pages/ChessPage';
import { ExcelPage } from './pages/ExcelPage';
import { StudyPage } from './pages/StudyPage';
import { GalleryPages } from './pages/GalleryPages';
import { PageId, Book, Poem } from './types';

export function ShahaniRajibApp() {
  const [currentPage, setCurrentPage] = useState<PageId>('home');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [selectedPoemId, setSelectedPoemId] = useState<string | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const handleNavigate = (page: PageId) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectPoemFromSearch = (book: Book, poem: Poem) => {
    setSelectedBookId(book.id);
    setSelectedPoemId(poem.id);
    setCurrentPage('book');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#0d0d17] text-[#f0f0f5] flex flex-col font-sans selection:bg-amber-500 selection:text-black">
      {/* Top Header */}
      <Header
        currentPage={currentPage}
        onPageChange={handleNavigate}
        onOpenSearch={() => setIsSearchOpen(true)}
      />

      {/* Main Container */}
      <main className="max-w-4xl w-full mx-auto px-3.5 sm:px-4 py-4 flex-1">
        {currentPage === 'home' && <HomePage onNavigate={handleNavigate} />}

        {currentPage === 'book' && (
          <BooksPage
            onNavigate={handleNavigate}
            selectedBookId={selectedBookId}
            selectedPoemId={selectedPoemId}
          />
        )}

        {currentPage === 'magic' && <MagicPage onNavigate={handleNavigate} />}
        {currentPage === 'cube' && <CubePage onNavigate={handleNavigate} />}
        {currentPage === 'chess' && <ChessPage onNavigate={handleNavigate} />}
        {currentPage === 'excel' && <ExcelPage onNavigate={handleNavigate} />}
        {currentPage === 'study' && <StudyPage onNavigate={handleNavigate} />}

        {currentPage === 'sub-certificate' && (
          <GalleryPages type="certificate" onNavigate={handleNavigate} />
        )}
        {currentPage === 'sub-award' && (
          <GalleryPages type="award" onNavigate={handleNavigate} />
        )}
        {currentPage === 'sub-career' && (
          <GalleryPages type="career" onNavigate={handleNavigate} />
        )}
      </main>

      {/* Search Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectPoem={handleSelectPoemFromSearch}
        onNavigate={handleNavigate}
      />

      {/* Mobile Floating Bottom Navigation */}
      <BottomNav currentPage={currentPage} onPageChange={handleNavigate} />

      {/* Footer */}
      <Footer />
    </div>
  );
}
