import React from 'react';
import { HeroSlider } from '../components/HeroSlider';
import { VideoCarousel } from '../components/VideoCarousel';
import { APP_INFO, STATS, FEATURED_VIDEOS } from '../data/appData';
import { PageId } from '../types';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-6">
      {/* 1. Image Slider Banner */}
      <HeroSlider />

      {/* 2. Hero Profile Card */}
      <div className="bg-gradient-to-br from-[#18182b] to-[#131322] border border-amber-500/25 rounded-3xl p-5 sm:p-6 shadow-2xl relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <span className="inline-block bg-amber-500/15 text-amber-400 border border-amber-500/30 px-3 py-0.5 rounded-full text-xs font-semibold tracking-wide mb-2">
              {APP_INFO.badge}
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-wide">
              {APP_INFO.bengaliName} ({APP_INFO.name})
            </h2>
          </div>

          <button
            onClick={() => onNavigate('book')}
            className="self-start sm:self-auto flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-[#0d0d17] font-semibold text-xs px-4 py-2 rounded-xl transition-all shadow-md shadow-amber-500/20 cursor-pointer"
          >
            <i className="fa-solid fa-book-open"></i>
            <span>কবিতা সমগ্র পড়ুন</span>
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-4">
          {STATS.map((stat, i) => (
            <div
              key={i}
              className="bg-[#1e1e33] border border-white/5 hover:border-amber-500/30 rounded-2xl p-3 text-center transition-all duration-300 hover:-translate-y-0.5"
            >
              <div className="text-lg sm:text-xl font-bold text-amber-400 font-['Poppins',sans-serif]">
                {stat.number}
              </div>
              <div className="text-[11px] text-zinc-300 font-medium mt-1">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* Profile Quote Image Card */}
        <div className="mt-4 rounded-2xl overflow-hidden border border-amber-500/30 shadow-lg bg-[#0d0d17]/50">
          <img
            src={APP_INFO.profileImageUrl}
            alt="Shahani Rajib Profile Banner"
            className="w-full h-auto block object-cover"
            loading="eager"
          />
        </div>
      </div>

      {/* 3. Embedded Videos - Only videos without extra text */}
      <div className="flex flex-col gap-3.5">
        {FEATURED_VIDEOS.map((video) => (
          <div
            key={video.id}
            className="bg-[#18182b] border border-amber-500/20 rounded-2xl p-3 shadow-xl"
          >
            <div className="w-full aspect-video rounded-xl overflow-hidden bg-black shadow-inner">
              {video.youtubeId ? (
                <iframe
                  src={`https://www.youtube.com/embed/${video.youtubeId}`}
                  title={video.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              ) : video.facebookUrl ? (
                <iframe
                  src={video.facebookUrl}
                  title={video.title}
                  className="w-full h-full border-0"
                  scrolling="no"
                  allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : null}
            </div>
          </div>
        ))}
      </div>

      {/* 4. Circular Sub-pages Nav Icons (সার্টিফিকেট, অ্যাওয়ার্ড, ক্যারিয়ার) - Placed directly above Video Carousel */}
      <div className="py-3">
        <div className="flex gap-6 sm:gap-10 justify-center flex-wrap items-center">
          {/* Certificate Button */}
          <button
            onClick={() => onNavigate('sub-certificate')}
            className="flex flex-col items-center gap-2 group cursor-pointer"
            title="সার্টিফিকেট"
          >
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-4 border-amber-500/70 group-hover:border-amber-400 group-hover:scale-105 group-hover:shadow-[0_0_20px_rgba(245,158,11,0.5)] transition-all duration-300 bg-[#18182b] p-0.5 shadow-xl">
              <img
                src="https://lh3.googleusercontent.com/d/1IHuM5wx7iTQp-uEg9Jh1RzxbmgcQKbaW"
                alt="Certificate"
                className="w-full h-full object-cover rounded-full"
              />
            </div>
            <span className="text-xs font-semibold text-zinc-200 group-hover:text-amber-400 transition-colors">
              সার্টিফিকেট
            </span>
          </button>

          {/* Award Button */}
          <button
            onClick={() => onNavigate('sub-award')}
            className="flex flex-col items-center gap-2 group cursor-pointer"
            title="অ্যাওয়ার্ড"
          >
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-4 border-amber-500/70 group-hover:border-amber-400 group-hover:scale-105 group-hover:shadow-[0_0_20px_rgba(245,158,11,0.5)] transition-all duration-300 bg-[#18182b] p-0.5 shadow-xl">
              <img
                src="https://lh3.googleusercontent.com/d/1MEXqLORQMajrh5kzsAEtrJn1dKECWe69"
                alt="Award"
                className="w-full h-full object-cover rounded-full"
              />
            </div>
            <span className="text-xs font-semibold text-zinc-200 group-hover:text-amber-400 transition-colors">
              অ্যাওয়ার্ড
            </span>
          </button>

          {/* Career Button */}
          <button
            onClick={() => onNavigate('sub-career')}
            className="flex flex-col items-center gap-2 group cursor-pointer"
            title="ক্যারিয়ার"
          >
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-4 border-amber-500/70 group-hover:border-amber-400 group-hover:scale-105 group-hover:shadow-[0_0_20px_rgba(245,158,11,0.5)] transition-all duration-300 bg-[#18182b] p-0.5 shadow-xl">
              <img
                src="https://lh3.googleusercontent.com/d/1htJwQFv8FP6tIs3fgZEWOovAoL5l9qT7"
                alt="Career"
                className="w-full h-full object-cover rounded-full"
              />
            </div>
            <span className="text-xs font-semibold text-zinc-200 group-hover:text-amber-400 transition-colors">
              ক্যারিয়ার
            </span>
          </button>
        </div>
      </div>

      {/* 5. Video Carousel Section */}
      <VideoCarousel />
    </div>
  );
};
