import React from 'react';
import { MAGIC_ITEMS } from '../data/appData';
import { PageId } from '../types';

interface MagicPageProps {
  onNavigate: (page: PageId) => void;
}

export const MagicPage: React.FC<MagicPageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
            ইলিউশন ও শিল্পকলা
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-wide">
            ম্যাজিক ও হাতসাফাই জগত
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            ম্যাজিশিয়ান শাহানী রাজীবের জাদুকরী পারফরম্যান্স ও দৃষ্টিভঙ্গি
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

      {/* Hero Highlight */}
      <div className="bg-gradient-to-r from-amber-500/15 via-[#18182b] to-[#131322] border border-amber-500/30 rounded-3xl p-6 shadow-xl relative overflow-hidden">
        <div className="max-w-xl space-y-3">
          <span className="bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-block">
            জল জাদুকর ও মনস্তাত্ত্বিক জাদু
          </span>
          <h3 className="text-lg sm:text-xl font-bold text-white">
            "ম্যাজিক হলো বিজ্ঞানের সেই সৌন্দর্য, যা চোখের সামনে কল্পনার দ্বার উন্মোচন করে।"
          </h3>
          <p className="text-xs text-zinc-300 leading-relaxed">
            শাহানী রাজীব কেবল কবিতা নন, জাদুর জগতে তৈরি করেছেন নিজস্ব শৈলী। ক্লোজ-আপ ম্যাজিক, মনস্তাত্ত্বিক মেন্টালিজম থেকে শুরু করে জলের জাদুময় প্রদর্শনীতে তিনি মুগ্ধ করেছেন অগণিত দর্শককে।
          </p>
        </div>
      </div>

      {/* Magic Specialties Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {MAGIC_ITEMS.map((item, idx) => (
          <div
            key={idx}
            className="bg-[#18182b] border border-amber-500/20 hover:border-amber-500/50 rounded-2xl p-5 shadow-lg transition-all duration-300 hover:-translate-y-1"
          >
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center text-xl mb-3">
              <i className={`fa-solid ${item.icon}`}></i>
            </div>
            <h4 className="text-base font-bold text-white">{item.title}</h4>
            <span className="text-[11px] text-amber-400/90 font-medium block mb-2">
              {item.subtitle}
            </span>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {item.description}
            </p>
          </div>
        ))}
      </div>

      {/* Featured Magic Video Embed */}
      <div className="bg-[#18182b] border border-amber-500/25 rounded-2xl p-4 sm:p-5 shadow-xl space-y-3">
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-film text-amber-400"></i>
          <h3 className="text-sm font-semibold text-amber-400">
            ম্যাজিক পারফরম্যান্স ভিডিও
          </h3>
        </div>
        <div className="w-full aspect-video rounded-xl overflow-hidden bg-black shadow-inner">
          <iframe
            src="https://www.youtube.com/embed/JpqcwyOKcfo"
            title="Magic Performance"
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    </div>
  );
};
