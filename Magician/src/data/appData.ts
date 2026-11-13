import { Book, VideoItem, StatItem } from '../types';

export const APP_INFO = {
  name: 'shahani rajib',
  bengaliName: 'শাহানী রাজীব',
  subtitle: 'শাহানী রাজীব • Official App',
  badge: 'পলিম্যাথ •',
  logoUrl: 'https://lh3.googleusercontent.com/d/1jqU1ivOslQkqB2YZDhuxRkW8kQOyWPd5',
  profileImageUrl: 'https://lh3.googleusercontent.com/d/1irw9uvny7oC5LgZCCDxqMG9f5zB0e6d3',
  mainSiteUrl: 'https://sites.google.com/view/shahani9/home',
  marqueeText: '...শাহানী রাজীব... কবি • পলিম্যাথ • রুবিক্স কিউব বিশেষজ্ঞ • ম্যাজিশিয়ান • দাবাড়ু • সংগ্রাহক',
};

export const HERO_SLIDES = [
  'https://lh3.googleusercontent.com/d/1adnhLHTGMaWGQYjyX9EDZzYASqvAzvFN',
  'https://lh3.googleusercontent.com/d/1784LKDE8IHTm7Z96xlVuXwqx3jqIO3LB',
  'https://lh3.googleusercontent.com/d/1hGPUZZ-in0bhhIVljiU9nkuCwgTYfVhj',
  'https://lh3.googleusercontent.com/d/1bmmpWvMd0R0FjhrbPtJ_mADNtkAzd6ID',
];

export const STATS: StatItem[] = [
  { number: '১, ৫০০+', label: 'রুবিক্স কিউব' },
  { number: '৫০০+', label: 'ম্যাচবক্স সংগ্রহ' },
  { number: '৫০০+', label: 'পেপার কাপ আর্ট' },
  { number: '৩৯টি', label: 'কলা ও নৈপুণ্য' },
];

export const SOCIAL_LINKS = [
  { name: 'Facebook', icon: 'fa-brands fa-facebook-f', url: 'https://www.facebook.com/shahani.rajib/' },
  { name: 'LinkedIn', icon: 'fa-brands fa-linkedin-in', url: 'http://www.linkedin.com/in/rajib-shahani-131088' },
  { name: 'YouTube', icon: 'fa-brands fa-youtube', url: 'https://www.youtube.com/channel/UCgCBzrKC1BvLB5NxVSXw_kA' },
  { name: 'Twitter', icon: 'fa-brands fa-x-twitter', url: 'https://twitter.com/RajibShahani9' },
  { name: 'WhatsApp', icon: 'fa-brands fa-whatsapp', url: 'https://chatwith.io/s/raj-5' },
  { name: 'Instagram', icon: 'fa-brands fa-instagram', url: 'https://www.instagram.com/shahani_rajib/' },
  { name: 'Gmail', icon: 'fa-solid fa-envelope', url: 'mailto:rajibshahani9@gmail.com' },
  { name: 'Skype', icon: 'fa-brands fa-skype', url: 'https://join.skype.com/invite/vK4HlzVgw8yu' },
];

export const FEATURED_VIDEOS: VideoItem[] = [
  {
    id: 'v1',
    youtubeId: '73nTGSFFfTk',
    title: 'শাহানী রাজীব ফিচার সাক্ষাৎকার ও উপস্থাপনা',
    category: 'সাক্ষাৎকার'
  },
  {
    id: 'v2',
    youtubeId: 'ESSDsItrfRc',
    title: 'পলিম্যাথ প্রতিভা ও অনন্য নৈপুণ্য প্রদর্শনী',
    category: 'নৈপুণ্য'
  },
  {
    id: 'v3',
    youtubeId: 'SrwHi8G0C2s',
    title: 'রুবিক্স কিউব ও মাইন্ড ট্রিকস আর্ট',
    category: 'কিউব'
  },
  {
    id: 'v4',
    youtubeId: '20MfuTNrXLU',
    title: 'কবিতা আবৃত্তি ও সাহিত্য সম্ভার',
    category: 'কবিতা'
  },
  {
    id: 'v5',
    youtubeId: 'JpqcwyOKcfo',
    title: 'ম্যাজিক শো ও ইলিউশন পারফরম্যান্স',
    category: 'ম্যাজিক'
  },
  {
    id: 'v6',
    youtubeId: 'xpd8Udh0JBs',
    title: 'সংগ্রহ ও অনন্য চারুকলা কর্ম',
    category: 'সংগ্রহ'
  },
  {
    id: 'v7',
    facebookUrl: 'https://www.facebook.com/plugins/video.php?height=420&href=https%3A%2F%2Fweb.facebook.com%2FQuraishNewsBD%2Fvideos%2F1164249365230826%2F&show_text=false&width=560&t=0',
    title: 'কুরাইশ নিউজ বিশেষ প্রতিবেদন (ভিডিও)',
    category: 'সংবাদ প্রতিবেদন'
  }
];

export const CAROUSEL_VIDEOS = [
  { id: 'pnCALjPNioM', title: 'কিউব পারফরম্যান্স ১' },
  { id: 'suy7hPsRJvU', title: 'ম্যাজিক রহস্য ২' },
  { id: 'JcdinyNOL7Y', title: 'কাব্য উপস্থাপনা ৩' },
  { id: 'GkaExoNDGLg', title: 'অনন্য সংকলন ৪' },
  { id: 'Ej9L60FhCXY', title: 'বিশেষ সাক্ষাৎকার ৫' },
  { id: 'uM30wEZqm4U', title: 'শিল্পকর্ম ও ক্রাফট ৬' },
  { id: 'DA_Big_USwc', title: 'মেঘমালতী আবৃত্তি ৭' },
  { id: 'C-STECAiflM', title: 'কাব্য সংলাপ ৮' }
];

export const CERTIFICATE_IMAGES = [
  'https://lh3.googleusercontent.com/d/1RN2l0P2IDan12WAhQ_lrZOta8vrg7xrL=s800',
  'https://lh3.googleusercontent.com/d/1itTik3lS6Cse6NnaMu_VltZYTab83YRM=s800'
];

export const CAREER_IMAGES = [
  {
    url: 'https://lh3.googleusercontent.com/d/1htJwQFv8FP6tIs3fgZEWOovAoL5l9qT7',
    title: 'পেশাগত ও প্রযুক্তিগত নেতৃত্ব',
    description: 'স্ট্রাকচারাল অ্যানালাইসিস ও সিস্টেম ইঞ্জিনিয়ারিং'
  },
  {
    url: 'https://lh3.googleusercontent.com/d/1irw9uvny7oC5LgZCCDxqMG9f5zB0e6d3',
    title: 'কাব্যসাধনা ও সাহিত্য প্রকাশনা',
    description: '৬টি বহুল জনপ্রিয় কাব্যগ্রন্থের রচয়িতা'
  },
  {
    url: 'https://lh3.googleusercontent.com/d/1adnhLHTGMaWGQYjyX9EDZzYASqvAzvFN',
    title: 'পলিম্যাথ প্রদর্শনী ও কর্মশালা',
    description: 'রুবিক্স কিউব, চারুকলা ও সৃজনশীল উপস্থাপনা'
  },
  {
    url: 'https://lh3.googleusercontent.com/d/1bmmpWvMd0R0FjhrbPtJ_mADNtkAzd6ID',
    title: 'মেন্টরিং ও যুব উদ্বুদ্ধকরণ',
    description: 'মেধা বিকাশ, দাবা ও মননশীল তরুণ প্রজন্ম গঠন'
  }
];

// Configuration for Study, Career, Award, and Certificate pages
// (Top slider images moving right-to-left + Bottom grid images)
export const STUDY_PAGE_CONFIG = {
  sliderImages: [
    'https://lh3.googleusercontent.com/d/1adnhLHTGMaWGQYjyX9EDZzYASqvAzvFN',
    'https://lh3.googleusercontent.com/d/1784LKDE8IHTm7Z96xlVuXwqx3jqIO3LB',
    'https://lh3.googleusercontent.com/d/1hGPUZZ-in0bhhIVljiU9nkuCwgTYfVhj',
    'https://lh3.googleusercontent.com/d/1bmmpWvMd0R0FjhrbPtJ_mADNtkAzd6ID'
  ],
  gridImages: [
    'https://lh3.googleusercontent.com/d/1irw9uvny7oC5LgZCCDxqMG9f5zB0e6d3',
    'https://lh3.googleusercontent.com/d/1054C6jBX0tfQbxLBgrafuEsx34Eiy63d',
    'https://lh3.googleusercontent.com/d/1n7x2TNdfxMr8EXlLC32qUE_YfTrQBlBc',
    'https://lh3.googleusercontent.com/d/1Gm2iNGnpWuYbKHkUkOi1GbGxhHMeMeEJ'
  ]
};

export const CAREER_PAGE_CONFIG = {
  sliderImages: [
    'https://lh3.googleusercontent.com/d/1adnhLHTGMaWGQYjyX9EDZzYASqvAzvFN',
    'https://lh3.googleusercontent.com/d/1784LKDE8IHTm7Z96xlVuXwqx3jqIO3LB',
    'https://lh3.googleusercontent.com/d/1bmmpWvMd0R0FjhrbPtJ_mADNtkAzd6ID'
  ],
  gridImages: [
    // Default placeholders / user links can be pasted here
  ]
};

export const AWARD_PAGE_CONFIG = {
  sliderImages: [
    'https://lh3.googleusercontent.com/d/1MEXqLORQMajrh5kzsAEtrJn1dKECWe69',
    'https://lh3.googleusercontent.com/d/1IHuM5wx7iTQp-uEg9Jh1RzxbmgcQKbaW',
    'https://lh3.googleusercontent.com/d/1RN2l0P2IDan12WAhQ_lrZOta8vrg7xrL=s800'
  ],
  gridImages: [
    'https://lh3.googleusercontent.com/d/1MEXqLORQMajrh5kzsAEtrJn1dKECWe69',
    'https://lh3.googleusercontent.com/d/1IHuM5wx7iTQp-uEg9Jh1RzxbmgcQKbaW',
    'https://lh3.googleusercontent.com/d/1RN2l0P2IDan12WAhQ_lrZOta8vrg7xrL=s800',
    'https://lh3.googleusercontent.com/d/1itTik3lS6Cse6NnaMu_VltZYTab83YRM=s800'
  ]
};

export const CERTIFICATE_PAGE_CONFIG = {
  sliderImages: [
    'https://lh3.googleusercontent.com/d/1RN2l0P2IDan12WAhQ_lrZOta8vrg7xrL=s800',
    'https://lh3.googleusercontent.com/d/1itTik3lS6Cse6NnaMu_VltZYTab83YRM=s800'
  ],
  gridImages: [
    'https://lh3.googleusercontent.com/d/1RN2l0P2IDan12WAhQ_lrZOta8vrg7xrL=s800',
    'https://lh3.googleusercontent.com/d/1itTik3lS6Cse6NnaMu_VltZYTab83YRM=s800'
  ]
};

export const BOOKS: Book[] = [
  {
    id: 'midnight_magician_rajib',
    key: 'b_mm',
    title: 'Midnight Magician By শাহানী রাজীব',
    englishTitle: 'Midnight Magician by Shahani Rajib',
    category: 'Tutorials',
    coverImage: '/assets/aistudio/Front_Side_dccf32d6.png',
    url: '/assets/aistudio/Midnight_Magician_By_Shahani_Rajib_78028e2e.pdf',
    folder: 'শাহানী রাজীব',
    description: 'বইটি সংগ্রহ করতে হোম পেজ থাকা কন্টাক্টস এ যোগাযোগ করুন।',
    poems: []
  },
  {
    id: 'telepathic_sketchbook_rajib',
    key: 'b_ts',
    title: 'Telepathic SketchBook By শাহানী রাজীব',
    englishTitle: 'Telepathic SketchBook by Shahani Rajib',
    category: 'Tutorials',
    coverImage: '/assets/aistudio/Telepathic_Front_Cover_7f6d59ac.jpg',
    url: '/assets/aistudio/Telepathic_SketchBook_merged_90dc97ab.pdf',
    folder: 'শাহানী রাজীব',
    description: 'বইটি সংগ্রহ করতে হোম পেজ থাকা কন্টাক্টস এ যোগাযোগ করুন।',
    poems: []
  },
  {
    id: 'pi_test_rajib',
    key: 'b_pi',
    title: 'পাই টেস্ট By শাহানী রাজীব',
    englishTitle: 'Pi Test by Shahani Rajib',
    category: 'Mathematics',
    url: '/assets/aistudio/Pi_Test_without_Cover_03d24ca1.pdf',
    folder: 'শাহানী রাজীব',
    description: 'শাহানী রাজীব রচিত গণিত ও ম্যাজিক ভিত্তিক বিশেষ গবেষণাধর্মী ই-বুক।',
    poems: []
  },
  {
    id: '52_amazing_card_tricks',
    key: 'b_52',
    title: '52 Amazing Card Tricks By W.F. Steele',
    englishTitle: '52 Amazing Card Tricks',
    category: 'Tutorials',
    coverImage: '/assets/aistudio/Front_Side_dccf32d6.png',
    url: '/assets/aistudio/52_amazing_card_tricks_ef84c1e9.pdf',
    folder: 'ম্যাজিক বই',
    description: 'ক্লাসিক কার্ড ম্যাজিক ট্রিকস ও টেকনিকের জনপ্রিয় গাইড বই।',
    poems: []
  },
  {
    id: 'book-1',
    key: 'b1',
    title: 'মেঘমালতী আর আমার একা কথা বলা',
    englishTitle: 'Meghmalati Aar Aamar Eka Kotha Bola',
    category: 'Poetry',
    coverImage: 'https://lh3.googleusercontent.com/d/1054C6jBX0tfQbxLBgrafuEsx34Eiy63d',
    description: 'শাহানী রাজীবের প্রথম ও বহুল আলোচিত কাব্যগ্রন্থ। মেঘমালতীকে ঘিরে গড়ে ওঠা নির্জন অনুভূতি, প্রেম, বিরহ ও দর্শনের নিখাদ শব্দগাঁথুনি।',
    flipbookUrl: 'https://heyzine.com/flip-book/a540144fbf.html',
    recitationVideos: ['DA_Big_USwc', 'C-STECAiflM'],
    poems: [
      {
        id: 'text1',
        title: 'মেঘমালতী আর আমার একা কথা বলা',
        body: `এই যে মেঘমালতী,
তোকে যে স্বপ্নগুলো ধার দিয়েছিলাম
না, না, ভয় নেই সেগুলো আর
ফেরত চাইবো না।
দেখতে চাইবো না,
তোর মেঘকালো চুলে নীরবে লেপ্টে থাকা প্রজাপতি।
মিলাতে চাইবো না,
চাঁদরাতে তোর-আমার ফুঁপিয়ে ফেলা কান্নাজল।
কাগজের পাখি পাঠিয়ে,
কখনো জানতে চাইবো না,
মেঘমালতী, তুই কেমন আছিস?`
      },
      {
        id: 'text2',
        title: 'রূপকথা',
        body: `মনে পড়ে গেল একরাশ কথা, যেন রূপকথা!
আকাশ ভরা তারার আলোয় বলেছে মেঘমালতী। 
দেখা হবে।
- আসবে তো?
- তুমি আসবে তো?
মেঘকালো চুল সরিয়ে, রিনিঝিনি হেসে পার করে... 
কত মেয়েমানুষি বিকেল।
টুকরো-টুকরো সময়ের কাব্যে বাড়ে কথোপকথন... 
বাড়ে রাত্রি...চাঁদ তখন একা।
আমরাও দুইজন... নাকি একা?
শেষমেষ নিশিজাগা ভোরে দেখা।
- কে তুমি?
- তোমার ফুল মনে আছে?
- এগুলো কি? বাসি শিউলি ফুল?
- ফুলগুলো বাসি নয়, আমি শুধু বাসি।
উল্টানো বালি-ঘড়িতে মোম জ্বেলে চলে যাই কাছে,
ব্যথার চিবুক ছুঁয়ে দেখি
সব বাসি! সব বাসাবাসি, একেবারে ফাঁকি!`
      },
      {
        id: 'text3',
        title: 'জোছনাবতী',
        body: `ছেড়া ঘুড্ডির কাটাকুটি খেলা বাদ দিয়ে
                                 দুষ্টু ছেলের দল আর
                                 ফাজিল বালকেরা
নাটাই হাতে দেখে দূর বাড়ির ছাদে;
শুভ্র শাড়ির আড়ালে অজস্র দেহভাঁজ।।
ঘামের গন্ধ আর চৈতালী ঘোর লাগা
শুভ্র শাড়ি পায়
                                                      নষ্ট নীড়
                                             পিচ্ছিল পত্রে।
শহরের রাত, কাঁচা-মিঠে রোদ, সুখ-স্বপ্ন ভরা
একমুঠো শিশির কিংবা
হলুদ হয়ে আসা কুমারী শব্দে ভাসে শুভ্র শাড়ির আঁচল...
                                             প্রেমময় ছায়ার বিকল্প ছায়ায়
                                            একজন মেঘমালতী!`
      },
      {
        id: 'text4',
        title: 'চোখের চারুকলা',
        body: `তোমার চোখের চারুকলা বুঝি? 
কিন্তু আমি কখনোই তোমার জলছবি আঁকতে পারিনি। 
তোমার অজস্র দেহভাঁজ, তাতে জ্যামিতি কষেছি শুধুই।
বৃথা প্রসাধন; অনর্থক প্রেমের প্রলেপ। 
অভিশপ্ত জোছনায় একবার হাবুডুবু খেয়েছি। 
কিন্তু তোমার চোখ জোছনার ভাষা বোঝে না।
না আমার, না নিরবতার!
তুমি জোছনায় মিশে গেছো। 
আর আমি কদাকার নৈঃশব্দের অমাবস্যায় !`
      },
      {
        id: 'text5',
        title: 'এলোমেলোর মেলা',
        body: `হঠাৎ সেই জোছনা দিনে,
মেঘের কান্না আকাশের চিবুক চুঁয়ে
টিপ টিপ...টিপ টিপ...
আমি তো ভিজি,
ভেজা তো বাকিই থাকে
তবুও কেন আমি কেন তুমি;
কেন হলুদ হয় ঐ চাঁদের চাতাল?
মেঘমালতী বিরহী নৃত্যে বিকোয় আদিম বিজলী!
আর আমি হারাই এলোমেলোর মেলায়
ভেজা মাটির সোদা গন্ধ ক্রমশ বাড়ে...`
      },
      {
        id: 'text6',
        title: 'ডুব সাঁতার',
        body: `তোর চোখের নোনতা দুষ্টুমি, 
তোর হাসির বেসামাল নষ্টামি, 
তোর চুলসমুদ্দুরে ডুব সাঁতার দেয়া 
কখনোই ভুলব না আমি! 
তোর হাত ধরে হাত ছাড়া, তোর ছায়ার পিছু হাঁটা, 
চলে যাবার আগে তোর আবার ঘুরে দেখা 
আমি কখনোই মাফ করবো না! 
তোর ঝুম বৃষ্টিতে ভেজা, 
কথায় কথায় কারণ ছাড়া আমার উপর রাগ করা,
ছোট ছোট কারণে ঝগড়া করা 
কোন অভিযোগ করবো না! 
কাগজের পাখি পাঠিয়ে
কখনো জানতে চাইবো না,
"মেঘমালতী, তুই কেমন আছিস?"`
      },
      { id: 'text7', title: 'পত্র', body: `প্রিয় মেঘমালতী,\nএক ফালি রোদ্দুর খামে ভরে পাঠালাম। যদি পৌঁছায়, চিবুকে মেখে নিও শিশিরের সুঘ্রাণ।` },
      { id: 'text8', title: 'পরজনমে', body: `যদি পরজনম বলে কিছু থাকে,\nতবে মেঘ হয়ে জন্মাবো।\nআর তুই হোস শ্রাবণের তৃষ্ণার্ত চাতক!` },
      { id: 'text9', title: 'অপরিচিতা', body: `চেনা শহরের অচেনা গলিপথ,\nযেখানে একদিন তুমি হেঁটেছিলে নূপুরের ছন্দ তুলে।\nআজ কেবল ধূলিকণা আর একমুঠো বিষাদ।` },
      { id: 'text10', title: 'চন্দ্রাহত', body: `চাঁদ ডুবে গেলে যে অন্ধকার নামে,\nতা চোখের নয়, অন্তরের।\nসেই চন্দ্রাহত রাতে তোমার স্পর্শ ছিল বড়ই অমলীন।` },
      { id: 'text11', title: 'যখন তখন তুই আমাকেই পাবি', body: `ভিড়ে যখন হারিয়ে যাবি,\nঅথবা একাকী নিঝুম দুপুরে যখন চোখের কোণে জল জমবে,\nহাত বাড়িয়ে দেখিস—তুই আমাকেই পাবি!` },
      { id: 'text12', title: 'টুকরো কাব্য', body: `হৃদয়ের প্রতিটি ভগ্নাংশ এক একটি কবিতা।\nযত ভাঙবে, ততই সৃষ্টি হবে অমলিন কথামালা।` },
      { id: 'text13', title: 'টুকরো কাব্য - ২', body: `শব্দ দিয়ে সাজাই খাঁচা,\nমুক্তির জন্য নয়—\nশুধু তোকে গোপনে ধরে রাখার জন্য।` },
      { id: 'text14', title: 'মোবাইলে সিগারেটের গন্ধ!', body: `দূরত্ব যতই হোক,\nমুঠোফোনের নীরবতাতেও যেন স্পষ্ট পোড়া নিকোটিনের নিঃশ্বাস।` },
      { id: 'text15', title: 'গোপন চিঠি', body: `যে চিঠি কোনোদিন ডাকবাক্সে ফেলা হয়নি,\nতার প্রতিটি অক্ষরে তোর নাম লেখা ছিল অশ্রুজলে।` },
      { id: 'text16', title: 'ডাকটিকিট', body: `একটি বাতিল ডাকটিকিট হয়ে রয়ে গেলাম,\nতোর মন-ঠিকানায় আর পৌঁছানো হলো না।` },
      { id: 'text17', title: 'দুঃখনামা', body: `দুঃখ কোনো পরাজয় নয়,\nদুঃখ হলো ভালোবাসার এক চিরস্থায়ী দলিল।` },
      { id: 'text18', title: 'চকলেটের টব', body: `মিষ্টি স্মৃতির বীজ বুনেছিলাম মাটির পাত্রে,\nআজ সেখানে ফুটেছে বিষাদের নীল পদ্ম।` },
      { id: 'text19', title: 'মেঘমালতীর ডায়রি', body: `ডায়রির পাতাগুলো বিবর্ণ হয়েছে,\nকিন্তু তোর হাতের আঁকিবুঁকি আজও জ্বলজ্বলে।` },
      { id: 'text20', title: '১৬ কলা পূর্ণ', body: `জোছনার ষোলকলা যখন পূর্ণ হয়,\nআমার বিরহের পাত্র তখন উপচে পড়ে।` },
      { id: 'text21', title: 'কাঁচের ফ্লাওয়ার ভাসে', body: `কাঁচের পাত্রে রাখা শুকনো গোলাপ,\nযেখানে সুবাস নেই, আছে শুধু মায়াবী অতীত।` },
      { id: 'text22', title: 'কাঁচের ফ্লাওয়ার ভাসে - ২', body: `আলো পড়লে প্রতিবিম্ব ভাঙে,\nঠিক যেমন ভেঙেছিল আমাদের বিশ্বাস।` },
      { id: 'text23', title: 'কাঁচের ফ্লাওয়ার ভাসে - ৩', body: `ভেঙে যাওয়া কাঁচের টুকরো দিয়ে কি জোড়া লাগানো যায় হৃদয়?` },
      { id: 'text24', title: 'অবিবাহিতা', body: `সিঁথিতে সিঁদুর নেই,\nতবুও অন্তরে এক জন্মজন্মান্তরের বধূবেশ।` },
      { id: 'text25', title: 'মনের ব্যাকরণ', body: `প্রেমের কোনো ব্যাকরণ নেই,\nআছে শুধু নিঃশর্ত সমর্পণ আর অব্যক্ত ব্যাকুলতা।` },
      { id: 'text26', title: 'নিশাচর', body: `রাত যত গভীর হয়,\nআমার কবিতার পঙক্তিগুলো তত উজ্জ্বল হয়ে ওঠে।` },
      { id: 'text27', title: 'বন্দি বৃষ্টি', body: `জানালা দিয়ে হাত বাড়িয়ে বৃষ্টি ধরতে গিয়ে\nধরা পড়লো কেবলই এক পশলা স্মৃতির কুয়াশা।` },
      { id: 'text28', title: 'প্লেটোনিক', body: `স্পর্শ ছাড়াই যে ছোঁয়া যায় মন,\nতা শুধু খাঁটি প্রেমেই সম্ভব।` },
      { id: 'text29', title: 'ঋতুবতী ভালোবাসা', body: `বসন্ত পেরিয়ে হেমন্তে এলেও\nতোর প্রতি আমার অনুরাগে কখনো পাতা ঝরে না।` },
      { id: 'text30', title: 'গ্রহের ফের', body: `নক্ষত্রদের দূরত্ব মেনে নিয়েও আমরা চেয়ে থাকি একে অপরের দিকে।` },
      { id: 'text31', title: 'কুমারী শব্দ', body: `প্রথম উচ্চারিত সেই শব্দের মতো পবিত্র,\nযা এখনো কোনো কলুষতায় স্পর্শিত হয়নি।` },
      { id: 'text32', title: 'কুমারী শব্দ - ২', body: `অনুভূতির প্রথম উন্মেষ, যেন ভোরে ফোটা বকুল।` },
      { id: 'text33', title: 'কুমারী শব্দ - ৩', body: `শব্দহীন কথোপকথনে লুকিয়ে থাকে সহস্র না বলা কথা।` },
      { id: 'text34', title: 'কুমারী শব্দ - ৪', body: `যে কথা বলা হয়নি আজও, তা লিখে রাখলাম বাতাসে।` },
      { id: 'text35', title: 'কুমারী শব্দ - ৫', body: `বাতাসের গানে তোরই নাম অনুরণিত হয়।` },
      { id: 'text36', title: 'কুমারী শব্দ - ৬', body: `প্রতিটি বর্ণে তোর চোখের গভীরতা আঁকা।` },
      { id: 'text37', title: 'কুমারী শব্দ - ৭', body: `কালো কালিতে শ্বেতশুভ্র পাতার আর্তনাদ।` },
      { id: 'text38', title: 'কুমারী শব্দ - ৮', body: `মুহূর্তগুলো স্থবির হয়ে থাকে তোর স্মৃতিতে।` },
      { id: 'text39', title: 'কুমারী শব্দ - ৯', body: `অপেক্ষার প্রহর শেষ হয় না, বাড়ে তৃষ্ণা।` },
      { id: 'text40', title: 'জোছনায় স্বপ্নবৃষ্টি', body: `চাঁদের আলো যখন ঝরে পড়ে বৃষ্টি হয়ে,\nআমি স্নান করি মেঘমালতীর ধ্যানে।` },
      { id: 'text41', title: 'ঈশ্বরের সাথে সন্ধি (পর্ব - ১)', body: `আমি ঈশ্বরের কাছে শুধু তোর সুখ চেয়েছিলাম,\nবিনিময়ে আমার ভাগের সব আলো সমর্পণ করে।` },
      { id: 'text42', title: 'ঈশ্বরের সাথে সন্ধি (পর্ব - ২)', body: `বিধাতা হেসে বললেন, প্রেমের পথ কখনো সহজ হয় না।` },
      { id: 'text43', title: 'ঈশ্বরের সাথে সন্ধি (পর্ব - ৩)', body: `তবুও আমি সন্ধিপত্রে সই করেছিলাম হৃদয়ের রক্ত দিয়ে।` },
      { id: 'text44', title: 'ঈশ্বরের সাথে সন্ধি (পর্ব - ৪)', body: `যদি মুক্তি না মেলে, তবে বন্দিত্বই হোক আনন্দ।` },
      { id: 'text45', title: 'ঈশ্বরের সাথে সন্ধি (পর্ব - ৫)', body: `অবশেষে জানলাম, ভালোবাসাই পরম ঈশ্বর।` },
      { id: 'text46', title: 'গল্প', body: `আমাদের গল্পটা কোনোদিন সম্পূর্ণ রূপ পেল না,\nকিন্তু অসমাপ্ত গল্পই চিরকাল অমর থাকে।` },
      { id: 'text47', title: 'ভালোবাসার দাবি', body: `ভালোবাসার কোনো দাবি থাকে না,\nথাকে শুধু নিঃস্বার্থ অনুভব।` },
      { id: 'text48', title: 'সাঁতার সঙ্গীত', body: `স্মৃতির অগাধ জলে সাঁতার কেটে চলি,\nক্লান্তি নেই, শুধু অতল গভীরতা।` },
      { id: 'text49', title: 'অ্যাকুরিয়াম', body: `কাঁচের আবরণে সাজানো বন্দিত্ব,\nবাইরে থেকে দেখা যায়, ভেতরে ঢোকা যায় না।` },
      { id: 'text50', title: 'সমুদ্রে শঙ্খের সুর', body: `শঙ্খ কানে ধরলে যেমন সমুদ্রের গর্জন শোনা যায়,\nবুকে কান পাতলে শোনা যায় তোর হৃদস্পন্দন।` },
      { id: 'text51', title: 'কাঠ পেন্সিলে আঁকা কালো জলপরি', body: `মুছে ফেলা যায় ছবি,\nকিন্তু কাগজের দাগ থেকে যায় চিরকাল।` },
      { id: 'text52', title: 'সমুদ্রসঙ্গম শেষে', body: `ঢেউ ফিরে যায় সাগরে,\nরেখে যায় তটভূমিতে কিছু ঝিনুক আর ভিজে স্মৃতি।` },
      { id: 'text53', title: 'প্যাপিরাস', body: `প্রাচীন লিপির মতো দুর্বোধ্য তোর মন,\nপাঠোদ্ধার করতে গিয়ে কেটে গেল এক যুগ।` },
      { id: 'text54', title: 'অ্যামফিবিয়ান ম্যান', body: `জলে আর ডাঙায় দুই জগতেই বাস আমার,\nবাস্তবে এক রূপ, স্বপ্নে আরেক।` },
      { id: 'text55', title: 'কাঁদা-হাসা', body: `একই সাথে কান্না আর হাসি,\nশুধু বিরহের চরম মুহূর্তেই সম্ভব।` },
      { id: 'text56', title: 'তৃতীয় জন্মের পর', body: `প্রতিটি জন্মেই তোকে চেয়েছি,\nযদি এই জন্মে না পাই, পরের জন্ম আবার ধার নেব।` },
      { id: 'text57', title: 'বোঝাপড়া', body: `আমাদের নীরবতাই ছিল সবচেয়ে বড় বোঝাপড়া।` },
      { id: 'text58', title: 'গৃহত্যাগী', body: `তোর মনটাই ছিল আমার আসল ঘর,\nসেখান থেকে বিতাড়িত হয়ে আজ আমি বাউণ্ডুলে।` }
    ]
  },
  {
    id: 'book-2',
    key: 'b2',
    title: "মেঘমালতী ছুঁয়েছো বিভোর দু'চোখ",
    englishTitle: 'Meghmalati Chuyecho Bibhor Duchokh',
    category: 'Poetry',
    coverImage: 'https://lh3.googleusercontent.com/d/1n7x2TNdfxMr8EXlLC32qUE_YfTrQBlBc',
    description: 'চোখের গভীরে মায়াবী ছায়া আর অনুভবের তীব্র দোলাচল নিয়ে রচিত এক অনন্য সৃষ্টি।',
    recitationVideos: ['DA_Big_USwc', 'C-STECAiflM'],
    poems: [
      {
        id: 'text1',
        title: 'তোমার মেঘমালতী হতে চাই!',
        body: `কবি,
তোমার কোমল কণ্ঠের কবিতাগুলো এখনো আমাকে ভাবায়, হাসায়! 
আবার কখনো কখনো কাদায়।
কখনো কখনো তোমাকে জানতে ইচ্ছে করে খুব কাছ থেকে।
তোমার শব্দের জাদুতে মাতাল হয়ে
আমি হতে চাই সেই মেঘমালতী,
যার ঠিকানায় তুমি উড়াও মনের কাগজের পাখি!`
      },
      {
        id: 'text2',
        title: 'মেঘমালতীর ডায়েরি',
        body: `ডায়েরির প্রতি ছত্রে লেখা ছিল এক গোপন ব্যাকুলতা।
না ছুঁয়েও স্পর্শ করার এক অপার্থিব ক্ষমতা।
সে রাতে বাতাস ছিল সুবাসিত,
আর চাঁদ ছিল সাক্ষী আমাদের মৌন প্রণয়ের।`
      },
      {
        id: 'text3',
        title: 'বৃষ্টিলাপ',
        body: `বৃষ্টি আর আমার মাঝে আজ কোনো পর্দা নেই।
প্রতিটি ফোঁটা যেন মেঘমালতীর আঙুলের ছোঁয়া।`
      },
      {
        id: 'text4',
        title: 'জাহাজ ভ্রমণ',
        body: `অজানা সাগরে ভেসে চলা এক নিঃসঙ্গ জাহাজ।
দিকচিহ্নহীন আকাশে তুমিই আমার ধ্রুবতারা।`
      },
      {
        id: 'text5',
        title: 'শহরে রিপুস্নান',
        body: `ধোঁয়া আর কোলাহলের এই যান্ত্রিক নগরে
তোমার স্মৃতিই একমাত্র শীতল নির্ঝরিণী।`
      },
      {
        id: 'text6',
        title: 'শেভিং ক্রীম',
        body: `প্রতিদিনের প্রাত্যহিকতায় লুকিয়ে থাকে অদ্ভুত কাব্যের উপাদান। আয়নার সামনে দাঁড়িয়ে ভাবি—মানুষ কত মুখোশ পরে!`
      },
      {
        id: 'text15',
        title: 'চুল + ভুল = ফুল',
        body: `এক গুচ্ছ এলোমেলো চুল,
কিছু আদুরে কিশোরী ভুল,
আর প্রণয়ের পুষ্পদল—এই নিয়েই তো জীবন!`
      },
      {
        id: 'text20',
        title: 'ইঞ্জিনিয়ার + কবি = কবিতা',
        body: `পরিমাপ আর অনুভূতির মিশেলে এক অদ্ভুত সমীকরণ।
যেখানে লজিক হার মানে ভালোবাসার কাছে।`
      },
      {
        id: 'text28',
        title: 'শখের চিত্রকর',
        body: `তুলি হাতে আমি কেবল তোমার চোখ আঁকতে পারি,
কারণ পুরো মুখ আঁকার সাধ্য কোনো রঙের নেই।`
      },
      {
        id: 'text38',
        title: 'মন আর ম্যাজিকের সন্ধ্যা - ১',
        body: `হাতসাফাই দিয়ে লুকিয়ে ফেলি দৃশ্যমান বস্তু,
কিন্তু মনের ভেতরের তোকে কি লুকানো যায়?`
      },
      {
        id: 'text56',
        title: 'মেঘমালতী আর আমার একা কথা বলা',
        body: `শেষ বিকেলের আলোয় বসে একলা কথোপকথন।
তুমি দূরে, তবুও যেন নিঃশ্বাসের খুব কাছে।`
      }
    ]
  },
  {
    id: 'book-3',
    key: 'b3',
    title: 'উড়ে যায় কাগজের পাখি মেঘমালতীর ঠিকানায়',
    englishTitle: 'Ure Jay Kagojer Pakhi Meghmalatir Thikanay',
    category: 'Poetry',
    coverImage: 'https://lh3.googleusercontent.com/d/1Gm2iNGnpWuYbKHkUkOi1GbGxhHMeMeEJ',
    description: 'কাগজের পাখির ডানায় ভর করে পাঠানো ভালোবাসার অমোঘ পত্র ও সংবেদনশীল কাব্যের সম্ভার।',
    recitationVideos: ['DA_Big_USwc', 'C-STECAiflM'],
    poems: [
      {
        id: 'text1',
        title: 'মেঘমালতীর ডায়েরী',
        body: `সে অনেক অনেক কাল আগের কথা। আমার বালিকা বয়সে কারো গোপন চিঠি পড়ার সুযোগ হয়েছিল।
চিঠির প্রতিটি শব্দে ছিল নদীর মতো বহমান আকুলতা।`
      },
      {
        id: 'text4',
        title: 'ঝিনুক মালা',
        body: `সাগরের তীর থেকে কুড়ানো প্রতিটি ঝিনুকে
লুকিয়ে রেখেছি একটি করে না-বলা কথা।`
      },
      {
        id: 'text8',
        title: 'গোপন স্বীকারোক্তি',
        body: `আজ অকপটে মেনে নিলাম—
আমার প্রতিটি কাব্যপঙক্তির প্রেরণা তুমি।`
      },
      {
        id: 'text22',
        title: 'স্পর্শ',
        body: `শরীরের চেয়ে মনের স্পর্শ কত বেশি দীর্ঘস্থায়ী,
তা কেবল দূরত্বের ব্যথাই শেখায়।`
      },
      {
        id: 'text23',
        title: 'চিরকুট - ১',
        body: `এক টুকরো হলুদ কাগজে লিখেছিলাম: ভালো থেকো।
সেই চিরকুট আজও ভিজে যায় কান্নায়।`
      },
      {
        id: 'text29',
        title: 'টাইম মেশিন',
        body: `যদি পেতাম অতীতের চাবি,
তবে ফিরে যেতাম সেই দিনে—যেদিন প্রথম তোমার চোখের দিকে তাকিয়েছিলাম।`
      },
      {
        id: 'text44',
        title: 'মেঘমালতীর ঠিকানা – ২',
        body: `ঠিকানা তো বদলে গেছে অনেক আগেই,
তবু ডাকহরকরা এখনো পৌঁছে দেয় আমার ব্যাকুল কবিতাগুলো।`
      },
      {
        id: 'text57',
        title: 'মেঘমালতীর ঠিকানা',
        body: `যেখানে মেঘ নেমে আসে পাহাড়ি ঢালে,
যেখানে বুনো ফুলের গন্ধ ভাসে বাতাসে—
সেখানেই মেঘমালতীর গোপন আবাস!`
      }
    ]
  },
  {
    id: 'book-4',
    key: 'b4',
    title: 'মেঘমালতীর ডায়েরী',
    englishTitle: 'Meghmalatir Diary',
    category: 'Poetry',
    coverImage: 'https://lh3.googleusercontent.com/d/1mUvZ6YbCS2YGJgz2LsOKuroebSH-HhuK',
    description: 'মেঘমালতীর আত্মকথন ও ডায়েরির স্মৃতিমধুর পাতার রূপকথা।',
    recitationVideos: ['DA_Big_USwc', 'C-STECAiflM'],
    poems: [
      {
        id: 'text1',
        title: 'ডায়েরির প্রথম পাতা',
        body: `আজ থেকে শুরু হলো এক নতুন অধ্যায়। যেখানে নীরবতা কথা বলবে শব্দের বদলে।`
      },
      {
        id: 'text2',
        title: 'বৃষ্টিভেজা দুপুর',
        body: `বাইরে অবিরাম বর্ষণ, আর ভেতরে জমে থাকা স্মৃতির পাহাড়। মেঘমালতী তাকিয়ে থাকে দূর দিগন্তে।`
      },
      {
        id: 'text3',
        title: 'কালো কালির আঁচড়',
        body: `যে কথা মুখে বলা যায় না, কলমের ডগায় তা কত সহজে ফুটে ওঠে!`
      }
    ]
  },
  {
    id: 'book-5',
    key: 'b5',
    title: 'মেঘমালতী তুই কেমন আছিস?',
    englishTitle: 'Meghmalati Tui Kemon Achis?',
    category: 'Poetry',
    coverImage: 'https://lh3.googleusercontent.com/d/1Ooa3p_eb-8-WDMWyuKkgpl96pUCPXaHW',
    description: 'স্মৃতি, আকুলতা ও ভালোবাসার এক অনন্ত আর্তি—মেঘমালতী তুই কেমন আছিস?',
    recitationVideos: ['DA_Big_USwc', 'C-STECAiflM'],
    poems: [
      {
        id: 'text1',
        title: 'মেঘমালতী তুই কেমন আছিস?',
        body: `অনেক বছর পর আবার সেই চিরচেনা প্রশ্ন।
বাতাসে উড়িয়ে দিলাম এই ব্যাকুল জিজ্ঞাসা—
মেঘমালতী তুই কেমন আছিস? তোর কি আজও বৃষ্টি পছন্দ?`
      },
      {
        id: 'text2',
        title: 'বিকেলের ছায়া',
        body: `ছায়া দীর্ঘ হতে হতে মিশে যায় অন্ধকারে। আমাদের অপেক্ষাও কি একদিন এভাবেই পূর্ণতা পাবে?`
      }
    ]
  },
  {
    id: 'book-6',
    key: 'b6',
    title: 'জল জাদুকর',
    englishTitle: 'Jol Jadukor (Water Magician)',
    category: 'Tutorials',
    coverImage: 'https://lh3.googleusercontent.com/d/1VXqf0IsSkng9p_ffpLnCIzte4Y80w8wt',
    description: 'জলের তরল রহস্য আর জাদুময় জীবনের সমন্বয়ে রচিত এক অপূর্ব গ্রন্থ।',
    recitationVideos: ['DA_Big_USwc', 'C-STECAiflM'],
    poems: [
      {
        id: 'text1',
        title: 'জল জাদুকর',
        body: `জলের পাত্রে হাত ডুবিয়ে তুলে আনি রামধনু।
আমি জল জাদুকর—তরল অশ্রুকেও রূপান্তর করি মুক্তোয়!`
      },
      {
        id: 'text2',
        title: 'মায়ার স্রোত',
        body: `নদীর স্রোতের মতো বয়ে যায় জীবন। যে জাদুকর স্রোতকে বশ করতে পারে, সে-ই জীবনের মর্ম বোঝে।`
      }
    ]
  }
];

export const MAGIC_ITEMS = [
  {
    title: 'মেন্টালিজম ও মাইন্ড রিডিং',
    subtitle: 'মনস্তাত্ত্বিক জাদুকলা',
    description: 'দর্শকের চোখের ভাষা ও চিন্তাশক্তি পাঠ করার বৈজ্ঞানিক ও শৈল্পিক পদ্ধতি।',
    icon: 'fa-brain'
  },
  {
    title: 'স্লাইট অব হ্যান্ড (Sleight of Hand)',
    subtitle: 'হাতের দ্রুততা ও বিভ্রান্তি',
    description: 'তাসের নিখুঁত খেলা, কয়েন ভ্যানিশিং ও অপটিক্যাল ইলিউশন।',
    icon: 'fa-hand-sparkles'
  },
  {
    title: 'ক্লোজ-আপ ম্যাজিক',
    subtitle: 'চোখের সামনেই অসম্ভবকে সম্ভব',
    description: 'দর্শকের একেবারে কাছে বসে মাইক্রো-ইলিউশন প্রদর্শন।',
    icon: 'fa-wand-magic-sparkles'
  },
  {
    title: 'জল জাদু (Aqua Illusions)',
    subtitle: 'জলের জাদুকরী রূপান্তর',
    description: 'জলের রঙ বদল, শূন্য গ্লাস পূর্ণকরণ ও জল দিয়ে আশ্চর্য কৌশল।',
    icon: 'fa-droplet'
  }
];

export const CUBE_ITEMS = [
  {
    title: '১,৫০০+ কিউব সংগ্রহ',
    subtitle: 'বিরল ও ব্যতিক্রমী কিউব মিউজিয়াম',
    description: 'ক্লাসিক ২x২ থেকে শুরু করে ১৩x১৩, মেগামিনক্স, পিরামিনক্স, স্কয়ার-ওয়ান, মিরর কিউব এবং কাস্টম মেকানিক্যাল পাজল।'
  },
  {
    title: 'স্পিডকিউবিং মেথডোলজি',
    subtitle: 'CFOP & Roux মেথড',
    description: 'ক্রস, F2L, OLL ও PLL সূত্রের দ্রুততম এক্সিকিউশন ও ফিঙ্গার ট্রিকস।'
  },
  {
    title: 'ব্লাইন্ডফোল্ডেড সলভিং (BLD)',
    subtitle: 'চোখ বেঁধে কিউব মেলানো',
    description: 'মেমরি প্যালেস ও স্পেশাল লেটার পেয়ারিং এর মাধ্যমে দৃষ্টি ছাড়া কিউব সমাধান।'
  },
  {
    title: 'কিউব মোজাইক আর্ট',
    subtitle: 'শত শত কিউব দিয়ে পোর্ট্রেট নির্মাণ',
    description: 'রুবিক্স কিউবের ৬টি রঙ ব্যবহার করে বিশালাকার প্রতিকৃতি ও আর্টওয়ার্ক তৈরি।'
  }
];

export const CHESS_ITEMS = [
  {
    title: 'ওপেনিং থিওরি ও ফিলোসফি',
    description: 'সিসিলিয়ান ডিফেন্স, কুইনস গ্যাম্বিট এবং কিংস ইন্ডিয়ান ডিফেন্সের গভীর পজিশনাল বিশ্লেষণ।'
  },
  {
    title: 'ট্যাকটিক্যাল কম্বিনেশন',
    description: 'ফর্ক, পিন, ডিসকভার্ড অ্যাটাক এবং স্যাক্রিফাইস এর মনোমুগ্ধকর সমন্বয়।'
  },
  {
    title: 'পলিম্যাথ দৃষ্টিভঙ্গিতে দাবা',
    description: 'দাবার ৬৪ খোপে জীবনের দর্শন, ধৈর্য ও দূরদর্শিতার মেলবন্ধন।'
  }
];

export const EXCEL_ITEMS = [
  {
    title: 'অ্যাডভান্সড ডাটা অ্যানালাইসিস',
    description: 'XLOOKUP, INDEX/MATCH, Dynamic Arrays এবং Lambda ফাংশনের কার্যকারিতা।'
  },
  {
    title: 'পাওয়ার কুয়েরি ও অটোমেশন',
    description: 'লার্জ ডাটা হ্যান্ডলিং, ETL প্রসেসিং ও ডাটা ট্রান্সফরমেশন টেকনিক।'
  },
  {
    title: 'ইন্টারেক্টিভ ড্যাশবোর্ড ডিজাইন',
    description: 'ব্যবসায়িক ডেটা ভিজ্যুয়ালাইজেশন ও এক্সিকিউটিভ কেপিআই ট্র্যাকিং।'
  }
];

export const STUDY_ITEMS = [
  {
    title: 'বাংলা কবিতার ছন্দ ও অন্তমিল গবেষণা',
    tag: 'সাহিত্য গবেষণা',
    summary: 'আধুনিক বাংলা কবিতার রূপান্তর, ছন্দমুক্তি এবং প্রতীকী মেঘমালতীর দর্শন।'
  },
  {
    title: 'পলিম্যাথ মানসিকতা ও মস্তিষ্কের বহুমুখী চর্চা',
    tag: 'মনস্তত্ত্ব ও দক্ষতা',
    summary: 'একই সাথে গণিত, চারুকলা, জাদু ও সাহিত্যের সমন্বয়ে সৃজনশীল মস্তিষ্কের বিকাশ।'
  },
  {
    title: 'ম্যাচবক্স ও পেপার কাপ শিল্পের সামাজিক ইতিহাস',
    tag: 'সংগ্রহ ও লোকশিল্প',
    summary: 'নিত্যদিনের সাধারণ উপাদান কীভাবে অসাধারণ নান্দনিক শিল্পবস্তুতে রূপ নেয়।'
  }
];
