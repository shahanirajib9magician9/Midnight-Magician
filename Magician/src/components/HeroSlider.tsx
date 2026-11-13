import React, { useState, useEffect } from 'react';
import { SafeImage } from './SafeImage';

interface HeroSliderProps {
  images?: string[];
  slides?: string[];
  heightClass?: string;
  autoSlideInterval?: number;
  title?: string;
  subtitle?: string;
}

export const HeroSlider: React.FC<HeroSliderProps> = ({
  images,
  slides,
  heightClass,
  autoSlideInterval = 4500,
  title = 'রাজ টিউটোরিয়াল ও বুকস',
  subtitle = 'শাহানী রাজীব রচিত ই-বুক, কবিতা সমগ্র ও ম্যাজিক টিউটোরিয়াল',
}) => {
  const effectiveImages = slides || images || [
    '/assets/aistudio/Front_Side_dccf32d6.png',
    '/assets/aistudio/Telepathic_Front_Cover_7f6d59ac.jpg',
  ];
  const [currentIdx, setCurrentIdx] = useState(0);

  useEffect(() => {
    if (!effectiveImages || effectiveImages.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIdx((prev) => (prev + 1) % effectiveImages.length);
    }, autoSlideInterval);
    return () => clearInterval(interval);
  }, [effectiveImages, autoSlideInterval]);

  if (!effectiveImages || effectiveImages.length === 0) return null;

  return (
    <div className="relative w-full h-48 sm:h-64 rounded-2xl overflow-hidden shadow-2xl bg-gradient-to-r from-[#18182b] to-[#12121e] border border-amber-500/30 flex items-center p-5 mb-6">
      <div className="absolute inset-0 opacity-20 bg-cover bg-center filter blur-sm" style={{ backgroundImage: `url(${images[currentIdx]})` }}></div>
      <div className="absolute inset-0 bg-black/60"></div>
      <div className="relative z-10 flex flex-col justify-center max-w-lg space-y-2">
        <span className="inline-block bg-amber-500/20 text-amber-300 border border-amber-500/40 px-3 py-1 rounded-full text-xs font-bold w-max">
          অফিসিয়াল সংগ্রহ
        </span>
        <h1 className="text-xl sm:text-3xl font-extrabold text-white tracking-wide">
          {title}
        </h1>
        <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
          {subtitle}
        </p>
      </div>
      <div className="absolute right-5 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-2">
        <div className="w-28 h-40 rounded-xl overflow-hidden shadow-2xl border border-amber-500/50 bg-[#141420]">
          <SafeImage src={images[currentIdx]} alt="Slide Cover" className="w-full h-full object-cover" />
        </div>
      </div>
    </div>
  );
};
