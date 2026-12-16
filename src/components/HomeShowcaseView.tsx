import React, { useState } from 'react';
import { toAppAssetUrl } from '../utils/moneyReceiptUtils';

export type ShowcaseTargetTab =
  | 'videos'
  | 'books'
  | 'gimmick'
  | 'portfolio'
  | 'budget'
  | 'bill'
  | 'receipt'
  | 'business';

interface HomeShowcaseViewProps {
  onSelectTab: (tab: ShowcaseTargetTab) => void;
  counts?: {
    videos: number;
    books: number;
    gimmicks?: number;
  };
}

interface TabGuideItem {
  id: ShowcaseTargetTab;
  title: string;
  subtitle: string;
  icon: string;
  accentHex: string;
  description: string;
  highlights: string[];
}

const TAB_GUIDE_ITEMS: TabGuideItem[] = [
  {
    id: 'videos',
    title: 'ভিডিও (টিউটোরিয়াল ও শো)',
    subtitle: 'মাল্টি-প্ল্যাটফর্ম প্লেয়ার ও ফোল্ডার লাইব্রেরি',
    icon: '/assets/aistudio/veeeeeeeeeeeee_67242494.png',
    accentHex: '#00d2ff',
    description:
      'এই ট্যাবে ইউটিউব, ফেসবুক ও গুগল ড্রাইভের সমস্ত ম্যাজিক টিউটোরিয়াল এবং স্টেজ শো ভিডিও এক জায়গায় দেখা যায়। ফোল্ডার অনুযায়ী ক্যাটাগরি ফিল্টার ও দ্রুত সার্চের মতো আধুনিক প্লেয়ার সুবিধা রয়েছে। এডমিন লগইন থাকলে নতুন সিঙ্গেল বা বাল্ক ভিডিও ও ফোল্ডার সরাসরি যোগ, এডিট এবং ব্যবস্থাপনা করা যায়। প্রতিটি ভিডিওর সাথে বিস্তারিত নোট ও সরাসরি সোর্স লিংকে দেখার অপশন যুক্ত আছে।',
    highlights: [
      'YouTube, Facebook ও Google Drive ভিডিও সরাসরি প্লেব্যাক',
      'ফোল্ডার ক্যাটাগরি ফিল্টার ও তাৎক্ষণিক সার্চ বক্স',
      'রেসপন্সিভ ও বড় ভিডিও স্ক্রিন ভিউ',
      'এডমিন প্যানেল থেকে ভিডিও ও ফোল্ডার যুক্ত/সম্পাদনা',
    ],
  },
  {
    id: 'books',
    title: 'বই সমগ্র (PDF লাইব্রেরি)',
    subtitle: 'ই-বুক রিডার, কভার গ্যালারি ও ডাউনলোড',
    icon: '/assets/aistudio/Booooooooooooo_cd018c22.png',
    accentHex: '#34d399',
    description:
      'ম্যাজিক, সাইকোলজি, মেন্টালিজম এবং সাহিত্য বিষয়ক সকল পিডিএফ বই কভারসহ এই সেকশনে সাজানো রয়েছে। যেকোনো বইয়ের উপর ক্লিক করলেই বিল্ট-ইন প্রিভিউ ভিউয়ারে পুরো বই পড়া যায় এবং এক ক্লিকে ডাউনলোড করা সম্ভব। ফোল্ডার ও নাম ধরে বই খোঁজার পাশাপাশি এডমিনরা গুগল ড্রাইভ বা সরাসরি PDF লিংক থেকে নতুন বই, কভার ছবি ও বিবরণ আপলোড করতে পারবেন।',
    highlights: [
      'অ্যাপের ভেতরেই স্মুথ PDF ভিউয়ার ও ডাউনলোড বাটন',
      'বইয়ের ফোল্ডার, লেখক ও বিবরণভিত্তিক ফিল্টারিং',
      'নতুন বই ও কভার ইমেজ আপলোডের সহজ ফর্ম',
      'মোবাইল ও ডেস্কটপের জন্য রেসপন্সিভ গ্রিড প্রিভিউ',
    ],
  },
  {
    id: 'gimmick',
    title: 'ম্যাজিক গিমিক (স্টোর ও অর্ডার)',
    subtitle: 'প্রপস ক্যাটালগ, ছবি/ভিডিও ও হোয়াটসঅ্যাপ অর্ডার',
    icon: '/assets/aistudio/000000000000000000_85074fd3.png',
    accentHex: '#f472b6',
    description:
      'পেশাদার ও শৌখিন ম্যাজিশিয়ানদের ব্যবহৃত ম্যাজিক প্রপস ও গিমিক পণ্যের ডিজিটাল শোকেস। প্রতিটি পণ্যের দাম, বিস্তারিত বর্ণনা, ডেমো ছবি ও ভিডিও প্রিভিউ দেখা যায় এবং সরাসরি হোয়াটসঅ্যাপের মাধ্যমে বিক্রেতার সাথে যোগাযোগ করে অর্ডার করা যায়। ব্যবহারকারী ও এডমিন উভয়েই নতুন গিমিক পণ্য ছবি/ভিডিও লিংকসহ তালিকাভুক্ত করতে পারেন এবং গুগল ড্রাইভে সরাসরি ছবি আপলোড সাপোর্টও চালু রয়েছে।',
    highlights: [
      'পণ্যের ছবি, ডেমো ভিডিও ও মূল্য তালিকা প্রিভিউ',
      'এক ক্লিকে হোয়াটসঅ্যাপ অর্ডার ও বিস্তারিত ভিউ',
      'ডিভাইস বা গুগল ড্রাইভ থেকে পণ্যের মিডিয়া যোগ',
      'সার্চ ও ক্যাটাগরি অনুযায়ী দ্রুত পণ্য বাছাই',
    ],
  },
  {
    id: 'portfolio',
    title: 'পোর্টফোলিও (Portfolio)',
    subtitle: 'শিল্পী পরিচিতি, স্টেজ শো গ্যালারি ও প্রোফাইল PDF',
    icon: './assets/aistudio/Portf_c24ea21d.png',
    accentHex: '#38bdf8',
    description:
      'শাহানী রাজীব (Midnight Magician)-এর অফিসিয়াল শিল্পী পোর্টফোলিও, অভিজ্ঞতা, অর্জন এবং উল্লেখযোগ্য স্টেজ ও কর্পোরেট শোয়ের সংগ্রহশালা। ক্লায়েন্ট বা ইভেন্ট অর্গানাইজারদের পাঠানোর জন্য এখানে প্রোফাইল তথ্য, পারফরম্যান্স ক্যাটাগরি এবং নতুন প্রজেক্ট কার্ড যোগ বা সম্পাদনা করা যায়। এক ক্লিকে পুরো পোর্টফোলিওটি হাই-রেজোলিউশন PNG বা প্রিন্ট-রেডি PDF আকারে ডাউনলোড করে শেয়ার করা যাবে।',
    highlights: [
      'শিল্পীর বায়ো, অর্জন ও পারফরম্যান্স পরিসংখ্যান',
      'ছবি, ভেন্যু ও বিবরণসহ শো-গ্যালারি যোগ/এডিট',
      'ক্যাটাগরি ফিল্টার (স্টেজ, কর্পোরেট, মেন্টালিজম)',
      'ক্লায়েন্টকে পাঠানোর জন্য তাৎক্ষণিক PNG ও A4 PDF',
    ],
  },
  {
    id: 'budget',
    title: 'বাজেট প্রোপোজাল (Budget Proposal)',
    subtitle: 'খাতওয়ারি খরচের হিসাব, ডিসকাউন্ট ও প্রাক্কলন শিট',
    icon: './assets/aistudio/Budget_Proposal_81e62bc8.png',
    accentHex: '#a78bfa',
    description:
      'ইভেন্ট বা ম্যাজিক শো আয়োজনের সম্পূর্ণ আর্থিক বাজেট ও কোটেশন শিট তৈরির ডেডিকেটেড মডিউল। পারফরম্যান্স ফি, সাউন্ড ও লাইটিং, স্টেজ প্রপস, যাতায়াত ও টেকনিক্যাল টিম—প্রতিটি খাতের পরিমাণ ও দর বসালেই সাব-টোটাল, ছাড়/ডিসকাউন্ট এবং সর্বমোট বাজেট বাংলা সংখ্যা ও কথায় স্বয়ংক্রিয়ভাবে হিসাব হয়ে যায়। অগ্রিম ও বকেয়া পরিশোধের ধাপ উল্লেখ করে সহজেই ক্লায়েন্ট-রেডি PDF ডাউনলোড করতে পারবেন।',
    highlights: [
      'খাতওয়ারি পরিমাণ, একক দর ও অটো-টোটাল ক্যালকুলেশন',
      'ডিসকাউন্ট, অতিরিক্ত চার্জ ও কথায় মোট বাজেট',
      'অগ্রিম ও পরিশোধের সময়সূচী নোট',
      'সর্বশেষ ৫টি বাজেট সংরক্ষণ ও A4 PDF/PNG এক্সপোর্ট',
    ],
  },
  {
    id: 'bill',
    title: 'বিল (Invoice Builder)',
    subtitle: 'ম্যাজিক শো ও ইভেন্টের প্রফেশনাল বিল জেনারেটর',
    icon: './assets/aistudio/Bill_Logo_831f8727.png',
    accentHex: '#F3D574',
    description:
      'ম্যাজিক শো, কর্পোরেট ইভেন্ট বা ব্যক্তিগত অনুষ্ঠানের জন্য পূর্ণাঙ্গ A4 বাংলা বিল বা ইনভয়েস তৈরি করার স্বয়ংসম্পূর্ণ টুল। এখানে ৪টি আলাদা এডিটর ট্যাব রয়েছে—তথ্য ও অনুষ্ঠানের ধরন চেকবক্স, অটো-যোগফল ও বাংলা কথায় টাকার হিসাবসহ ২০ সারি পর্যন্ত আইটেম টেবিল, লোগো-স্বাক্ষর-ওয়াটারমার্ক কন্ট্রোল (X/Y ও জুম), এবং কাস্টম কালার থিম। সাথে রিয়েল QR কোড, 3x PNG ডাউনলোড, A4 ১-আপ ও ২-আপ PDF এবং Firebase ক্লাউড সিঙ্ক/ব্যাকআপ সুবিধা রয়েছে।',
    highlights: [
      'অটোমেটিক বাংলা সংখ্যা (০-৯) ও কথায় টাকার রূপান্তর',
      'QR কোড ও স্বাক্ষর-ওয়াটারমার্ক পজিশন স্লাইডার',
      'PNG এবং A4 লম্বালম্বি/ল্যান্ডস্কেপ PDF ডাউনলোড',
      'সর্বশেষ ৫টি বিল সংরক্ষণ, ক্লাউড সিঙ্ক ও JSON/CSV ব্যাকআপ',
    ],
  },
  {
    id: 'receipt',
    title: 'মানি রিসিট (Money Receipt)',
    subtitle: 'চেক সাইজ রসিদ এডিটর ও লাইভ প্রিভিউ',
    icon: './assets/aistudio/Money_Logo_2ba717ea.png',
    accentHex: '#fb7185',
    description:
      'অগ্রিম বা পূর্ণ টাকা গ্রহণের সাথে সাথে প্রিন্ট-রেডি বাংলা মানি রিসিট তৈরি ও ডাউনলোড করার মডিউল। গৃহীত টাকা লিখলেই স্বয়ংক্রিয়ভাবে বাংলা কথায় রূপান্তর হয় এবং বকেয়া ০ দিলে স্ট্যাটাস "সম্পূর্ণ পরিশোধিত" হয়ে যায়। পূর্বের বিল থেকে ডেটা ইমপোর্ট, ক্যাশ/চেক/বিকাশ সিলেকশন, ট্রান্সপারেন্ট PNG লোগো-স্বাক্ষর-ওয়াটারমার্ক পজিশনিং, শেষ ৫টি রিসিট কুইক-লোড এবং A4 টপ-১/৩ অংশে প্রিন্টযোগ্য PDF এক্সপোর্ট সুবিধা পাবেন।',
    highlights: [
      'সর্বশেষ ৫টি রিসিট চিপ আকারে সংরক্ষণ ও লোড',
      'পূর্বের বিলের তথ্য ১ ক্লিকে রিসিটে ইমপোর্ট',
      'রসিদের লোগো, স্বাক্ষর ও ওয়াটারমার্ক অ্যাডজাস্টমেন্ট',
      'উচ্চমানের PNG ও কাটিং-লাইনসহ A4 PDF ডাউনলোড',
    ],
  },
  {
    id: 'business',
    title: 'বিজনেস প্রোপোজাল (Business Proposal)',
    subtitle: 'কর্পোরেট ও ইভেন্ট প্রস্তাবনা পত্র তৈরি',
    icon: './assets/aistudio/Business_Proposal_dcf72ec7.png',
    accentHex: '#fb923c',
    description:
      'যেকোনো কর্পোরেট ইভেন্ট, ব্র্যান্ড অ্যাক্টিভেশন, বিশ্ববিদ্যালয় ফেস্ট বা বিশেষ অনুষ্ঠানের জন্য পেশাদার বিজনেস প্রোপোজাল ডকুমেন্ট তৈরি করুন। ক্লায়েন্টের নাম ও ঠিকানা, অনুষ্ঠানের মূল ধারণা ও উদ্দেশ্য, শোয়ের ধাপসমূহ, মঞ্চ ও সাউন্ডের প্রয়োজনীয়তা, শর্তাবলী এবং ব্র্যান্ড লোগো-স্বাক্ষর সবই লাইভ এডিট করা যায়। তৈরি করা প্রস্তাবনাটি অটো-সেভ হয়ে থাকে এবং যেকোনো সময় A4 PDF হিসেবে এক্সপোর্ট করা যায়।',
    highlights: [
      'প্রোপোজাল নং, তারিখ ও ক্লায়েন্ট পরিচিতি এডিটর',
      'অনুষ্ঠানের ধাপ, টেকনিক্যাল চাহিদা ও শর্তাবলী তালিকা',
      'লোগো, স্বাক্ষর ও ওয়াটারমার্কসহ A4 লাইভ প্রিভিউ',
      'সর্বশেষ ৫টি প্রস্তাবনা সেভ ও PNG/PDF ডাউনলোড',
    ],
  },
];

export const HomeShowcaseView: React.FC<HomeShowcaseViewProps> = ({ onSelectTab, counts }) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div
      className="space-y-4 text-zinc-100"
      style={{ fontFamily: "'Aikya', 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif" }}
    >
      {/* Compact Intro Strip */}
      <div className="bg-[#121222] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
            হোম পেজ — সব ফিচার ও ট্যাব পরিচিতি
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
            প্রতিটি ট্যাবের কোন অপশন কীভাবে কাজ করে নিচে দেখে নিন; পুরো বিবরণ পড়তে লেখার উপর ক্লিক করুন অথবা সরাসরি ট্যাবে প্রবেশ করুন।
          </p>
        </div>
        {counts && (
          <div className="flex items-center gap-3 text-xs text-zinc-300 shrink-0 tabular-nums">
            <span>ভিডিও: {counts.videos}</span>
            <span className="text-zinc-600" aria-hidden="true">·</span>
            <span>বই: {counts.books}</span>
            {typeof counts.gimmicks === 'number' && (
              <>
                <span className="text-zinc-600" aria-hidden="true">·</span>
                <span>গিমিক: {counts.gimmicks}</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Tab Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {TAB_GUIDE_ITEMS.map((item) => {
          const isExpanded = Boolean(expandedIds[item.id]);
          return (
            <article
              key={item.id}
              className="bg-[#121222] border border-white/10 hover:border-white/20 rounded-2xl p-4 flex flex-col gap-3 transition-colors"
            >
              {/* Top Row: Tab Icon + Tab Name beside it + Open button */}
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
                >
                  <img
                    src={toAppAssetUrl(item.icon)}
                    alt={item.title}
                    className="w-12 h-12 sm:w-14 sm:h-14 object-contain shrink-0 transition-transform duration-200 group-hover:scale-105"
                  />
                  <div className="min-w-0">
                    <h3
                      className="text-sm sm:text-base font-extrabold leading-snug group-hover:underline"
                      style={{ color: item.accentHex }}
                    >
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-zinc-400 truncate mt-0.5">{item.subtitle}</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-bold text-zinc-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  খুলুন <i className="fa-solid fa-arrow-right text-[10px] ml-1"></i>
                </button>
              </div>

              {/* Divider */}
              <div className="border-t border-white/10" />

              {/* Description below icon & title: initially 4 lines, click anywhere on text or toggle to expand */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => toggleExpand(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleExpand(item.id);
                  }
                }}
                aria-expanded={isExpanded}
                className="text-left cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 rounded-lg"
              >
                <p
                  className={`text-xs sm:text-[13px] text-zinc-300 leading-relaxed ${
                    isExpanded ? '' : 'line-clamp-4'
                  }`}
                >
                  {item.description}
                </p>

                {isExpanded && (
                  <ul className="mt-2.5 pt-2.5 border-t border-white/10 space-y-1.5 text-xs text-zinc-300">
                    {item.highlights.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span
                          className="font-bold mt-0.5 shrink-0"
                          style={{ color: item.accentHex }}
                        >
                          •
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-2 flex items-center justify-between text-[11px] font-bold">
                  <span style={{ color: item.accentHex }}>
                    {isExpanded ? 'সংক্ষিপ্ত করুন' : 'পুরো বিবরণ পড়তে ক্লিক করুন...'}
                  </span>
                  <i
                    className={`fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'} text-[10px]`}
                    style={{ color: item.accentHex }}
                  ></i>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
