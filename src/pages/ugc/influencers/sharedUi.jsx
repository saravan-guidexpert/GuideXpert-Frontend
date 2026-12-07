import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LuBadgeCheck, LuEllipsis, LuInstagram, LuX, LuYoutube } from 'react-icons/lu';
import { cadenceLabel, TRACKING_LABELS, when } from './constants';
import { avatarHue, initials } from './workspaceModel';

export function Portrait({ src, name, seed, verified = false }) {
  const [failed, setFailed] = useState(false);
  const face = src && !failed
    ? <img className="ugc-inf-photo" src={src} alt="" onError={() => setFailed(true)} />
    : <span className="ugc-avatar" style={{ '--hue': avatarHue(seed || name) }} aria-hidden="true">{initials(name)}</span>;
  return (
    <span className="ugc-inf-who">
      {face}
      {verified ? <LuBadgeCheck className="ugc-inf-vbadge" size={15} aria-hidden="true" /> : null}
    </span>
  );
}

export function PlatformGlyph({ platform, size = 14 }) {
  if (platform === 'youtube') return <LuYoutube size={size} aria-hidden="true" />;
  if (platform === 'instagram') return <LuInstagram size={size} aria-hidden="true" />;
  return null;
}

export function ActionMenu({ name, busy = false, meta = null, children }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function onPointer(event) {
      if (menuRef.current?.contains(event.target) || buttonRef.current?.contains(event.target)) return;
      setOpen(false);
    }
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('click', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const first = menuRef.current?.querySelector('a, button:not([disabled])');
    first?.focus();
    return undefined;
  }, [open]);

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = buttonRef.current.getBoundingClientRect();
    const top = Math.min(rect.bottom + 6, Math.max(16, window.innerHeight - 320));
    setPosition({ top, right: Math.max(8, window.innerWidth - rect.right) });
    setOpen(true);
  }

  function onMenuKey(event) {
    const items = [...event.currentTarget.querySelectorAll('a, button')];
    const index = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = event.key === 'ArrowDown' ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
      items[next]?.focus();
    }
    if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    }
    if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  }

  const menu = open ? (
    <div className="ugc-inf-popover" ref={menuRef} style={position || undefined}>
      {meta ? (
        <div className="ugc-inf-popover-meta">
          <p><span>Tracking</span><b>{TRACKING_LABELS[meta.automaticSynchronization] || meta.automaticSynchronization || 'Unavailable'}</b></p>
          <p><span>Schedule</span><b>{meta.platform === 'youtube' ? 'Restricted' : cadenceLabel(meta.cadence)}</b></p>
          <p><span>Last success</span><b>{when(meta.lastSuccessfulSynchronization)}</b></p>
          <p><span>Next eligible</span><b>{meta.platform === 'youtube' ? 'Restricted' : when(meta.nextEligibleSynchronization)}</b></p>
          {meta.status === 'archived' ? <p className="is-lock">Historical observations stay stored.</p> : null}
        </div>
      ) : null}
      <div role="menu" aria-label={`Actions for ${name}`} onKeyDown={onMenuKey}>
        {children(() => setOpen(false))}
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        className="ugc-inf-icon-btn"
        ref={buttonRef}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-busy={busy || undefined}
        aria-label={`Actions for ${name}`}
        onClick={toggle}
      >
        <LuEllipsis size={16} aria-hidden="true" />
      </button>
      {menu ? createPortal(menu, document.body) : null}
    </>
  );
}

export function WorkspaceDialog({ kicker = 'Influencer', title, note, onClose, children }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const previous = document.activeElement;
    const initial = root.querySelector('input, select, textarea, button') || root;
    initial.focus();
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = [...root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])')];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return createPortal(
    <div className="ugc-inf-modal" ref={ref}>
      <button type="button" className="ugc-inf-backdrop" aria-label="Close dialog" tabIndex={-1} onClick={onClose} />
      <div className="ugc-inf-dialog is-compact" role="dialog" aria-modal="true" aria-labelledby="ugc-inf-dialog-title">
        <header className="ugc-inf-dialog-head">
          <div>
            <p className="ugc-inf-kicker">{kicker}</p>
            <h2 id="ugc-inf-dialog-title">{title}</h2>
          </div>
          <button type="button" className="ugc-inf-icon-btn" aria-label="Close" onClick={onClose}>
            <LuX size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="ugc-inf-dialog-pad">
          {note ? <p className="ugc-inf-callout">{note}</p> : null}
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Confirm', tone = 'danger', busy = false, onConfirm, onCancel }) {
  return (
    <WorkspaceDialog kicker="Confirmation" title={title} note={message} onClose={onCancel}>
      <div className="ugc-inf-foot-actions">
        <button type="button" className="ugc-btn" onClick={onCancel} disabled={busy}>Cancel</button>
        <button
          type="button"
          className={`ugc-btn ${tone === 'danger' ? 'is-danger' : 'is-primary'}`}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </WorkspaceDialog>
  );
}
