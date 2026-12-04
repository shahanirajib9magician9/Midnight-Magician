import React from 'react';
import { STUDY_PAGE_CONFIG, STUDY_ITEMS } from '../data/appData';
import { PageImageManager } from '../components/PageImageManager';
import { PageId } from '../types';

interface StudyPageProps {
  onNavigate: (page: PageId) => void;
}

export const StudyPage: React.FC<StudyPageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-6">
      {/* Top right-to-left slider & bottom image gallery */}
      <PageImageManager
        pageKey="study"
        pageTitle="স্টাডি ও সাহিত্য গবেষণা"
        categoryTitle="গবেষণা ও পাণ্ডুলিপি"
        defaultSliderImages={STUDY_PAGE_CONFIG.sliderImages}
        defaultGridImages={STUDY_PAGE_CONFIG.gridImages}
        onNavigateHome={() => onNavigate('home')}
        aspectRatioClass="aspect-[16/10]"
      />

      {/* Research Papers & Articles */}
      <div className="space-y-4 pt-4 border-t border-white/10">
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-book-bookmark text-amber-400 text-sm"></i>
          <h3 className="text-sm font-bold text-amber-400">
            গবেষণামূলক প্রবন্ধ ও নোটস
          </h3>
        </div>
        <div className="space-y-3">
          {STUDY_ITEMS.map((item, idx) => (
            <div
              key={idx}
              className="bg-[#18182b] border border-amber-500/20 hover:border-amber-500/40 rounded-2xl p-5 shadow-lg space-y-2 transition-all"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-white">{item.title}</h4>
                <span className="text-[10px] bg-amber-500/15 text-amber-400 px-2.5 py-0.5 rounded-full border border-amber-500/30 font-medium">
                  {item.tag}
                </span>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {item.summary}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
