import React, { useState, useEffect } from 'react';
import { HeroSlider } from './HeroSlider';
import { SafeImage } from './SafeImage';
import { formatImageUrl } from '../utils/urlHelper';

interface PageImageManagerProps {
  pageKey: 'study' | 'career' | 'award' | 'certificate';
  pageTitle: string;
  categoryTitle?: string;
  defaultSliderImages: string[];
  defaultGridImages: string[];
  onNavigateHome: () => void;
  aspectRatioClass?: string; // e.g. 'aspect-[1000/375]' or 'aspect-[4/3]'
}

export const PageImageManager: React.FC<PageImageManagerProps> = ({
  pageKey,
  pageTitle,
  categoryTitle,
  defaultSliderImages,
  defaultGridImages,
  onNavigateHome,
  aspectRatioClass = 'aspect-[16/10]',
}) => {
  const [sliderImages, setSliderImages] = useState<string[]>(
    defaultSliderImages.map(formatImageUrl)
  );
  const [gridImages, setGridImages] = useState<string[]>(
    defaultGridImages.map(formatImageUrl)
  );
  const [selectedImg, setSelectedImg] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sliderInput, setSliderInput] = useState('');
  const [gridInput, setGridInput] = useState('');

  const storageKey = `shahani_${pageKey}_links`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.slider) && parsed.slider.length > 0) {
          setSliderImages(parsed.slider.map(formatImageUrl));
        }
        if (Array.isArray(parsed.grid) && parsed.grid.length > 0) {
          setGridImages(parsed.grid.map(formatImageUrl));
        }
      }
    } catch {
      // ignore
    }
  }, [storageKey]);

  const handleOpenModal = () => {
    setSliderInput(sliderImages.join('\n'));
    setGridInput(gridImages.join('\n'));
    setIsModalOpen(true);
  };

  const handleSaveLinks = () => {
    const parseLines = (text: string) =>
      text
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
        .map(formatImageUrl);

    const newSlider = parseLines(sliderInput);
    const newGrid = parseLines(gridInput);

    const finalSlider = newSlider.length > 0 ? newSlider : sliderImages;
    const finalGrid = newGrid.length > 0 ? newGrid : gridImages;

    setSliderImages(finalSlider);
    setGridImages(finalGrid);

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          slider: finalSlider,
          grid: finalGrid,
        })
      );
    } catch {
      // ignore
    }
    setIsModalOpen(false);
  };

  const handleClearSavedLinks = () => {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    setSliderImages(defaultSliderImages.map(formatImageUrl));
    setGridImages(defaultGridImages.map(formatImageUrl));
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {categoryTitle && (
            <span className="text-xs text-amber-400 font-semibold uppercase tracking-wider block">
              {categoryTitle}
            </span>
          )}
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-wide">
            {pageTitle}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleOpenModal}
            className="flex items-center gap-1.5 bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black border border-amber-500/30 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow"
            title="উপরে ও নিচের ছবির লিংক যুক্ত বা পরিবর্তন করুন"
          >
            <i className="fa-solid fa-link text-xs"></i>
            <span>ছবির লিংক বসান</span>
          </button>

          <button
            onClick={onNavigateHome}
            className="flex items-center gap-1.5 bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer"
          >
            <i className="fa-solid fa-arrow-left"></i>
            <span>হোমে ফিরুন</span>
          </button>
        </div>
      </div>

      {/* 1. TOP SLIDER (ছবিগুলো ডান থেকে বামে যেতে থাকবে) */}
      {sliderImages.length > 0 && (
        <div className="space-y-2">
          <HeroSlider
            slides={sliderImages}
            heightClass="h-64 sm:h-80 md:h-96"
            autoSlideInterval={2800}
          />
        </div>
      )}

      {/* 2. BOTTOM IMAGES GRID (যেগুলো নিচে থাকবে সে ছবিগুলো - Zero captions, pure images) */}
      {gridImages.length > 0 && (
        <div className="pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {gridImages.map((url, idx) => (
              <div
                key={idx}
                onClick={() => setSelectedImg(url)}
                className={`w-full rounded-2xl overflow-hidden border border-white/10 hover:border-amber-500/50 shadow-xl bg-black cursor-pointer group transition-all duration-300 hover:scale-[1.01] relative ${aspectRatioClass}`}
              >
                <SafeImage
                  src={url}
                  alt={`Image ${idx + 1}`}
                  className="w-full h-full object-contain p-2 bg-[#141424] group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-black/30 group-hover:bg-transparent transition-colors flex items-end p-2.5 pointer-events-none">
                  <span className="text-[10px] bg-black/70 text-amber-400 px-2.5 py-0.5 rounded backdrop-blur-sm border border-amber-500/30 font-sans">
                    <i className="fa-solid fa-magnifying-glass-plus mr-1"></i>
                    বড় করে দেখতে ক্লিক করুন
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Link Editing Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="w-full max-w-xl bg-[#18182b] border border-amber-500/40 rounded-2xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-bold text-amber-400">
                {pageTitle} - ছবির লিংক বসান
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-zinc-400 hover:text-white"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">
                  ১. উপরে যে ছবিগুলো ডান থেকে বামে স্লাইড হবে (প্রতি লাইনে ১টি লিংক):
                </label>
                <textarea
                  rows={4}
                  value={sliderInput}
                  onChange={(e) => setSliderInput(e.target.value)}
                  placeholder="https://lh3.googleusercontent.com/d/...&#10;https://lh3.googleusercontent.com/d/..."
                  className="w-full bg-[#12121f] text-white p-3 rounded-xl border border-white/10 font-mono text-xs focus:outline-none focus:border-amber-500/50"
                />
              </div>

              <div>
                <label className="block text-zinc-300 font-semibold mb-1">
                  ২. নিচে যে ছবিগুলো থাকবে (প্রতি লাইনে ১টি লিংক):
                </label>
                <textarea
                  rows={4}
                  value={gridInput}
                  onChange={(e) => setGridInput(e.target.value)}
                  placeholder="https://lh3.googleusercontent.com/d/...&#10;https://lh3.googleusercontent.com/d/..."
                  className="w-full bg-[#12121f] text-white p-3 rounded-xl border border-white/10 font-mono text-xs focus:outline-none focus:border-amber-500/50"
                />
              </div>
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300">
                <i className="fa-solid fa-circle-info mr-1.5"></i>
                গুগল ড্রাইভ লিংক (যেমন: <code>drive.google.com/file/d/...</code>) অথবা যেকোনো ইমেজ লিংক সরাসরি পেস্ট করতে পারেন। অ্যাপটি স্বয়ংক্রিয়ভাবে সরাসরি লোডযোগ্য ছবিতে রূপান্তর করে নেবে।
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handleClearSavedLinks}
                className="px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs transition-colors"
                title="আগের ডিফল্ট লিংক ফিরিয়ে আনুন"
              >
                রিসেট (ডিফল্ট)
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 text-xs"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={handleSaveLinks}
                  className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs shadow-md shadow-amber-500/20"
                >
                  লিংক সংরক্ষণ করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {selectedImg && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setSelectedImg(null)}
        >
          <div className="relative max-w-4xl w-full max-h-[90vh]">
            <img
              src={selectedImg}
              alt="Enlarged View"
              className="w-full h-auto max-h-[85vh] object-contain rounded-2xl border border-amber-500/50 shadow-2xl mx-auto"
            />
            <button
              onClick={() => setSelectedImg(null)}
              className="absolute top-2 right-2 w-10 h-10 rounded-full bg-black/70 hover:bg-amber-500 hover:text-black text-white flex items-center justify-center transition-all cursor-pointer"
            >
              <i className="fa-solid fa-xmark text-lg"></i>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
