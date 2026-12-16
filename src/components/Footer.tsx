import React from 'react';
import { SOCIAL_LINKS, APP_INFO } from '../data/appData';

export const Footer: React.FC = () => {
  return (
    <footer className="text-center py-6 px-4 text-xs text-zinc-400 border-t border-white/5 mt-8 bg-[#0a0a12]/80 backdrop-blur-sm">
      <div className="max-w-4xl mx-auto flex flex-col items-center gap-4">
        {/* Social Icons row */}
        <div className="flex flex-nowrap justify-center items-center gap-1.5 sm:gap-2.5 max-w-full">
          {SOCIAL_LINKS.map((link) => (
            <a
              key={link.name}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-[30px] h-[30px] sm:w-9 sm:h-9 shrink-0 rounded-full bg-[#1e1e33] text-amber-400 border border-amber-500/30 flex items-center justify-center text-xs sm:text-sm transition-all duration-300 hover:bg-amber-500 hover:text-[#0d0d17] hover:-translate-y-1 hover:shadow-lg hover:shadow-amber-500/30"
              title={link.name}
              aria-label={link.name}
            >
              <i className={link.icon}></i>
            </a>
          ))}
        </div>

        <div className="space-y-1">
          <p className="font-medium text-zinc-300">
            © {new Date().getFullYear()} {APP_INFO.bengaliName} ({APP_INFO.name}) • সর্বস্বত্ব সংরক্ষিত
          </p>
          <p className="text-[11px] text-zinc-400">
            অফিসিয়াল ওয়েবসাইট:{' '}
            <a
              href={APP_INFO.mainSiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-400 hover:underline inline-flex items-center gap-1 font-mono"
            >
              <span>shahani-rajib.vercel.app</span>
              <i className="fa-solid fa-arrow-up-right-from-square text-[9px]"></i>
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};
