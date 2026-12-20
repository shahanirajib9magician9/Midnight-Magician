/**
 * Universal extractor for Google Drive / Docs file IDs
 * Handles:
 * - https://drive.google.com/file/d/FILE_ID/view...
 * - https://drive.google.com/file/u/0/d/FILE_ID/...
 * - https://drive.google.com/file/u/1/d/FILE_ID/...
 * - https://drive.google.com/open?id=FILE_ID
 * - https://drive.google.com/uc?id=FILE_ID
 * - https://docs.google.com/document/d/FILE_ID/...
 * - https://lh3.googleusercontent.com/d/FILE_ID
 * - Bare 20+ character alphanumeric ID
 */
export function extractDriveId(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();

  // Pattern 1: /d/{ID} or /file/d/{ID} or /file/u/N/d/{ID}
  const dMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (dMatch && dMatch[1] && dMatch[1].length >= 10) {
    return dMatch[1];
  }

  // Pattern 2: ?id={ID} or &id={ID}
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch && idMatch[1] && idMatch[1].length >= 10) {
    return idMatch[1];
  }

  // Pattern 3: googleusercontent.com/d/{ID}
  const lh3Match = trimmed.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (lh3Match && lh3Match[1] && lh3Match[1].length >= 10) {
    return lh3Match[1];
  }

  // Pattern 4: Bare file ID
  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

/**
 * Extracts Facebook username or numeric ID from various Facebook URL formats
 * e.g. https://www.facebook.com/shahani.rajib
 * e.g. https://facebook.com/profile.php?id=100012345678
 * e.g. https://facebook.com/people/Shahani-Rajib/100012345678
 */
export function extractFacebookHandle(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();

  // Pattern 1: profile.php?id=NUMERIC_ID
  const idMatch = trimmed.match(/profile\.php\?id=([0-9]+)/i);
  if (idMatch && idMatch[1]) {
    return idMatch[1];
  }

  // Pattern 2: facebook.com/people/NAME/NUMERIC_ID
  const peopleMatch = trimmed.match(/facebook\.com\/people\/[^/]+\/([0-9]+)/i);
  if (peopleMatch && peopleMatch[1]) {
    return peopleMatch[1];
  }

  // Pattern 3: facebook.com/USERNAME or fb.com/USERNAME
  if (trimmed.includes('facebook.com/') || trimmed.includes('fb.com/')) {
    const parts = trimmed.split(/facebook\.com\/|fb\.com\//i);
    if (parts[1]) {
      const candidate = parts[1].replace(/^\/+|\/+$/g, '').split('/')[0].split('?')[0].split('#')[0];
      if (
        candidate &&
        candidate !== 'profile.php' &&
        candidate !== 'photo' &&
        candidate !== 'photo.php' &&
        candidate !== 'photos' &&
        candidate !== 'watch' &&
        candidate !== 'groups' &&
        candidate !== 'pages' &&
        candidate !== 'share'
      ) {
        return candidate;
      }
    }
  }

  return null;
}

/**
 * Converts Google Drive / Facebook link formats to direct loadable image URLs.
 */
export function formatImageUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();

  // If it's a data URL or blob, return directly
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  // If it's a local asset path, return directly
  if (trimmed.startsWith('/') || trimmed.startsWith('./')) {
    return trimmed;
  }

  // Google Drive URL check
  const driveId = extractDriveId(trimmed);
  if (driveId) {
    return `https://lh3.googleusercontent.com/d/${driveId}`;
  }

  // Direct image files from CDN or Graph API
  if (
    trimmed.includes('scontent') ||
    trimmed.includes('fbcdn.net') ||
    trimmed.includes('.jpg') ||
    trimmed.includes('.jpeg') ||
    trimmed.includes('.png') ||
    trimmed.includes('.webp') ||
    trimmed.includes('graph.facebook.com')
  ) {
    return trimmed;
  }

  // If user pasted a Facebook profile URL into image field
  const fbHandle = extractFacebookHandle(trimmed);
  if (fbHandle) {
    return `https://unavatar.io/facebook/${fbHandle}`;
  }

  return trimmed;
}

/**
 * Returns alternative fallback URLs for Google Drive or Facebook images
 */
export function getImageFallbackUrl(url?: string): string | null {
  if (!url) return null;
  const driveId = extractDriveId(url);
  if (driveId) {
    return `https://drive.google.com/thumbnail?id=${driveId}&sz=w1000`;
  }
  const fbHandle = extractFacebookHandle(url);
  if (fbHandle) {
    return `https://unavatar.io/facebook/${fbHandle}`;
  }
  return null;
}

/**
 * Returns secondary fallback URL (uc?export=view or Graph API)
 */
export function getImageThirdFallbackUrl(url?: string): string | null {
  if (!url) return null;
  const driveId = extractDriveId(url);
  if (driveId) {
    return `https://drive.google.com/uc?export=view&id=${driveId}`;
  }
  const fbHandle = extractFacebookHandle(url);
  if (fbHandle) {
    return `https://graph.facebook.com/${fbHandle}/picture?type=large`;
  }
  return null;
}

/**
 * Converts ANY Google Drive link into an iframe-friendly embed preview URL.
 * Google Drive blocks /view and /edit in iframes using X-Frame-Options: SAMEORIGIN.
 * Google Drive requires /preview (replacing 'view' with 'preview') for iframe embedding.
 */
export function formatGoogleDriveEmbedUrl(url?: string): string {
  if (!url) return '';
  let trimmed = url.trim();

  // 1. If it's already a canonical /preview URL
  if (trimmed.includes('drive.google.com/file/d/') && trimmed.includes('/preview')) {
    return trimmed;
  }

  // 2. Extract Drive file ID if present and return canonical embed URL
  const driveId = extractDriveId(trimmed);
  if (driveId) {
    return `https://drive.google.com/file/d/${driveId}/preview`;
  }

  // 3. Fallback: string replacement for Google Drive URLs (replacing /view or /edit with /preview)
  if (trimmed.includes('drive.google.com')) {
    let converted = trimmed
      .replace(/\/view(\?[^#]*)?/, '/preview')
      .replace(/\/edit(\?[^#]*)?/, '/preview');

    if (!converted.includes('/preview')) {
      converted = converted.replace(/\/view\b/, '/preview').replace(/\/edit\b/, '/preview');
    }
    return converted;
  }

  // 4. Google Docs / Sheets / Slides URLs
  if (trimmed.includes('docs.google.com')) {
    if (
      trimmed.includes('/document/d/') ||
      trimmed.includes('/presentation/d/') ||
      trimmed.includes('/spreadsheets/d/')
    ) {
      return trimmed.replace(/\/edit(\?[^#]*)?/, '/preview').replace(/\/view(\?[^#]*)?/, '/preview');
    }
  }

  return trimmed;
}

export function getEmbedPdfUrl(url?: string): string {
  return formatGoogleDriveEmbedUrl(url);
}

/**
 * Alternative Google Docs Viewer embed URL.
 * Useful if the user's browser blocks third-party cookies on drive.google.com.
 */
export function getDocsViewerEmbedUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  const driveId = extractDriveId(trimmed);
  if (driveId) {
    return `https://docs.google.com/viewer?srcid=${driveId}&pid=explorer&efh=false&a=v&chrome=false&embedded=true`;
  }
  return `https://docs.google.com/viewer?url=${encodeURIComponent(trimmed)}&embedded=true`;
}

/**
 * Direct download link for Google Drive files
 */
export function getDownloadPdfUrl(url?: string): string {
  if (!url) return '#';
  const trimmed = url.trim();
  const driveId = extractDriveId(trimmed);
  if (driveId) {
    return `https://drive.google.com/uc?export=download&id=${driveId}`;
  }
  return trimmed;
}

/**
 * Direct link to open the file in Google Drive in a separate browser tab
 */
export function getDriveDirectViewUrl(url?: string): string {
  if (!url) return '#';
  const trimmed = url.trim();
  const driveId = extractDriveId(trimmed);
  if (driveId) {
    return `https://drive.google.com/file/d/${driveId}/view?usp=sharing`;
  }
  return trimmed;
}

export type VideoPlatform = 'youtube' | 'facebook' | 'drive' | 'direct' | 'unknown';

export interface VideoEmbedData {
  platform: VideoPlatform;
  embedUrl: string;
  directUrl: string;
  platformName: string;
  platformLabel: string;
  badgeClass: string;
  icon: string;
  platformIcon: string;
  color: string;
  platformColor: string;
}

export function extractUrlFromInput(input?: string): string {
  if (!input) return '';
  const trimmed = input.trim();
  const iframeMatch = trimmed.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  if (iframeMatch && iframeMatch[1]) {
    return iframeMatch[1].trim();
  }
  return trimmed;
}

/**
 * Detects whether a video link is from YouTube, Facebook, Google Drive, or Direct video file.
 */
export function detectVideoPlatform(input?: string): VideoPlatform {
  if (!input) return 'unknown';
  const trimmed = extractUrlFromInput(input);

  // Facebook (facebook.com, fb.watch, fb.com)
  if (/facebook\.com|fb\.watch|fb\.com/i.test(trimmed)) {
    return 'facebook';
  }

  // Google Drive
  if (
    /drive\.google\.com/i.test(trimmed) ||
    /drive\.usercontent\.google\.com/i.test(trimmed) ||
    (/docs\.google\.com/i.test(trimmed) && trimmed.includes('/file/')) ||
    /^[a-zA-Z0-9_-]{18,}$/.test(trimmed)
  ) {
    return 'drive';
  }

  // Direct video file
  if (/\.(mp4|webm|ogg|mov|m4v)($|\?)/i.test(trimmed)) {
    return 'direct';
  }

  // YouTube URL or 11-char ID
  if (/youtube\.com|youtu\.be/i.test(trimmed) || /^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return 'youtube';
  }

  // General URL fallback
  if (/^https?:\/\//i.test(trimmed)) {
    return 'direct';
  }

  return 'youtube';
}

/**
 * Extracts YouTube 11-char ID from various YouTube URL formats.
 */
export function extractYoutubeId(input?: string): string {
  if (!input) return '';
  const trimmed = input.trim();

  // If already 11-char ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  // youtu.be/ID
  const shortMatch = trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (shortMatch && shortMatch[1]) return shortMatch[1];

  // youtube.com/watch?v=ID or /shorts/ID or /embed/ID or /live/ID
  const match = trimmed.match(/(?:v=|\/embed\/|\/shorts\/|\/live\/|\/v\/)([a-zA-Z0-9_-]{11})/);
  if (match && match[1]) return match[1];

  return trimmed;
}

/**
 * Returns a reliable 16:9 YouTube thumbnail URL when input yields a valid 11-char video ID.
 */
export function getYoutubeThumbnailUrl(
  input?: string,
  quality: 'mqdefault' | 'hqdefault' | 'sddefault' | 'maxresdefault' = 'mqdefault'
): string {
  const id = extractYoutubeId(input);
  if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) return '';
  return `https://i.ytimg.com/vi/${id}/${quality}.jpg`;
}

/**
 * Generates embed and direct viewing data for YouTube, Facebook, Google Drive, and direct videos.
 */
export function getVideoEmbedData(input?: string, isAutoplay: boolean = false): VideoEmbedData {
  if (!input) {
    return {
      platform: 'unknown',
      embedUrl: '',
      directUrl: '',
      platformName: 'ভিডিও',
      platformLabel: 'ভিডিও',
      badgeClass: 'bg-zinc-700/50 text-zinc-300 border-zinc-600',
      icon: 'fa-solid fa-play',
      platformIcon: 'fa-solid fa-play',
      color: '#00d2ff',
      platformColor: '#00d2ff',
    };
  }

  const trimmed = input.trim();
  const platform = detectVideoPlatform(trimmed);

  if (platform === 'facebook') {
    const embedUrl = `https://www.facebook.com/plugins/video.php?height=314&href=${encodeURIComponent(trimmed)}&show_text=false&width=560&t=0`;
    return {
      platform: 'facebook',
      embedUrl,
      directUrl: trimmed,
      platformName: 'Facebook Video',
      platformLabel: 'Facebook Video',
      badgeClass: 'bg-blue-600/20 text-blue-300 border-blue-500/40',
      icon: 'fa-brands fa-facebook',
      platformIcon: 'fa-brands fa-facebook',
      color: '#1877f2',
      platformColor: '#1877f2',
    };
  }

  if (platform === 'drive') {
    const driveId = extractDriveId(trimmed);
    const embedUrl = driveId
      ? `https://drive.google.com/file/d/${driveId}/preview`
      : formatGoogleDriveEmbedUrl(trimmed);
    const directUrl = driveId
      ? `https://drive.google.com/file/d/${driveId}/view?usp=sharing`
      : trimmed;
    return {
      platform: 'drive',
      embedUrl,
      directUrl,
      platformName: 'Google Drive Video',
      platformLabel: 'Google Drive Video',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      icon: 'fa-brands fa-google-drive',
      platformIcon: 'fa-brands fa-google-drive',
      color: '#f59e0b',
      platformColor: '#f59e0b',
    };
  }

  if (platform === 'direct') {
    return {
      platform: 'direct',
      embedUrl: trimmed,
      directUrl: trimmed,
      platformName: 'Direct Video',
      platformLabel: 'Direct Video',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      icon: 'fa-solid fa-file-video',
      platformIcon: 'fa-solid fa-file-video',
      color: '#10b981',
      platformColor: '#10b981',
    };
  }

  // YouTube default
  const ytId = extractYoutubeId(trimmed);
  const embedUrl = `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=${isAutoplay ? 1 : 0}&playsinline=1&controls=1&enablejsapi=1&rel=0`;
  const directUrl = `https://youtu.be/${ytId}`;
  return {
    platform: 'youtube',
    embedUrl,
    directUrl,
    platformName: 'YouTube',
    platformLabel: 'YouTube',
    badgeClass: 'bg-red-500/20 text-red-300 border-red-500/40',
    icon: 'fa-brands fa-youtube',
    platformIcon: 'fa-brands fa-youtube',
    color: '#ff0000',
    platformColor: '#ff0000',
  };
}
