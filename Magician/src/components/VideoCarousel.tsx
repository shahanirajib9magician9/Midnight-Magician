import React, { useRef, useState } from 'react';
import { CAROUSEL_VIDEOS } from '../data/appData';

export const VideoCarousel: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);

  const scroll = (direction: 'left' | 'right') => {
    if (containerRef.current) {
      const scrollAmount = 300;
      containerRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth',
      });
    }
  };

  return (
    <div className="mt-6">
      <div className="flex items-center justify-end mb-2 px-1">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => scroll('left')}
            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-400 border border-white/10 flex items-center justify-center transition-all cursor-pointer"
            aria-label="Scroll left"
          >
            <i className="fa-solid fa-chevron-left text-xs"></i>
          </button>
          <button
            onClick={() => scroll('right')}
            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-400 border border-white/10 flex items-center justify-center transition-all cursor-pointer"
            aria-label="Scroll right"
          >
            <i className="fa-solid fa-chevron-right text-xs"></i>
          </button>
        </div>
      </div>

      {/* Carousel Container */}
      <div
        ref={containerRef}
        className="flex gap-4 overflow-x-auto py-2 scroll-smooth scrollbar-none no-scrollbar snap-x snap-mandatory"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {CAROUSEL_VIDEOS.map((item, idx) => (
          <div
            key={`${item.id}-${idx}`}
            className="flex-shrink-0 w-72 sm:w-80 snap-center rounded-2xl bg-[#18182b] border border-amber-500/20 hover:border-amber-500/60 overflow-hidden shadow-lg transition-all duration-300 hover:-translate-y-1 group"
          >
            <div className="relative aspect-video w-full bg-black">
              {activeVideoId === `${item.id}-${idx}` ? (
                <iframe
                  src={`https://www.youtube.com/embed/${item.id}?autoplay=1&rel=0`}
                  title={item.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div
                  onClick={() => setActiveVideoId(`${item.id}-${idx}`)}
                  className="w-full h-full relative cursor-pointer group"
                >
                  <img
                    src={`https://img.youtube.com/vi/${item.id}/hqdefault.jpg`}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-amber-500/90 text-black flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-amber-400 transition-transform">
                      <i className="fa-solid fa-play ml-0.5 text-base"></i>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
