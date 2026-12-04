export { permittedOriginalUrl, permittedThumbnailUrl } from '../../originalLink.js'
import { permittedThumbnailUrl } from '../../originalLink.js'

export function originalContentLabel(platform, contentType) {
  if (platform === 'youtube') return 'Watch on YouTube';
  if (contentType === 'reel') return 'Watch original reel';
  if (contentType === 'video') return 'Watch original video';
  if (contentType === 'carousel') return 'View original carousel';
  if (contentType === 'image') return 'View original post';
  if (platform === 'instagram') return 'View original post';
  return '';
}

export function showsPlayOverlay(platform, contentType) {
  if (contentType === 'image' || contentType === 'carousel') return false;
  return contentType === 'reel' || contentType === 'video' || platform === 'youtube';
}

export function hashtagsFromCaption(caption) {
  if (typeof caption !== 'string' || !caption) return [];
  const found = caption.match(/#[\p{L}\p{N}_]+/gu) || [];
  const seen = new Set();
  const tags = [];
  for (const tag of found) {
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  return tags;
}

export function formatStoredCount(metric) {
  if (!metric || metric.value == null || Number.isNaN(Number(metric.value))) {
    if (metric?.availability === 'hidden') return 'Hidden';
    if (metric?.availability === 'unsupported') return 'Not available';
    if (metric?.availability === 'zero') return '0';
    return 'Not stored';
  }
  return new Intl.NumberFormat('en-US').format(metric.value);
}

export function formatDuration(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return '';
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remain = total % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(remain).padStart(2, '0')}`;
  return `${minutes}:${String(remain).padStart(2, '0')}`;
}

export function previewFrames(item) {
  const slides = (Array.isArray(item?.carouselThumbnails) ? item.carouselThumbnails : [])
    .map((entry) => (typeof entry === 'string' ? entry : entry?.url))
    .map((url) => permittedThumbnailUrl(url))
    .filter(Boolean);
  if ((item?.contentType === 'carousel' || item?.contentFormat === 'carousel') && slides.length) return slides;
  if (item?.thumbnail?.availability === 'expired') return [];
  const cover = permittedThumbnailUrl(item?.thumbnail?.url);
  return cover ? [cover] : [];
}

export function creatorLine(item) {
  const creators = Array.isArray(item?.creators) ? item.creators : [];
  if (creators.length) {
    return creators.map((creator) => {
      const name = creator?.displayName || '';
      const username = creator?.username ? `@${String(creator.username).replace(/^@+/, '')}` : '';
      return [name, username].filter(Boolean).join(' · ');
    }).filter(Boolean).join(', ');
  }
  const names = (item?.influencers || []).filter(Boolean);
  return names.join(', ');
}
