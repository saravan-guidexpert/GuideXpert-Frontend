import { useEffect, useState } from 'react';
import { contentIdentity, formatGlyph, formatLabel, shortDate } from './constants';
import {
  creatorLine,
  formatDuration,
  formatStoredCount,
  originalContentLabel,
  permittedOriginalUrl,
  previewFrames,
  showsPlayOverlay,
} from './originalContent';

const MIN_RATIO = 0.66;
const MAX_RATIO = 1.78;

function PlayIcon() {
  return (
    <span className="ugc-genre-play" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="18" height="18" focusable="false">
        <path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor" />
      </svg>
    </span>
  );
}

function platformName(platform) {
  if (platform === 'youtube') return 'YouTube';
  if (platform === 'instagram') return 'Instagram';
  return 'Platform unknown';
}

/**
 * The selected post as a social-style preview: the stored thumbnail keeps its
 * natural aspect ratio on the left, identity, stored counts and the original
 * link sit on the right. `children` renders inside the right column so the
 * stored classification summary can sit under the identity without a second
 * nested card.
 */
export default function OriginalContentPreview({ item, children }) {
  const href = permittedOriginalUrl(item?.permalink);
  const label = href ? originalContentLabel(item?.platform, item?.contentType || item?.contentFormat) : '';
  const frames = previewFrames(item);
  const play = showsPlayOverlay(item?.platform, item?.contentType || item?.contentFormat);
  const [index, setIndex] = useState(0);
  const [broken, setBroken] = useState({});
  const [ratios, setRatios] = useState({});
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const frame = frames[index] || '';
  const frameBroken = Boolean(frame && broken[frame]);
  const expired = item?.thumbnail?.availability === 'expired';
  const duration = formatDuration(item?.durationSeconds);
  const posted = shortDate(item?.publishedAt);
  const measured = frame ? ratios[frame] : null;
  const fallbackRatio = item?.platform === 'youtube' ? 16 / 9 : 4 / 5;
  const ratio = Math.min(MAX_RATIO, Math.max(MIN_RATIO, measured || fallbackRatio));
  const wide = ratio > 1.15;
  const format = item?.contentType || item?.contentFormat;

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
    setIndex((next + frames.length) % frames.length);
  }

  const fallbackCopy = expired ? 'Stored thumbnail expired' : 'No thumbnail is stored';

  const media = frame && !frameBroken ? (
    <img
      src={frame}
      alt=""
      onLoad={(event) => {
        const { naturalWidth, naturalHeight } = event.currentTarget;
        if (naturalWidth && naturalHeight) {
          setRatios((current) => (current[frame] ? current : { ...current, [frame]: naturalWidth / naturalHeight }));
        }
      }}
      onError={() => setBroken((current) => ({ ...current, [frame]: true }))}
    />
  ) : (
    <span className="ugc-genre-original-fallback">
      <strong>{formatGlyph(item)}</strong>
      <em>{frameBroken ? 'Thumbnail unavailable' : fallbackCopy}</em>
    </span>
  );

  return (
    <section className={`ugc-review-case${wide ? ' is-wide' : ''}`} aria-label="Original content">
      <div className="ugc-review-media">
        {href ? (
          <a
            className="ugc-review-frame"
            style={{ '--ratio': ratio }}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${label}, thumbnail`}
          >
            {media}
            {play && frame && !frameBroken ? <PlayIcon /> : null}
          </a>
        ) : (
          <div className="ugc-review-frame" style={{ '--ratio': ratio }} aria-hidden={frame && !frameBroken ? undefined : 'true'}>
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

      <div className="ugc-review-facts">
        <p className="ugc-review-kicker">{platformName(item?.platform)} · {formatLabel(format)}</p>
        <h3 className="ugc-review-title">{contentIdentity(item)}</h3>
        <p className="ugc-review-creator">{creatorLine(item) || 'Creator not stored'}</p>
        <p className="ugc-review-posted">
          <span>Posted {posted || 'date not stored'}</span>
          {duration ? <span>{duration}</span> : null}
        </p>

        <dl className="ugc-review-stats" aria-label="Stored observations">
          <div><dt>Likes</dt><dd>{formatStoredCount(item?.likes)}</dd></div>
          <div><dt>Comments</dt><dd>{formatStoredCount(item?.comments)}</dd></div>
          <div><dt>Views</dt><dd>{formatStoredCount(item?.views)}</dd></div>
        </dl>
        <p className="ugc-review-hint">Counts are stored observations, not live platform numbers.</p>

        <div className="ugc-review-links">
          {href ? (
            <a className="ugc-genre-btn is-primary" href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          ) : (
            <p className="ugc-review-hint">No permitted original-post link is stored.</p>
          )}
          <button type="button" className="ugc-genre-btn" onClick={copyLink} disabled={!href}>
            {copied ? 'Link copied' : 'Copy link'}
          </button>
        </div>
        {copyFailed ? <p className="ugc-genre-feedback is-error" role="status">Could not copy the link.</p> : null}

        {children}
      </div>
    </section>
  );
}
