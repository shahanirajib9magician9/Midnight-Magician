export type PageId =
  | 'home'
  | 'book'
  | 'chess'
  | 'cube'
  | 'study'
  | 'rsplayer'
  | 'magic'
  | 'excel'
  | 'sub-certificate'
  | 'sub-award'
  | 'sub-career'
  | 'book-detail';

export interface Poem {
  id: string;
  title: string;
  body: string;
}

export interface Book {
  id: string;
  key?: string;
  title: string;
  englishTitle?: string;
  name?: string;
  url?: string;
  pdfUrl?: string;
  category?: string;
  coverImage?: string;
  folder?: string;
  description?: string;
  poems?: Poem[];
  flipbookUrl?: string;
  recitationVideos?: string[];
}

export interface VideoItem {
  id: string;
  name?: string;
  title?: string;
  youtubeId?: string;
  folder?: string;
  category?: string;
  description?: string;
  facebookUrl?: string;
}

export interface StatItem {
  label: string;
  value?: string | number;
  number?: number | string;
  icon?: string;
}

export interface HeroSliderProps {
  slides?: string[];
  images?: string[];
  heightClass?: string;
  autoSlideInterval?: number;
  title?: string;
  subtitle?: string;
}
