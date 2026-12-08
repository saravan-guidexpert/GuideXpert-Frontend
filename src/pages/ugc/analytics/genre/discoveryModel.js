import { formatLabel, shortDate, stateLabel } from './constants';

// Stored taxonomy values can arrive as ids ("exam_preparation"). Show them as words.
function readableTaxon(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (/[\s]/.test(raw) && raw !== raw.toLowerCase()) return raw;
  const words = raw.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  return words.replace(/(^|\s)([a-z])/g, (_, space, letter) => `${space}${letter.toUpperCase()}`);
}

// YouTube cards read stored provider metadata only, never AI classification fields.
function youtubePost(source, account) {
  const video = source.youtube;
  const published = video.publishedAt ? shortDate(video.publishedAt) : '';
  return {
    key: `${account?.accountId || 'sample'}-${source.contentId}`,
    contentId: source.contentId,
    platform: 'youtube',
    format: source.format,
    permalink: source.permalink,
    thumbnail: video.thumbnail || null,
    durationSeconds: video.durationSeconds,
    creatorName: video.creatorName || account?.displayName || 'Creator name not stored',
    creatorId: video.creatorId || account?.creatorId || '',
    handle: video.handle ? `@${String(video.handle).replace(/^@+/, '')}` : '',
    publishedLabel: published,
    observedLabel: video.observedAt ? shortDate(video.observedAt) : '',
    title: video.title || 'Title unavailable',
    titleSource: 'stored',
    caption: '',
    likes: video.likes,
    comments: video.comments,
    views: video.views,
    genreLabel: video.category || 'Category unavailable',
    assigned: Boolean(video.category),
    tags: video.tags || [],
    topics: video.topics || [],
  };
}

export function discoveryPostFromSources({ source, account, stored, workspaceRow, taxonomy }) {
  if (source?.youtube) return youtubePost(source, account);
  const contentId = source?.contentId || source?.id || workspaceRow?.id || '';
  const format = source?.format && source.format !== 'unknown'
    ? source.format
    : (stored?.contentType || stored?.contentFormat || workspaceRow?.format || '');
  const platform = source?.platform || stored?.platform || workspaceRow?.platform || account?.platform || '';
  const owner = (stored?.creators || []).find((row) => account?.creatorId && String(row.creatorId) === String(account.creatorId))
    || ((stored?.creators || []).length === 1 ? stored.creators[0] : null);
  const handle = owner?.username ? `@${String(owner.username).replace(/^@+/, '')}` : '';
  const creatorName = account?.displayName || owner?.displayName || 'Creator name not stored';
  const caption = typeof stored?.caption === 'string' ? stored.caption.trim() : '';
  const classificationTitle = typeof stored?.contentTitle === 'string' ? stored.contentTitle.trim() : '';
  const workspaceLabel = workspaceRow?.label && !/^[a-f0-9]{24}$/i.test(workspaceRow.label) ? workspaceRow.label : '';
  let title = classificationTitle || workspaceLabel || '';
  let titleSource = classificationTitle ? 'classification' : 'stored';
  if (!title && caption) {
    title = caption;
    titleSource = 'caption';
  }
  if (!title) {
    const when = stored?.publishedAt ? shortDate(stored.publishedAt) : '';
    title = [format ? formatLabel(format) : '', when].filter(Boolean).join(' · ') || 'Untitled content';
    titleSource = 'fallback';
  }
  const genreId = stored?.primaryGenre || workspaceRow?.primaryGenre || '';
  const known = (taxonomy || []).find((row) => row.id === genreId);
  const assigned = Boolean(genreId) && genreId !== 'unclassified';
  const status = stored?.state || (assigned ? 'classified' : 'unclassified');
  const missing = Array.isArray(stored?.missingEvidence) ? stored.missingEvidence.filter(Boolean) : [];
  let evidenceNote = '';
  if (stored?.evidenceMode === 'metadata_only' || stored?.evidenceLevel === 'metadata_only') {
    evidenceNote = 'Metadata only. A stored preview was not analyzed as image evidence.';
  } else if (missing.length) {
    evidenceNote = 'Some stored evidence is missing. A preview is not analyzed image evidence.';
  } else if (!stored && !assigned) {
    evidenceNote = 'Classification evidence is not in this response.';
  }
  return {
    key: `${account?.accountId || 'sample'}-${contentId || title}`,
    contentId,
    platform,
    format,
    permalink: source?.permalink || workspaceRow?.permalink || stored?.permalink || null,
    thumbnail: stored?.thumbnail || null,
    durationSeconds: stored?.durationAvailability === 'present' ? stored.durationSeconds : null,
    creatorName,
    creatorId: account?.creatorId || owner?.creatorId || '',
    handle,
    publishedLabel: stored?.publishedAt ? shortDate(stored.publishedAt) : '',
    observedLabel: stored?.observedAt ? shortDate(stored.observedAt) : '',
    title,
    titleSource,
    caption,
    likes: stored?.likes || null,
    comments: stored?.comments || null,
    views: stored?.views || null,
    genreLabel: assigned ? (known?.name || genreId) : 'Unclassified',
    assigned,
    // The finer topic inside the primary genre. Falls back to the detailed genre when no subgenre is stored.
    subgenreLabel: assigned ? readableTaxon(stored?.subgenre || stored?.detailedGenre) : '',
    status,
    statusLabel: stored?.state ? stateLabel(stored.state) : (assigned ? 'Stored classification' : 'Unclassified'),
    evidenceNote,
  };
}
