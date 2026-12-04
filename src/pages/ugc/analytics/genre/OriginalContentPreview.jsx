import { useEffect, useState } from 'react';
import { contentIdentity, formatGlyph, formatLabel, shortDate } from './constants';
import {
  creatorLine,
  formatDuration,
  formatStoredCount,
  hashtagsFromCaption,
  originalContentLabel,
  permittedOriginalUrl,
  previewFrames,
  showsPlayOverlay,
} from './originalContent';

function PlayIcon() {
  return (
    <span className="ugc-genre-play" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="18" height="18" focusable="false">
        <path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor" />
      </svg>
    </span>
  );
}

export default function OriginalContentPreview({ item }) {
  const href = permittedOriginalUrl(item?.permalink);
  const label = href ? originalContentLabel(item?.platform, item?.contentType || item?.contentFormat) : '';
  const frames = previewFrames(item);
  const play = showsPlayOverlay(item?.platform, item?.contentType || item?.contentFormat);
  const wide = item?.platform === 'youtube';
  const [index, setIndex] = useState(0);
  const [broken, setBroken] = useState({});
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const frame = frames[index] || '';
  const frameBroken = Boolean(frame && broken[frame]);
  const expired = item?.thumbnail?.availability === 'expired';
  const hashtags = (item?.hashtags || []).length ? item.hashtags : hashtagsFromCaption(item?.caption);
  const duration = formatDuration(item?.durationSeconds);
  const posted = shortDate(item?.publishedAt);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copyLink() {
    if (!href) return;
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  }

  function showFrame(next) {
    if (!frames.length) return;
    const bounded = (next + frames.length) % frames.length;
    setIndex(bounded);
  }

  const fallbackCopy = expired
    ? 'Stored thumbnail expired'
    : 'No thumbnail is stored';

  const media = frame && !frameBroken ? (
    <img
      src={frame}
      alt=""
      onError={() => setBroken((current) => ({ ...current, [frame]: true }))}
    />
  ) : (
    <span className="ugc-genre-original-fallback">
      <strong>{formatGlyph(item)}</strong>
      <em>{frameBroken ? 'Thumbnail unavailable' : fallbackCopy}</em>
    </span>
  );

  return (
    <section className="ugc-genre-original" aria-label="Original content">
      <div className={`ugc-genre-original-stage${wide ? ' is-wide' : ''}`}>
        {href ? (
          <a
            className="ugc-genre-original-frame"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${label}, thumbnail`}
          >
            {media}
            {play && frame && !frameBroken ? <PlayIcon /> : null}
          </a>
        ) : (
          <div className="ugc-genre-original-frame" aria-hidden={frame && !frameBroken ? undefined : 'true'}>
            {media}
          </div>
        )}
        {frames.length > 1 ? (
          <div className="ugc-genre-original-nav">
            <button type="button" onClick={() => showFrame(index - 1)} aria-label="Previous slide">
              Previous
            </button>
            <p>Slide {index + 1} of {frames.length}</p>
            <button type="button" onClick={() => showFrame(index + 1)} aria-label="Next slide">
              Next
            </button>
          </div>
        ) : null}
      </div>

      <div className="ugc-genre-original-copy">
        <p className="ugc-genre-eyebrow">Original content</p>
        <h3 className="ugc-genre-content-title">{contentIdentity(item)}</h3>
        <p>{creatorLine(item) || 'Creator not stored'}</p>
        <dl className="ugc-genre-original-facts">
          <div>
            <dt>Platform</dt>
            <dd>{item?.platform === 'youtube' ? 'YouTube' : item?.platform === 'instagram' ? 'Instagram' : 'Platform unknown'}</dd>
          </div>
          <div>
            <dt>Type</dt>
            <dd>{formatLabel(item?.contentType || item?.contentFormat)}</dd>
          </div>
          <div>
            <dt>Posted</dt>
            <dd>{posted || 'Not stored'}</dd>
          </div>
          <div>
            <dt>Duration</dt>
            <dd>{duration || 'Not stored'}</dd>
          </div>
        </dl>
        <ul className="ugc-genre-original-metrics">
          <li><strong>{formatStoredCount(item?.likes)}</strong><span>Likes</span></li>
          <li><strong>{formatStoredCount(item?.comments)}</strong><span>Comments</span></li>
          <li><strong>{formatStoredCount(item?.views)}</strong><span>Views</span></li>
        </ul>
        <div className="ugc-genre-original-actions">
          {href ? (
            <a className="ugc-genre-btn is-primary" href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          ) : (
            <p>No permitted original-post link is stored.</p>
          )}
          <button type="button" className="ugc-genre-btn" onClick={copyLink} disabled={!href}>
            {copied ? 'Link copied' : 'Copy link'}
          </button>
        </div>
        {copyFailed ? <p className="ugc-genre-feedback is-error" role="status">Could not copy the link.</p> : null}
      </div>

      <div className="ugc-genre-original-text">
        <h3>Original caption</h3>
        {item?.caption ? <p>{item.caption}</p> : <p className="ugc-genre-meta">No caption is stored.</p>}
        <h3>Original hashtags</h3>
        {hashtags.length ? (
          <ul className="ugc-genre-original-tags">
            {hashtags.map((tag) => <li key={tag}>{tag}</li>)}
          </ul>
        ) : (
          <p className="ugc-genre-meta">No hashtags are stored.</p>
        )}
      </div>
    </section>
  );
}
