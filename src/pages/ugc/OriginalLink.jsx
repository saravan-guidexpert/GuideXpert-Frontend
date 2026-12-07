import { useEffect, useState } from 'react';
import { LuCheck, LuCopy, LuExternalLink } from 'react-icons/lu';
import {
  ORIGINAL_LINK_UNAVAILABLE,
  originalLinkLabel,
  resolveOriginalLink,
  resolveThumbnail,
} from './originalLink.js';
import './originalLink.css';

function useCopyLink(href) {
  // The result belongs to the link it was made for, so a new link starts idle.
  const [result, setResult] = useState({ href: '', state: 'idle' });
  const state = result.href === href ? result.state : 'idle';

  useEffect(() => {
    if (state !== 'copied') return undefined;
    const timer = window.setTimeout(() => setResult({ href, state: 'idle' }), 2000);
    return () => window.clearTimeout(timer);
  }, [href, state]);

  async function copy(event) {
    event?.stopPropagation?.();
    if (!href) return;
    try {
      await navigator.clipboard.writeText(href);
      setResult({ href, state: 'copied' });
    } catch {
      setResult({ href, state: 'failed' });
    }
  }

  return { copy, state };
}

function stop(event) {
  event.stopPropagation();
}

/**
 * Opens the stored permalink of one content item in a new tab and copies it.
 * It only reads the link that came with the content. It never contacts a
 * provider, downloads media, or starts transcription, classification,
 * comparison or any spend.
 *
 * variant "pills" (default): link and copy buttons.
 * variant "menu": plain items for an existing dropdown menu.
 * variant "text": inline links for compact, text-only lists.
 */
export default function OriginalLinkActions({
  permalink,
  platform,
  format,
  variant = 'pills',
  prominent = false,
  label: labelOverride,
  className = '',
}) {
  const href = resolveOriginalLink(permalink);
  const label = labelOverride || originalLinkLabel(platform, format);
  const { copy, state } = useCopyLink(href);
  const copyText = state === 'copied' ? 'Link copied' : 'Copy original link';

  if (!href) {
    if (variant === 'menu') return <span className="ugc-orig-menu-note">{ORIGINAL_LINK_UNAVAILABLE}</span>;
    return <span className={`ugc-orig-unavailable ${className}`.trim()}>{ORIGINAL_LINK_UNAVAILABLE}</span>;
  }

  const anchor = (
    <a
      className={variant === 'pills' ? `ugc-orig-link${prominent ? ' is-prominent' : ''}` : undefined}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label}, opens in a new tab`}
      onClick={stop}
    >
      <span>{label}</span>
      <LuExternalLink size={13} aria-hidden="true" />
    </a>
  );

  if (variant === 'menu') {
    return (
      <>
        {anchor}
        <button type="button" onClick={copy}>{copyText}</button>
        {state === 'failed' ? <span className="ugc-orig-menu-note" role="status">Could not copy the link.</span> : null}
      </>
    );
  }

  if (variant === 'text') {
    return (
      <span className={`ugc-orig-text ${className}`.trim()}>
        {anchor}
        <button type="button" onClick={copy} data-state={state} aria-label={copyText} title={copyText}>
          {state === 'copied' ? <LuCheck size={12} aria-hidden="true" /> : <LuCopy size={12} aria-hidden="true" />}
          <span aria-hidden="true">{state === 'copied' ? 'Copied' : 'Copy link'}</span>
        </button>
        {state === 'failed' ? <span className="ugc-orig-text-error" role="status">Could not copy the link.</span> : null}
      </span>
    );
  }

  return (
    <span className={`ugc-orig ${className}`.trim()}>
      {anchor}
      <button
        type="button"
        className="ugc-orig-copy"
        onClick={copy}
        aria-label="Copy original link"
        title="Copy original link"
      >
        {state === 'copied' ? <LuCheck size={14} aria-hidden="true" /> : <LuCopy size={14} aria-hidden="true" />}
        <span>{state === 'copied' ? 'Link copied' : 'Copy link'}</span>
      </button>
      <span className="ugc-orig-status" role="status" aria-live="polite">
        {state === 'failed' ? 'Could not copy the link.' : ''}
      </span>
    </span>
  );
}

/**
 * A stored thumbnail or cover, with an honest placeholder when it is missing,
 * expired or fails to load. The thumbnail is never fetched by this app.
 */
export function OriginalThumb({ thumbnail, platform, format, size = 'md', className = '' }) {
  const src = resolveThumbnail(thumbnail);
  const [broken, setBroken] = useState('');
  const showImage = Boolean(src) && broken !== src;
  const expired = thumbnail && typeof thumbnail === 'object' && thumbnail.availability === 'expired';
  const note = expired ? 'Thumbnail expired' : (src && !showImage ? 'Thumbnail unavailable' : 'No thumbnail');
  return (
    <span className={`ugc-orig-thumb is-${size} ${className}`.trim()}>
      {showImage ? (
        <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(src)} />
      ) : (
        <span className="ugc-orig-thumb-fallback" title={note}>
          <b>{format ? String(format).charAt(0).toUpperCase() + String(format).slice(1) : (platform === 'youtube' ? 'Video' : 'Post')}</b>
          <em>{note}</em>
        </span>
      )}
    </span>
  );
}
