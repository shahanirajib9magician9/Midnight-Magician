import React, { useState, useEffect } from 'react';
import {
  formatImageUrl,
  getImageFallbackUrl,
  getImageThirdFallbackUrl,
  extractDriveId,
} from '../utils/urlHelper';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  alt: string;
  fallbackIcon?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackIcon = 'fa-book-open',
  ...props
}) => {
  const [currentSrc, setCurrentSrc] = useState<string>('');
  const [step, setStep] = useState<number>(0); // 0: primary formatImageUrl, 1: thumbnail fallback, 2: uc?export=view, 3: failed
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!src || !src.trim()) {
      setCurrentSrc('');
      setStep(3);
      setIsLoading(false);
      return;
    }
    const formatted = formatImageUrl(src);
    setCurrentSrc(formatted);
    setStep(0);
    setIsLoading(true);
  }, [src]);

  const handleError = () => {
    if (!src) {
      setStep(3);
      setIsLoading(false);
      return;
    }

    if (step === 0) {
      const fb = getImageFallbackUrl(src) || getImageFallbackUrl(currentSrc);
      if (fb && fb !== currentSrc) {
        setStep(1);
        setCurrentSrc(fb);
        return;
      }
    }

    if (step === 1) {
      const fb3 = getImageThirdFallbackUrl(src) || getImageThirdFallbackUrl(currentSrc);
      if (fb3 && fb3 !== currentSrc) {
        setStep(2);
        setCurrentSrc(fb3);
        return;
      }
    }

    // Step 3: all fallbacks exhausted
    setIsLoading(false);
    setStep(3);
  };

  if (step === 3 || !currentSrc) {
    const driveId = extractDriveId(src);
    return (
      <div className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1a1a2e] to-[#0e0e1a] text-zinc-400 p-3 text-center border border-amber-500/20 rounded-xl ${className}`}>
        <i className={`fa-solid ${fallbackIcon} text-2xl text-amber-400/80 mb-1.5`}></i>
        <span className="text-[11px] text-zinc-200 font-semibold truncate max-w-full px-1">
          {alt || 'বইয়ের কভার'}
        </span>
        {driveId ? (
          <span className="text-[9px] text-amber-400/80 mt-1 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
            গুগল ড্রাইভ কভার
          </span>
        ) : (
          <span className="text-[9px] text-zinc-500 mt-0.5">কভার ইমেজ নেই</span>
        )}
      </div>
    );
  }

  return (
    <div className={`relative ${className} overflow-hidden bg-[#10101c]`}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#141424] z-10">
          <div className="w-5 h-5 border-2 border-amber-500/30 border-t-amber-400 rounded-full animate-spin"></div>
        </div>
      )}
      <img
        {...props}
        src={currentSrc}
        alt={alt}
        className={`${className} ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300 object-cover`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onLoad={() => setIsLoading(false)}
        onError={handleError}
      />
    </div>
  );
};
