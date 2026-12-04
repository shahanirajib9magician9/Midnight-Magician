import React from 'react';
import { PageId } from '../types';
import { APP_INFO } from '../data/appData';

interface HeaderProps {
  currentPage: PageId;
  onPageChange: (page: PageId) => void;
  onOpenSearch: () => void;
}

export const Header: React.FC<HeaderProps> = ({ currentPage, onPageChange, onOpenSearch }) => {
  const navItems: { id: PageId; label: string }[] = [
    { id: 'home', label: 'হোম' },
    { id: 'book', label: 'বই' },
    { id: 'magic', label: 'ম্যাজিক' },
    { id: 'cube', label: 'রুবিক্স কিউব' },
    { id: 'chess', label: 'দাবা' },
    { id: 'excel', label: 'এমএস এক্সেল' },
    { id: 'study', label: 'স্টাডি' },
    { id: 'sub-certificate', label: 'সার্টিফিকেট' },
    { id: 'sub-award', label: 'অ্যাওয়ার্ড' },
    { id: 'sub-career', label: 'ক্যারিয়ার' },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#161626]/95 backdrop-blur-md border-b border-amber-500/20 px-3 py-2.5 shadow-xl transition-all">
      <div className="max-w-4xl mx-auto flex justify-between items-center gap-3">
        {/* Brand Logo & Name */}
        <div
          onClick={() => onPageChange('home')}
          className="flex items-center gap-2.5 cursor-pointer group select-none"
        >
          <div className="w-10 h-10 rounded-xl overflow-hidden bg-transparent border border-amber-500/30 flex items-center justify-center p-0.5 group-hover:scale-105 transition-transform duration-300">
            <img
              src={APP_INFO.logoUrl}
              alt="Shahani Rajib Logo"
              className="w-full h-full object-contain"
              loading="eager"
            />
          </div>
          <div>
            <h1 className="text-base font-bold text-white tracking-wide uppercase leading-tight font-['Poppins',sans-serif]">
              {APP_INFO.name}
            </h1>
            <p className="text-[11px] text-amber-400 font-medium tracking-tight">
              {APP_INFO.subtitle}
            </p>
          </div>
        </div>

        {/* Right side Actions */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={onOpenSearch}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-500/40 text-xs text-amber-400 transition-all cursor-pointer"
            title="কবিতা বা বিষয় খুঁজুন"
          >
            <i className="fa-solid fa-magnifying-glass text-xs"></i>
            <span className="hidden sm:inline">খুঁজুন</span>
          </button>

          <a
            href={APP_INFO.mainSiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 transition-colors bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 px-2.5 py-1.5 rounded-lg"
          >
            <span>মূল সাইট</span>
            <i className="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
          </a>
        </div>
      </div>

      {/* Top Scrollable Navigation */}
      <nav className="max-w-4xl mx-auto flex gap-2 overflow-x-auto pt-2 pb-0.5 scrollbar-none no-scrollbar">
        {navItems.map((item) => {
          const isActive =
            currentPage === item.id ||
            (item.id === 'book' && currentPage === 'book-detail');

          return (
            <button
              key={item.id}
              onClick={() => onPageChange(item.id)}
              className={`text-xs whitespace-nowrap px-3 py-1 rounded-lg border transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'text-amber-400 bg-amber-500/20 border-amber-500/40 font-semibold shadow-sm'
                  : 'text-zinc-300 bg-white/5 border-white/10 hover:text-amber-400 hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Search Bar / Marquee Banner */}
      <div
        onClick={onOpenSearch}
        className="max-w-4xl mx-auto mt-2 relative bg-[#1c1c2e] border border-amber-500/20 hover:border-amber-500/40 rounded-xl overflow-hidden py-1.5 px-3 pl-8 flex items-center cursor-pointer transition-colors group shadow-inner"
        title="ক্লিক করে কবিতা ও পৃষ্ঠা সার্চ করুন"
      >
        <i className="fa-solid fa-magnifying-glass absolute left-3 text-amber-400 text-xs group-hover:scale-110 transition-transform"></i>
        <div className="text-xs text-zinc-300 overflow-hidden w-full select-none">
          <div className="animate-marquee inline-block font-medium">
            <span>...শাহানী রাজীব... কবি • পলিম্যাথ • রুবিক্স কিউব বিশেষজ্ঞ • ম্যাজিশিয়ান • দাবাড়ু • সংগ্রাহক • কবিতা, ভিডিও ও সৃজনশীল আর্ট প্ল্যাটফর্ম...</span>
          </div>
        </div>
      </div>
    </header>
  );
};
