import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LuClapperboard, LuImage, LuImages, LuInstagram, LuYoutube } from 'react-icons/lu';
import OriginalLinkActions from '../../OriginalLink.jsx';
import { resolveThumbnail } from '../../originalLink.js';
import { formatLabel } from './constants';
import { formatDuration } from './originalContent';

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '–';
  return parts.slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

function FormatIcon({ format, platform }) {
  const Icon = format === 'carousel' ? LuImages : format === 'image' ? LuImage : platform === 'youtube' ? LuYoutube : LuClapperboard;
  return <Icon size={18} aria-hidden="true" />;
}

function PlatformMark({ platform }) {
  if (platform === 'youtube') return <LuYoutube size={14} aria-hidden="true" />;
  if (platform === 'instagram') return <LuInstagram size={14} aria-hidden="true" />;
  return null;
}

function platformName(platform) {
  if (platform === 'youtube') return 'YouTube';
  if (platform === 'instagram') return 'Instagram';
  return 'Platform not stored';
}

function metricCell(metric, label) {
  const availability = metric?.availability;
  const numeric = metric && metric.value != null && !Number.isNaN(Number(metric.value))
    && (availability === 'present' || availability === 'zero' || availability == null);
  if (!numeric) {
    const note = availability === 'hidden'
      ? 'Hidden'
      : availability === 'unsupported'
        ? 'Not available'
        : availability === 'expired'
          ? 'Expired'
          : 'Not stored';
    return { value: '—', label: note, title: note };
  }
  const full = new Intl.NumberFormat('en-US').format(metric.value);
  const amount = Number(metric.value);
  const compact = amount >= 10000
    ? `${(amount / 1000).toFixed(amount >= 100000 ? 0 : 1).replace(/\.0$/, '')}K`
    : full;
  return { value: compact, label, title: full };
}

function statusTone(status) {
  if (status === 'classified' || status === 'human_verified') return 'is-positive';
  if (status === 'insufficient_evidence' || status === 'metadata_only' || status === 'thin_metadata') return 'is-warning';
  if (status === 'review_required') return 'is-review';
  return 'is-neutral';
}

function CaptionBlock({ caption }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="ugc-discovery-captionbox">
      <p className={`ugc-discovery-caption${open ? ' is-open' : ''}`}>{caption}</p>
      <button
        type="button"
        className="ugc-discovery-captiontoggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        <span>{open ? 'Hide caption' : 'Full caption'}</span>
      </button>
    </div>
  );
}

export function DiscoveryMedia({ post }) {
  const src = resolveThumbnail(post.thumbnail);
  const [broken, setBroken] = useState('');
  const visible = Boolean(src) && broken !== src;
  const expired = post.thumbnail?.availability === 'expired';
  const format = formatLabel(post.format);
  const duration = post.durationSeconds != null ? formatDuration(post.durationSeconds) : '';
  return (
    <div className="ugc-discovery-media">
      {visible ? (
        <img
          src={src}
          alt=""
          onError={() => setBroken(src)}
        />
      ) : (
        <div className="ugc-discovery-fallback">
          <FormatIcon format={post.format} platform={post.platform} />
          <strong>{format}</strong>
          <span>{expired ? 'Stored preview expired' : 'Preview unavailable'}</span>
        </div>
      )}
      <span className="ugc-discovery-chip">{format}</span>
      {duration && (post.format === 'video' || post.platform === 'youtube') ? (
        <span className="ugc-discovery-chip is-duration">{duration}</span>
      ) : null}
    </div>
  );
}

export default function DiscoveryContentCard({ post }) {
  const likes = metricCell(post.likes, 'Likes');
  const comments = metricCell(post.comments, 'Comments');
  const views = metricCell(post.views, 'Views');
  const caption = String(post.caption || '').replace(/\s+/g, ' ').trim();
  const showCaption = caption && caption !== post.title;
  const identity = [platformName(post.platform)];
  if (post.handle) identity.push(post.handle);
  if (post.publishedLabel) identity.push(post.publishedLabel);
  else identity.push('Date not stored');
  const youtube = post.platform === 'youtube' && Array.isArray(post.tags);
  const nativeDetails = youtube
    ? [['Tags', post.tags], ['Topics', post.topics]].filter(([, values]) => values.length)
    : [];

  return (
    <article className="ugc-discovery-card" aria-label={post.title}>
      <DiscoveryMedia post={post} />
      <div className="ugc-discovery-content">
        <div className="ugc-discovery-creator">
          <span className="ugc-discovery-avatar" aria-hidden="true">{initials(post.creatorName)}</span>
          <div>
            {post.creatorId ? (
              <Link className="ugc-discovery-name" to={`/ugc/admin/creators/${post.creatorId}`}>{post.creatorName}</Link>
            ) : (
              <p className="ugc-discovery-name">{post.creatorName}</p>
            )}
            <p className="ugc-discovery-identity">
              <PlatformMark platform={post.platform} />
              <span>{identity.join(' · ')}</span>
            </p>
          </div>
        </div>
        <h3 className="ugc-discovery-title">{post.title}</h3>
        {post.titleSource === 'classification' ? (
          <p className="ugc-discovery-source">Stored classification title, not the original provider title.</p>
        ) : null}
        {showCaption ? <CaptionBlock caption={caption} /> : null}
        <div className="ugc-discovery-metrics" aria-label="Observed content metrics">
          {[['Likes', likes], ['Comments', comments], ['Views', views]].map(([name, cell]) => (
            <div className="ugc-discovery-metric" key={name} aria-label={`${name}, ${cell.title}`}>
              <strong title={cell.title}>{cell.value}</strong>
              <span>{cell.label}</span>
            </div>
          ))}
        </div>
        <p className="ugc-discovery-observed">
          {post.observedLabel ? `Observed ${post.observedLabel}. Not a live count.` : 'Observed content metrics. Not a live count.'}
        </p>
      </div>
      <div className={`ugc-discovery-intel${post.assigned ? ' is-assigned' : ''}`}>
        <div className="ugc-discovery-intel-head">
          <p className="ugc-discovery-kicker">Genre <span>intelligence</span></p>
          <p className={`ugc-discovery-status ${youtube ? (post.assigned ? 'is-positive' : 'is-neutral') : statusTone(post.status)}`}>
            <span aria-hidden="true" />
            {youtube ? 'Official category' : post.statusLabel}
          </p>
        </div>
        <div className="ugc-discovery-taxonomy">
          <p className="ugc-discovery-genre">{post.genreLabel}</p>
          {post.subgenreLabel ? (
            <p className="ugc-discovery-subgenre">
              <span>Subgenre</span>
              <strong>{post.subgenreLabel}</strong>
            </p>
          ) : null}
          {youtube ? (
            <p className="ugc-discovery-subgenre">
              <span>Genre source</span>
              <strong>YouTube</strong>
            </p>
          ) : null}
        </div>
        <dl>
          <div>
            <dt>Format</dt>
            <dd>{formatLabel(post.format)}</dd>
          </div>
          {youtube ? null : (
            <div>
              <dt>Classification evidence</dt>
              <dd>
                {post.contentId ? (
                  <Link to={`/ugc/admin/content/${post.contentId}`}>Inspect details</Link>
                ) : (
                  'Not in this response'
                )}
              </dd>
            </div>
          )}
        </dl>
        {nativeDetails.length ? (
          <details className="ugc-discovery-native">
            <summary>{nativeDetails.map(([name]) => name).join(' and ')}</summary>
            {nativeDetails.map(([name, values]) => (
              <p key={name}><strong>{name}:</strong> {values.join(', ')}</p>
            ))}
          </details>
        ) : null}
        {post.evidenceNote ? <p className="ugc-discovery-limit">{post.evidenceNote}</p> : null}
        <div className="ugc-discovery-actions">
          <OriginalLinkActions
            variant="pills"
            prominent
            permalink={post.permalink}
            platform={post.platform}
            format={post.format}
            label={youtube ? 'Watch video' : undefined}
          />
        </div>
      </div>
    </article>
  );
}

export function DiscoverySkeleton() {
  return (
    <div className="ugc-discovery-card is-skeleton" aria-hidden="true">
      <div className="ugc-discovery-media" />
      <div className="ugc-discovery-content">
        <span />
        <span />
        <span />
      </div>
      <div className="ugc-discovery-intel">
        <span />
        <span />
      </div>
    </div>
  );
}
