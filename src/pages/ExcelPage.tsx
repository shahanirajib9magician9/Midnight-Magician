import React from 'react';
import { EXCEL_ITEMS } from '../data/appData';
import { PageId } from '../types';

interface ExcelPageProps {
  onNavigate: (page: PageId) => void;
}

export const ExcelPage: React.FC<ExcelPageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
            ডাটা অ্যানালিটিক্স ও প্রোডাক্টিভিটি
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-wide">
            এমএস এক্সেল (MS Excel) মাস্টারি
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            স্প্রেডশিট অ্যানালাইসিস, ড্যাশবোর্ড ও অটোমেশন কৌশল
          </p>
        </div>
        <button
          onClick={() => onNavigate('home')}
          className="flex items-center gap-1.5 bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black border border-amber-500/30 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer"
        >
          <i className="fa-solid fa-house"></i>
          <span>হোম</span>
        </button>
      </div>

      <div className="bg-[#18182b] border border-amber-500/30 rounded-3xl p-6 shadow-xl space-y-3">
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-file-excel text-green-400 text-xl"></i>
          <h3 className="text-lg font-bold text-white">এক্সেল অটোমেশন ও পেশাদার দক্ষতা</h3>
        </div>
        <p className="text-xs text-zinc-300 leading-relaxed max-w-xl">
          জটিল ব্যবসায়িক হিসাব, ডাইনামিক চার্ট এবং অটোমেটেড স্প্রেডশিট আর্কিটেকচার তৈরি করার মাধ্যমে কর্মক্ষেত্রে সর্বোচ্চ দক্ষতা অর্জন।
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {EXCEL_ITEMS.map((item, idx) => (
          <div
            key={idx}
            className="bg-[#18182b] border border-amber-500/20 hover:border-amber-500/50 rounded-2xl p-5 shadow-lg transition-all"
          >
            <div className="w-10 h-10 rounded-xl bg-green-500/15 text-green-400 flex items-center justify-center text-lg mb-3">
              <i className="fa-solid fa-table-cells"></i>
            </div>
            <h4 className="text-base font-bold text-white mb-2">{item.title}</h4>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {item.description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
