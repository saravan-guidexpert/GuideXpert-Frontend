import { useState } from 'react';
import {
  LuClapperboard,
  LuExternalLink,
  LuImage,
  LuImages,
  LuPlay,
  LuSparkles,
  LuVideo,
} from 'react-icons/lu';
import OriginalLinkActions from '../../OriginalLink.jsx';
import { resolveOriginalLink, resolveThumbnail } from '../../originalLink.js';
import { InstagramLogo, YouTubeLogo } from '../../workspace/platformLogos';
import { formatTimestamp } from '../format';
import {
  engagementModel,
  formatLabel,
  heroLabels,
  metricModel,
  ownershipEvidenceCopy,
  platformLabel,
  profileInfo,
  relationshipLabel,
  shortId,
  titleModel,
  titleSourceCopy,
} from './contentModel';

const PORTRAIT = 9 / 16;
const MIN_RATIO = 0.5;
const MAX_RATIO = 1.91;

function defaultRatio(content) {
  if (content.format === 'reel') return PORTRAIT;
  if (content.platform === 'youtube') return 16 / 9;
  return 4 / 5;
}

function FormatIcon({ format, size = 13 }) {
  if (format === 'reel') return <LuClapperboard size={size} aria-hidden="true" />;
  if (format === 'carousel') return <LuImages size={size} aria-hidden="true" />;
  if (format === 'image') return <LuImage size={size} aria-hidden="true" />;
  return <LuVideo size={size} aria-hidden="true" />;
}

export function PlatformMark({ platform, size = 14 }) {
  if (platform === 'youtube') return <YouTubeLogo size={size} />;
  if (platform === 'instagram') return <InstagramLogo size={size} />;
  return null;
}

/**
 * The stored cover. It keeps its own proportions, is never stretched, and is
 * never fetched or recovered by this page. A video is not played here, so the
 * overlay says plainly that the original opens on the platform.
 */
export function MediaPreview({ content }) {
  const src = resolveThumbnail(content.thumbnail);
  const href = resolveOriginalLink(content.permalink);
  const [broken, setBroken] = useState('');
  const [loaded, setLoaded] = useState({ src: '', ratio: null });
  const showImage = Boolean(src) && broken !== src;
  const expired = content.thumbnail?.availability === 'expired';
  const ratio = loaded.src === src && loaded.ratio ? loaded.ratio : defaultRatio(content);
  const isVideo = content.format === 'reel' || content.format === 'video' || content.platform === 'youtube';
  const formatName = formatLabel(content.format);
  const platform = platformLabel(content.platform);

  const frame = showImage ? (
    <>
      <img
        src={src}
        alt={`Stored preview of the ${platform} ${formatName.toLowerCase()}`}
        loading="eager"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          if (naturalWidth > 0 && naturalHeight > 0) {
            const natural = naturalWidth / naturalHeight;
            setLoaded({ src, ratio: Math.min(MAX_RATIO, Math.max(MIN_RATIO, natural)) });
          }
        }}
        onError={() => setBroken(src)}
      />
      <span className="cx-media-badge">
        <FormatIcon format={content.format} />
        {formatName}
      </span>
      {href ? (
        <span className="cx-media-open">
          {isVideo ? <LuPlay size={12} aria-hidden="true" /> : <LuExternalLink size={12} aria-hidden="true" />}
          {isVideo ? `Watch on ${platform}` : `View on ${platform}`}
        </span>
      ) : null}
    </>
  ) : (
    <span className="cx-media-empty">
      <FormatIcon format={content.format} size={20} />
      <b>{formatName}</b>
      <em>{expired ? 'Stored preview expired' : (src ? 'Preview could not be loaded' : 'No stored preview')}</em>
    </span>
  );

  const style = showImage ? { aspectRatio: String(ratio) } : undefined;
  if (href) {
    return (
      <a
        className={`cx-media${showImage ? '' : ' is-empty'}`}
        style={style}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={-1}
        aria-hidden="true"
      >
        {frame}
      </a>
    );
  }
  return <div className={`cx-media${showImage ? '' : ' is-empty'}`} style={style}>{frame}</div>;
}

function Metric({ label, model, title, note }) {
  const exact = model.state === 'value' ? model.exact : null;
  const detail = note ?? (model.state === 'value' ? (model.abbreviated ? `${model.exact} exact` : null) : model.note);
  return (
    <li className="cx-metric" title={title || (model.abbreviated ? model.exact : undefined)}>
      <span className="cx-metric-label">{label}</span>
      <strong className={`cx-metric-value${model.state === 'value' ? '' : ' is-quiet'}`}>
        <span aria-hidden={exact ? 'true' : undefined}>{model.text}</span>
        {exact ? <span className="ugc-sr">{exact}</span> : null}
      </strong>
      {detail ? <em className="cx-metric-note">{detail}</em> : null}
    </li>
  );
}

export function PerformanceStrip({ content, detail, timezone }) {
  const engagement = engagementModel(detail);
  const plays = metricModel(content.plays);
  return (
    <div className="cx-performance" aria-label="Content performance">
      <ul className="cx-metrics">
        <Metric label="Likes" model={metricModel(content.likes)} />
        <Metric label="Comments" model={metricModel(content.comments)} />
        <Metric label="Views" model={metricModel(content.views)} />
        <Metric
          label="Engagement"
          model={engagement}
          title={engagement.formula || undefined}
          note={engagement.state === 'value' ? 'View-based: likes + comments \u00f7 views' : engagement.note}
        />
      </ul>
      <p className="cx-performance-foot">
        {plays.state === 'value' ? (
          <span className="cx-inline-metric" title={plays.exact}>
            Plays <b>{plays.text}</b>
          </span>
        ) : null}
        <span>
          Stored observation from {content.observedAt ? formatTimestamp(content.observedAt, timezone) : 'an unrecorded time'}. Not a live provider count.
        </span>
      </p>
    </div>
  );
}

function when(value, timezone) {
  if (!value) return 'Not stored';
  const text = formatTimestamp(value, timezone);
  return text === 'No observation' ? 'Not stored' : text;
}

export default function ContentHero({ detail, timezone }) {
  const { content, classification, account } = detail;
  const title = titleModel(content, classification);
  const labels = heroLabels(classification);
  const profile = profileInfo(account);
  const ownershipText = ownershipEvidenceCopy(content.relationshipEvidence);
  const accountPlatform = platformLabel(account?.platform || content.platform);
  const accountRef = profile?.handle || `Account ${shortId(account?.id)}`;

  return (
    <section className="cx-panel cx-hero" aria-label="Content overview">
      <div className="cx-hero-media">
        <MediaPreview content={content} />
      </div>

      <div className="cx-hero-body">
        <p className="cx-eyebrow">
          <PlatformMark platform={content.platform} />
          <span>{platformLabel(content.platform)}</span>
          <i aria-hidden="true">{'\u00b7'}</i>
          <span>{formatLabel(content.format)}</span>
          <i aria-hidden="true">{'\u00b7'}</i>
          <span>{relationshipLabel(content.relationship)}</span>
        </p>

        <h2 className="cx-title">{title.text}</h2>
        <p className={`cx-title-source${title.source === 'ai' ? ' is-ai' : ''}`}>
          {title.source === 'ai' ? <LuSparkles size={12} aria-hidden="true" /> : null}
          {titleSourceCopy(title)}
        </p>

        {labels.length ? (
          <ul className="cx-labels" aria-label="Classification labels">
            {labels.map((label) => (
              <li key={label.key} className={`cx-label is-${label.tone}`} title={label.hint}>
                <span className="ugc-sr">{label.hint}: </span>
                {label.text}
              </li>
            ))}
          </ul>
        ) : (
          <ul className="cx-labels" aria-label="Classification labels">
            <li className="cx-label is-neutral">Not classified</li>
          </ul>
        )}

        <PerformanceStrip content={content} detail={detail} timezone={timezone} />

        <dl className="cx-facts">
          <div>
            <dt>Published</dt>
            <dd>{when(content.publishedAt, timezone)}</dd>
          </div>
          <div>
            <dt>Last observed</dt>
            <dd>{when(content.observedAt, timezone)}</dd>
          </div>
          <div>
            <dt>Ownership</dt>
            <dd>
              {relationshipLabel(content.relationship)}
              <span className="cx-facts-note">{ownershipText}</span>
            </dd>
          </div>
          <div>
            <dt>Account</dt>
            <dd>
              {accountPlatform} {'\u00b7'} <span className="cx-nowrap">{accountRef}</span>
              {account?.identityStatus ? <span className="cx-facts-note">Identity {String(account.identityStatus).replace(/_/g, ' ')}</span> : null}
            </dd>
          </div>
        </dl>

        <div className="cx-actions" aria-label="Original content">
          <OriginalLinkActions permalink={content.permalink} platform={content.platform} format={content.format} prominent />
        </div>
      </div>
    </section>
  );
}
