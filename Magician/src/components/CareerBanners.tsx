import React, { useState, useEffect } from 'react';

interface CareerBannersProps {
  onImageClick?: (imgSrc: string) => void;
}

export const CareerBanners: React.FC<CareerBannersProps> = ({ onImageClick }) => {
  const [images, setImages] = useState<{
    akij?: string;
    matador?: string;
    shampan?: string;
    grameen?: string;
  }>({});

  const [showUrlInputs, setShowUrlInputs] = useState(false);
  const [driveUrls, setDriveUrls] = useState({
    akij: '',
    matador: '',
    shampan: '',
    grameen: '',
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('shahani_career_exact_images');
      if (saved) {
        setImages(JSON.parse(saved));
      }
    } catch {
      // ignore
    }
  }, []);

  const saveImages = (updated: typeof images) => {
    setImages(updated);
    try {
      localStorage.setItem('shahani_career_exact_images', JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const handleMultipleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const updated = { ...images };

    Array.from(files).forEach((file) => {
      const name = file.name.toLowerCase();
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        if (!dataUrl) return;

        if (name.includes('akij') || name.startsWith('01')) {
          updated.akij = dataUrl;
        } else if (name.includes('matador') || name.startsWith('02')) {
          updated.matador = dataUrl;
        } else if (name.includes('shampan') || name.startsWith('03')) {
          updated.shampan = dataUrl;
        } else if (name.includes('grameen') || name.startsWith('04')) {
          updated.grameen = dataUrl;
        } else {
          // fallback in order
          if (!updated.akij) updated.akij = dataUrl;
          else if (!updated.matador) updated.matador = dataUrl;
          else if (!updated.shampan) updated.shampan = dataUrl;
          else if (!updated.grameen) updated.grameen = dataUrl;
        }
        saveImages(updated);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleDriveUrlSave = () => {
    const updated = {
      ...images,
      ...(driveUrls.akij ? { akij: driveUrls.akij } : {}),
      ...(driveUrls.matador ? { matador: driveUrls.matador } : {}),
      ...(driveUrls.shampan ? { shampan: driveUrls.shampan } : {}),
      ...(driveUrls.grameen ? { grameen: driveUrls.grameen } : {}),
    };
    saveImages(updated);
    setShowUrlInputs(false);
  };

  const bannerList = [
    {
      id: 'akij',
      key: 'akij' as const,
      name: '01. Akij Group',
      role: 'Project Manager',
      company: 'Akij Group',
      period: "(09 Feb' 2019 - Till Now...)",
      bgColor: 'bg-[#4d5257]',
      textColor: 'text-white',
      imgSrc: images.akij,
    },
    {
      id: 'matador',
      key: 'matador' as const,
      name: '02. Matador Group',
      role: 'Asst. Manager (P & M)',
      company: 'Matador Group',
      period: '6th May 2012 to 15th Jan 2019',
      bgColor: 'bg-[#fde5d7]',
      textColor: 'text-black',
      imgSrc: images.matador,
    },
    {
      id: 'shampan',
      key: 'shampan' as const,
      name: '03. Shampan Group',
      role: 'Asst. Engineer',
      company: 'Shampan Group',
      period: '2nd Oct 2011 to 5th May 2012',
      bgColor: 'bg-[#c8cbce]',
      textColor: 'text-black',
      imgSrc: images.shampan,
    },
    {
      id: 'grameen',
      key: 'grameen' as const,
      name: '04. Grameenphone',
      role: 'Sub. Asst. Engineer',
      company: 'GrameenPhone',
      period: '9th Oct 2010 to 30th Aug 2011',
      bgColor: 'bg-[#d9ead9]',
      textColor: 'text-black',
      imgSrc: images.grameen,
    },
  ];

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Upload & Drive Link Bar */}
      <div className="bg-[#18182b] border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xl">
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-cloud-arrow-up text-amber-400 text-lg"></i>
          <div>
            <h3 className="text-xs font-bold text-white">
              আপনার আপলোড করা ৪টি মূল ব্যানার ইমেজ যুক্ত করুন
            </h3>
            <p className="text-[11px] text-zinc-400">
              ডিভাইস থেকে ফাইল নির্বাচন করুন অথবা গুগল ড্রাইভ লিংক দিন
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <label className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-black px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all shadow-md">
            <i className="fa-solid fa-folder-open text-xs"></i>
            <span>একসাথে ৪টি ইমেজ সিলেক্ট করুন</span>
            <input
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              onChange={(e) => handleMultipleFiles(e.target.files)}
            />
          </label>

          <button
            onClick={() => setShowUrlInputs(!showUrlInputs)}
            className="flex items-center gap-1 bg-white/5 hover:bg-white/10 text-amber-400 border border-amber-500/30 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all"
          >
            <i className="fa-brands fa-google-drive"></i>
            <span>ড্রাইভ লিংক</span>
          </button>
        </div>
      </div>

      {/* Optional Drive URLs Input Box */}
      {showUrlInputs && (
        <div className="bg-[#131322] border border-amber-500/40 rounded-2xl p-4 space-y-3">
          <h4 className="text-xs font-bold text-amber-400">
            গুগল ড্রাইভ ইমেজ লিংক (সরাসরি লিংক বা File ID):
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-zinc-300 block mb-1">01. Akij Group:</label>
              <input
                type="text"
                placeholder="https://lh3.googleusercontent.com/d/..."
                value={driveUrls.akij}
                onChange={(e) => setDriveUrls({ ...driveUrls, akij: e.target.value })}
                className="w-full bg-[#1c1c2e] border border-white/10 rounded-lg p-2 text-white"
              />
            </div>
            <div>
              <label className="text-zinc-300 block mb-1">02. Matador Group:</label>
              <input
                type="text"
                placeholder="https://lh3.googleusercontent.com/d/..."
                value={driveUrls.matador}
                onChange={(e) => setDriveUrls({ ...driveUrls, matador: e.target.value })}
                className="w-full bg-[#1c1c2e] border border-white/10 rounded-lg p-2 text-white"
              />
            </div>
            <div>
              <label className="text-zinc-300 block mb-1">03. Shampan Group:</label>
              <input
                type="text"
                placeholder="https://lh3.googleusercontent.com/d/..."
                value={driveUrls.shampan}
                onChange={(e) => setDriveUrls({ ...driveUrls, shampan: e.target.value })}
                className="w-full bg-[#1c1c2e] border border-white/10 rounded-lg p-2 text-white"
              />
            </div>
            <div>
              <label className="text-zinc-300 block mb-1">04. Grameenphone:</label>
              <input
                type="text"
                placeholder="https://lh3.googleusercontent.com/d/..."
                value={driveUrls.grameen}
                onChange={(e) => setDriveUrls({ ...driveUrls, grameen: e.target.value })}
                className="w-full bg-[#1c1c2e] border border-white/10 rounded-lg p-2 text-white"
              />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <button
              onClick={handleDriveUrlSave}
              className="bg-amber-500 hover:bg-amber-400 text-black px-4 py-1.5 rounded-lg text-xs font-bold"
            >
              লিংক সংরক্ষণ করুন
            </button>
          </div>
        </div>
      )}

      {/* The 4 Banner Images - Pure images, zero captions */}
      <div className="flex flex-col gap-5">
        {bannerList.map((banner) => (
          <div
            key={banner.id}
            className="w-full rounded-2xl overflow-hidden border border-white/15 hover:border-amber-500/40 shadow-2xl bg-black transition-all duration-300 hover:scale-[1.008] cursor-pointer group relative aspect-[1000/375]"
            onClick={() => {
              if (banner.imgSrc && onImageClick) {
                onImageClick(banner.imgSrc);
              }
            }}
          >
            {banner.imgSrc ? (
              <img
                src={banner.imgSrc}
                alt={banner.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col justify-between bg-gradient-to-br from-[#1c1c2e] to-[#12121f] p-5 sm:p-8 relative">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse"></span>
                    <span className="text-xs sm:text-sm font-bold text-amber-400 font-sans tracking-wide">
                      {banner.name}
                    </span>
                  </div>
                  <label
                    onClick={(e) => e.stopPropagation()}
                    className="bg-amber-500/20 hover:bg-amber-500 text-amber-400 hover:text-black border border-amber-500/40 px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-all"
                  >
                    <span>ইমেজ সিলেক্ট করুন</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          const dataUrl = ev.target?.result as string;
                          if (dataUrl) {
                            saveImages({ ...images, [banner.key]: dataUrl });
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>

                <div className="space-y-1.5 my-auto">
                  <div className="text-base sm:text-2xl md:text-3xl font-extrabold text-white font-serif">
                    {banner.role}
                  </div>
                  <div className="text-sm sm:text-xl md:text-2xl font-bold text-amber-400/90 font-serif">
                    {banner.company}
                  </div>
                  <div className="text-xs sm:text-base text-zinc-400 font-sans">
                    {banner.period}
                  </div>
                </div>

                <div className="text-[11px] text-zinc-400 flex items-center justify-between pt-2 border-t border-white/5">
                  <span>ক্লিক করে ফাইল সিলেক্ট করুন বা সম্পূর্ণ ব্যানার প্রিভিউ দেখুন</span>
                  <i className="fa-solid fa-expand text-amber-400/70"></i>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
