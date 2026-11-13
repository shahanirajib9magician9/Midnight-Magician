import React from 'react';
import { PageId } from '../types';

interface BottomNavProps {
  currentPage: PageId;
  onPageChange: (page: PageId) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentPage, onPageChange }) => {
  const bottomItems: { id: PageId; label: string; icon: string }[] = [
    { id: 'home', label: 'হোম', icon: 'fa-solid fa-house' },
    { id: 'book', label: 'বই', icon: 'fa-solid fa-book-open' },
    { id: 'magic', label: 'ম্যাজিক', icon: 'fa-solid fa-wand-magic-sparkles' },
    { id: 'cube', label: 'কিউব', icon: 'fa-solid fa-cube' },
    { id: 'chess', label: 'দাবা', icon: 'fa-solid fa-chess' },
    { id: 'study', label: 'স্টাডি', icon: 'fa-solid fa-graduation-cap' },
  ];

  return (
    <div className="md:hidden sticky bottom-0 z-50 bg-[#12121e]/95 backdrop-blur-md border-t border-white/10 flex justify-around items-center px-1 py-1.5 shadow-2xl">
      {bottomItems.map((item) => {
        const isActive =
          currentPage === item.id ||
          (item.id === 'book' && currentPage === 'book-detail');

        return (
          <button
            key={item.id}
            onClick={() => onPageChange(item.id)}
            className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[10px] transition-all cursor-pointer ${
              isActive
                ? 'text-amber-400 font-bold scale-105'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <i className={`${item.icon} text-base mb-0.5`}></i>
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
};
