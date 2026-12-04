import React from 'react';
import { CHESS_ITEMS } from '../data/appData';
import { PageId } from '../types';

interface ChessPageProps {
  onNavigate: (page: PageId) => void;
}

export const ChessPage: React.FC<ChessPageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
            রণনীতি ও বুদ্ধিবৃত্তিক লড়াই
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-wide">
            দাবা (Chess) স্টাডি ও কৌশল
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            ৬৪ খোপের রাজকীয় বোর্ড ও মননশীল বিশ্লেষণের জগত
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

      <div className="bg-gradient-to-r from-[#1e1e33] to-[#141424] border border-amber-500/30 rounded-3xl p-6 shadow-xl space-y-3">
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-chess-knight text-amber-400 text-xl"></i>
          <h3 className="text-lg font-bold text-white">দাবা এবং পলিম্যাথ দর্শন</h3>
        </div>
        <p className="text-xs text-zinc-300 leading-relaxed max-w-xl">
          দাবা কেবল একটি খেলা নয়, এটি ধৈর্য, দূরদৃষ্টি ও স্নায়ুচাপ নিয়ন্ত্রণের একটি শিল্প। একজন কবির সূক্ষ্ম আবেগ আর একজন বিজ্ঞানীর যুক্তির মেলবন্ধন ঘটে দাবার বোর্ডে।
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {CHESS_ITEMS.map((item, idx) => (
          <div
            key={idx}
            className="bg-[#18182b] border border-amber-500/20 hover:border-amber-500/50 rounded-2xl p-5 shadow-lg transition-all"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center text-lg mb-3">
              <i className="fa-solid fa-chess-king"></i>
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
