import React from 'react';
import { CUBE_ITEMS } from '../data/appData';
import { PageId } from '../types';

interface CubePageProps {
  onNavigate: (page: PageId) => void;
}

export const CubePage: React.FC<CubePageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
            মেকানিকাল পাজল ও মস্তিষ্ক চর্চা
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-wide">
            রুবিক্স কিউব মেগা কালেকশন ও আর্ট
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            ১,৫০০+ কিউব সংগ্রহ এবং স্পিডকিউবিং ও মোজাইক আর্টের বিশাল জগত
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

      {/* Hero Stats Card */}
      <div className="bg-[#18182b] border border-amber-500/30 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <div className="bg-[#1e1e33] p-3.5 rounded-2xl border border-white/5 text-center">
            <span className="text-xl sm:text-2xl font-bold text-amber-400 font-['Poppins']">১,৫০০+</span>
            <p className="text-xs text-zinc-300 mt-1">মোট সংগৃহীত কিউব</p>
          </div>
          <div className="bg-[#1e1e33] p-3.5 rounded-2xl border border-white/5 text-center">
            <span className="text-xl sm:text-2xl font-bold text-amber-400 font-['Poppins']">১৩x১৩</span>
            <p className="text-xs text-zinc-300 mt-1">সর্বোচ্চ ডাইমেনশন</p>
          </div>
          <div className="bg-[#1e1e33] p-3.5 rounded-2xl border border-white/5 text-center">
            <span className="text-xl sm:text-2xl font-bold text-amber-400 font-['Poppins']">ব্লাইন্ডফোল্ড</span>
            <p className="text-xs text-zinc-300 mt-1">চোখ বেঁধে সমাধান</p>
          </div>
          <div className="bg-[#1e1e33] p-3.5 rounded-2xl border border-white/5 text-center">
            <span className="text-xl sm:text-2xl font-bold text-amber-400 font-['Poppins']">মোজাইক</span>
            <p className="text-xs text-zinc-300 mt-1">কিউব পোর্ট্রেট আর্ট</p>
          </div>
        </div>

        <p className="text-xs text-zinc-300 leading-relaxed max-w-2xl">
          রুবিক্স কিউব শুধুমাত্র একটি খেলনা নয়, এটি একটি অনন্য এলগোরিদমিক শিল্পকলা। শাহানী রাজীব দেশের অন্যতম শীর্ষ কিউব সংগ্রাহক ও স্পিডকিউবার, যার সংগ্রহশালায় রয়েছে বিশ্বের বহু দুর্লভ ও কাস্টম মেকানিকাল পাজল।
        </p>
      </div>

      {/* Grid of Cube Dimensions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {CUBE_ITEMS.map((item, idx) => (
          <div
            key={idx}
            className="bg-[#18182b] border border-amber-500/20 hover:border-amber-500/50 rounded-2xl p-5 shadow-lg transition-all"
          >
            <div className="flex items-center gap-2.5 mb-2">
              <i className="fa-solid fa-cube text-amber-400 text-lg"></i>
              <h4 className="text-base font-bold text-white">{item.title}</h4>
            </div>
            <span className="text-xs text-amber-400/90 font-medium block mb-2">
              {item.subtitle}
            </span>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {item.description}
            </p>
          </div>
        ))}
      </div>

      {/* Cube Video Embed */}
      <div className="bg-[#18182b] border border-amber-500/25 rounded-2xl p-4 sm:p-5 shadow-xl space-y-3">
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-film text-amber-400"></i>
          <h3 className="text-sm font-semibold text-amber-400">
            রুবিক্স কিউব পারফরম্যান্স ও প্রদর্শনী
          </h3>
        </div>
        <div className="w-full aspect-video rounded-xl overflow-hidden bg-black shadow-inner">
          <iframe
            src="https://www.youtube.com/embed/SrwHi8G0C2s"
            title="Rubik's Cube Video"
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    </div>
  );
};
