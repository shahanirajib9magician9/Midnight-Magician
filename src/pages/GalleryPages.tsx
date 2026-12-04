import React from 'react';
import {
  CERTIFICATE_PAGE_CONFIG,
  AWARD_PAGE_CONFIG,
  CAREER_PAGE_CONFIG,
} from '../data/appData';
import { PageImageManager } from '../components/PageImageManager';
import { CareerBanners } from '../components/CareerBanners';
import { PageId } from '../types';

interface GalleryPageProps {
  type: 'certificate' | 'award' | 'career';
  onNavigate: (page: PageId) => void;
}

export const GalleryPages: React.FC<GalleryPageProps> = ({ type, onNavigate }) => {
  // 1. CERTIFICATE PAGE
  if (type === 'certificate') {
    return (
      <PageImageManager
        pageKey="certificate"
        pageTitle="সার্টিফিকেট গ্যালারি"
        categoryTitle="স্বীকৃতি ও সনদপত্র"
        defaultSliderImages={CERTIFICATE_PAGE_CONFIG.sliderImages}
        defaultGridImages={CERTIFICATE_PAGE_CONFIG.gridImages}
        onNavigateHome={() => onNavigate('home')}
        aspectRatioClass="aspect-[4/3]"
      />
    );
  }

  // 2. AWARD PAGE
  if (type === 'award') {
    return (
      <div className="space-y-6">
        <PageImageManager
          pageKey="award"
          pageTitle="অ্যাওয়ার্ড গ্যালারি"
          categoryTitle="গৌরব ও অর্জন"
          defaultSliderImages={AWARD_PAGE_CONFIG.sliderImages}
          defaultGridImages={AWARD_PAGE_CONFIG.gridImages}
          onNavigateHome={() => onNavigate('home')}
          aspectRatioClass="aspect-[4/3]"
        />
      </div>
    );
  }

  // 3. CAREER PAGE
  return (
    <div className="space-y-6">
      <PageImageManager
        pageKey="career"
        pageTitle="ক্যারিয়ার গ্যালারি"
        categoryTitle="কর্মজীবন"
        defaultSliderImages={CAREER_PAGE_CONFIG.sliderImages}
        defaultGridImages={CAREER_PAGE_CONFIG.gridImages}
        onNavigateHome={() => onNavigate('home')}
        aspectRatioClass="aspect-[1000/375]"
      />

      {/* The 4 Career Banners (Akij, Matador, Shampan, GrameenPhone) */}
      <div className="pt-2">
        <CareerBanners />
      </div>
    </div>
  );
};
