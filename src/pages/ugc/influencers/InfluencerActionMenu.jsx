import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  LuArchive, LuArchiveRestore, LuArrowLeft, LuArrowUpRight, LuBadgeCheck, LuCalendarClock,
  LuChartNoAxesCombined, LuChevronRight, LuCircleCheck, LuEllipsis, LuExternalLink,
  LuHistory, LuLayers, LuListChecks, LuPanelRight, LuPause, LuPencil, LuPlay, LuPlus,
  LuRefreshCw, LuSettings2, LuUsers, LuX,
} from 'react-icons/lu';
import { cadenceLabel, disableReason, nextSyncDisplay, shortWhen, when } from './constants';
import { PlatformGlyph } from './sharedUi';
import './influencerActionMenu.css';

const EDGE = 12;
const GAP = 6;
const THEME_TOKENS = ['ink', 'muted', 'faint', 'line', 'canvas', 'surface', 'hover', 'accent-ink'];

function anchorIsVisible(anchor, rect, viewport) {
  let { left, top, right, bottom } = viewport;
  for (let parent = anchor.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    const bounds = parent.getBoundingClientRect();
    if (style.overflowX && style.overflowX !== 'visible') {
      left = Math.max(left, bounds.left + parent.clientLeft);
      right = Math.min(right, bounds.left + parent.clientLeft + parent.clientWidth);
    }
    if (style.overflowY && style.overflowY !== 'visible') {
      top = Math.max(top, bounds.top + parent.clientTop);
      bottom = Math.min(bottom, bounds.top + parent.clientTop + parent.clientHeight);
    }
  }
  return rect.right > left && rect.left < right && rect.bottom > top && rect.top < bottom;
}

function useFloatingMenu(open, triggerRef, menuRef, dismiss) {
  const dismissRef = useRef(dismiss);
  useLayoutEffect(() => {
    dismissRef.current = dismiss;
  });

  useLayoutEffect(() => {
    if (!open) return undefined;
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    const content = menu.firstElementChild;
    const theme = trigger.closest('.ugc-shell');
    const visualViewport = window.visualViewport;
    let frame = 0;

    function place() {
      const left = visualViewport?.offsetLeft ?? 0;
      const top = visualViewport?.offsetTop ?? 0;
      const width = visualViewport?.width ?? (document.documentElement.clientWidth || window.innerWidth);
      const height = visualViewport?.height ?? window.innerHeight;
      const right = left + width;
      const bottom = top + height;
      const rect = trigger.getBoundingClientRect();
      // Layout-free environments return a zero-size anchor.
      if ((rect.width || rect.height) && !anchorIsVisible(trigger, rect, { left, top, right, bottom })) {
        dismissRef.current(false);
        return;
      }

      menu.style.maxWidth = `${Math.max(0, width - EDGE * 2)}px`;
      const menuWidth = menu.offsetWidth;
      const desiredHeight = content.offsetHeight + 2;
      const below = bottom - EDGE - rect.bottom - GAP;
      const above = rect.top - GAP - top - EDGE;
      const flip = desiredHeight > below && above > below;
      const maxHeight = Math.max(0, height - EDGE * 2);
      const shownHeight = Math.min(desiredHeight, maxHeight);
      const y = flip ? rect.top - GAP - shownHeight : rect.bottom + GAP;
      const clampedY = Math.max(top + EDGE, Math.min(y, bottom - EDGE - shownHeight));
      const overlapsAnchor = clampedY < rect.bottom && clampedY + shownHeight > rect.top;
      const canShiftLeft = rect.left - GAP - menuWidth >= left + EDGE;
      const x = overlapsAnchor && canShiftLeft ? rect.left - GAP - menuWidth : rect.right - menuWidth;

      menu.style.left = `${Math.max(left + EDGE, Math.min(x, right - EDGE - menuWidth))}px`;
      menu.style.top = `${clampedY}px`;
      menu.style.maxHeight = `${Math.max(0, maxHeight)}px`;
      menu.dataset.placement = flip ? 'above' : 'below';
    }

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    }

    function syncTheme() {
      if (!theme) return;
      const style = getComputedStyle(theme);
      for (const token of THEME_TOKENS) {
        menu.style.setProperty(`--${token}`, style.getPropertyValue(`--${token}`));
      }
      menu.style.fontFamily = style.fontFamily;
      menu.dataset.theme = theme.dataset.theme || 'light';
    }

    syncTheme();
    place();
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    resize?.observe(content);
    resize?.observe(trigger);
    if (theme) resize?.observe(theme);
    const themeObserver = new MutationObserver(() => {
      syncTheme();
      schedule();
    });
    if (theme) themeObserver.observe(theme, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    visualViewport?.addEventListener('resize', schedule);
    visualViewport?.addEventListener('scroll', schedule);
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      themeObserver.disconnect();
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      visualViewport?.removeEventListener('resize', schedule);
      visualViewport?.removeEventListener('scroll', schedule);
    };
  }, [open, triggerRef, menuRef]);
}

function MenuItem({ icon, label, to, onClick, reason, indicator, danger = false, ...props }) {
  const Icon = icon;
  const Indicator = indicator;
  const reasonId = useId();
  const body = (
    <>
      <Icon size={15} aria-hidden="true" />
      <span className="ugc-iam-label">
        <span>{label}</span>
        {reason ? <small id={reasonId} aria-hidden="true">{reason}</small> : null}
      </span>
      {Indicator ? <Indicator className="ugc-iam-indicator" size={13} aria-hidden="true" /> : null}
    </>
  );
  const className = `ugc-iam-item${danger ? ' is-danger' : ''}`;
  if (to) {
    return <Link to={to} role="menuitem" tabIndex={-1} className={className} onClick={onClick}>{body}</Link>;
  }
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      className={className}
      aria-disabled={reason ? true : undefined}
      aria-describedby={reason ? reasonId : undefined}
      onClick={reason ? undefined : onClick}
      {...props}
    >
      {body}
    </button>
  );
}

function AccountOperations({ creator, instagram, busyId, collectionAdmission, actions, close }) {
  const archiveCreator = creator.status === 'active';
  const ig = instagram;
  const operation = (id, handler, checkBusy = false) => ({
    reason: disableReason(ig, id) || (checkBusy && busyId === ig.id ? 'An account action is in progress.' : ''),
    onClick: () => { close(); handler(ig); },
  });
  const collect = ig ? operation('collect', actions.onRequestCollection, true) : null;
  const admissionReason = collectionAdmission?.eligible === false
    ? [collectionAdmission.message || 'Collection is currently unavailable.',
      collectionAdmission.nextEligibleAt && `Next eligible time: ${when(collectionAdmission.nextEligibleAt)} IST.`].filter(Boolean).join(' ')
    : '';

  return (
    <>
      {ig ? (
        <div role="group" aria-label="Instagram operations">
          <MenuItem icon={LuBadgeCheck} label="Verify account" {...operation('verify', actions.onRequestVerification, true)} />
          <MenuItem icon={LuLayers} label="Initial collection" {...collect} reason={collect.reason || admissionReason} />
          <MenuItem icon={LuRefreshCw} label="Sync now" {...operation('sync', actions.onSyncNow, true)} />
          <MenuItem icon={LuCalendarClock} label="Configure schedule" {...operation('schedule', actions.onConfigureSchedule)} />
          <MenuItem icon={LuPause} label="Pause automatic tracking" {...operation('pause', actions.onPauseTracking)} />
          <MenuItem icon={LuPlay} label="Resume automatic tracking" {...operation('resume', actions.onResumeTracking)} />
          <MenuItem icon={LuPencil} label="Edit metadata" {...operation('edit', actions.onEditAccount)} />
          <MenuItem icon={LuChartNoAxesCombined} label="Add to comparisons" to={`/ugc/admin/comparisons?subjects=account:${ig.id}`} onClick={close} indicator={LuArrowUpRight} />
        </div>
      ) : null}
      <div className="ugc-iam-lifecycle" role="group" aria-label="Archive and restore">
        {ig ? <MenuItem icon={LuArchive} label="Archive account" danger {...operation('archive', actions.onConfirmArchiveAccount, true)} /> : null}
        <MenuItem
          icon={archiveCreator ? LuArchive : LuArchiveRestore}
          label={archiveCreator ? 'Archive creator' : 'Restore creator'}
          danger={archiveCreator}
          reason={busyId === creator.id ? 'A creator action is in progress.' : ''}
          onClick={() => {
            close();
            const handler = archiveCreator ? actions.onConfirmArchiveCreator : actions.onConfirmRestoreCreator;
            handler(creator);
          }}
        />
      </div>
    </>
  );
}

export default function InfluencerActionMenu({
  creator, account, instagram, busy, busyId, collectionAdmission, open, onOpen, onClose, actions, onInspect,
}) {
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const initialFocus = useRef('first');
  const [operations, setOperations] = useState(false);
  const [retained, setRetained] = useState(false);
  const menuId = useId();
  const viewOperations = operations;

  function close(restoreFocus = true) {
    onClose();
    if (restoreFocus) triggerRef.current?.focus();
  }

  useFloatingMenu(open, triggerRef, menuRef, close);

  useLayoutEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    menu.scrollTop = 0;
    const items = menu.querySelectorAll('[role="menuitem"]');
    if (initialFocus.current === 'operations') menu.querySelector('[data-operations]')?.focus();
    else if (initialFocus.current === 'last') items[items.length - 1]?.focus();
    else items[0]?.focus();
  }, [open, viewOperations]);

  useEffect(() => {
    if (!open) return undefined;
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    function dismissOutside(event) {
      if (!menu.contains(event.target) && !trigger.contains(event.target)) onClose();
    }
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
    };
  }, [open, onClose]);

  function changeView(next) {
    initialFocus.current = next ? 'first' : 'operations';
    setOperations(next);
  }

  function show(focus = 'first') {
    initialFocus.current = focus;
    setOperations(false);
    setRetained(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    onOpen();
  }

  function onMenuKey(event) {
    const items = [...event.currentTarget.querySelectorAll('[role="menuitem"]')];
    const index = items.indexOf(document.activeElement);
    if (event.key === 'Tab') {
      // Move the tab origin back to the trigger before its native Tab action.
      close();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (viewOperations) changeView(false);
      else close();
      return;
    }
    if (event.key === 'ArrowLeft' && viewOperations) {
      event.preventDefault();
      changeView(false);
      return;
    }
    if (event.key === 'ArrowRight' && document.activeElement?.hasAttribute('data-operations')) {
      event.preventDefault();
      changeView(true);
      return;
    }
    if (event.key === ' ' && document.activeElement?.matches('a[role="menuitem"]')) {
      event.preventDefault();
      document.activeElement.click();
      return;
    }
    const targets = {
      ArrowDown: items[(index + 1) % items.length],
      ArrowUp: items[index <= 0 ? items.length - 1 : index - 1],
      Home: items[0],
      End: items[items.length - 1],
    };
    if (targets[event.key]) {
      event.preventDefault();
      targets[event.key].focus();
    }
  }

  const sync = nextSyncDisplay(account);
  const cadence = account?.cadence === 'twice_daily_ist' ? 'Twice daily · 6 AM / 4 PM IST' : cadenceLabel(account?.cadence);
  const successfulSync = Date.parse(account?.lastSuccessfulSynchronization);
  const name = account?.displayName || creator.displayName || 'Account actions';
  const creatorUrl = `/ugc/admin/creators/${creator.id}`;
  const complete = () => close();

  return (
    <>
      <button
        type="button"
        className="ugc-iam-trigger"
        ref={triggerRef}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-busy={busy || undefined}
        aria-label={`Account actions for ${creator.displayName}`}
        onClick={() => { if (open) close(); else show(); }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          if (!open) show(event.key === 'ArrowUp' ? 'last' : 'first');
        }}
      >
        <LuEllipsis size={17} aria-hidden="true" />
      </button>
      {open || retained ? createPortal(
        <div
          className="ugc-iam"
          ref={menuRef}
          data-exiting={!open}
          inert={!open}
          aria-hidden={!open || undefined}
          onKeyDown={onMenuKey}
          onAnimationEnd={(event) => {
            if (!open && event.target === event.currentTarget) setRetained(false);
          }}
        >
          <div className="ugc-iam-content">
            <header className="ugc-iam-header">
              {account ? (
                <span className="ugc-iam-platform" role="img" aria-label={account.platform === 'youtube' ? 'YouTube' : 'Instagram'}>
                  <PlatformGlyph platform={account.platform} size={17} />
                </span>
              ) : null}
              <div className="ugc-iam-identity">
                <strong title={name}>{name}</strong>
                {account?.username ? <span title={`@${account.username}`}>@{account.username}</span> : null}
              </div>
              <button className="ugc-iam-close" type="button" aria-label="Close account actions" tabIndex={-1} onClick={complete}>
                <LuX size={15} aria-hidden="true" />
              </button>
            </header>
            {!viewOperations ? (
              <div className="ugc-iam-sync" title={sync.title}>
                <LuCalendarClock size={17} aria-hidden="true" />
                <div>
                  <span>Next eligible sync</span>
                  <strong>{sync.text}</strong>
                  <span>{account && account.platform !== 'youtube' && account.status !== 'archived' && account.cadence ? cadence : sync.title}</span>
                </div>
              </div>
            ) : null}
            <div role="menu" id={menuId} aria-label={viewOperations ? 'Account operations' : `Account actions for ${creator.displayName}`}>
              {viewOperations ? (
                <>
                  <MenuItem icon={LuArrowLeft} label="Back to account actions" onClick={() => changeView(false)} />
                  <div className="ugc-iam-group-title" aria-hidden="true">Account operations</div>
                  <AccountOperations creator={creator} instagram={instagram} busyId={busyId} collectionAdmission={collectionAdmission} actions={actions} close={complete} />
                </>
              ) : (
                <>
                  <div className="ugc-iam-group" role="group" aria-label="Explore">
                    <div className="ugc-iam-group-title" aria-hidden="true">Explore</div>
                    <MenuItem icon={LuPanelRight} label="Inspect details" onClick={() => { complete(); onInspect(creator); }} />
                    {account ? <MenuItem icon={LuExternalLink} label="Open account" to={`/ugc/admin/accounts/${account.id}`} onClick={complete} indicator={LuArrowUpRight} /> : null}
                    <MenuItem icon={LuChartNoAxesCombined} label="View analytics" to={creatorUrl} onClick={complete} indicator={LuArrowUpRight} />
                    <MenuItem icon={LuListChecks} label="View collection progress" to={`${creatorUrl}?section=collection`} onClick={complete} indicator={LuArrowUpRight} />
                    {account ? <MenuItem icon={LuHistory} label="Inspect synchronization" to={`/ugc/admin/sync?accountId=${account.id}`} onClick={complete} indicator={LuArrowUpRight} /> : null}
                  </div>
                  <div className="ugc-iam-group" role="group" aria-label="Manage">
                    <div className="ugc-iam-group-title" aria-hidden="true">Manage</div>
                    <MenuItem icon={LuUsers} label="Manage accounts" to={`${creatorUrl}?section=accounts`} onClick={complete} indicator={LuArrowUpRight} />
                    {creator.status === 'active' ? <MenuItem icon={LuPlus} label="Link platform account" onClick={() => { complete(); actions.onAddAccountForCreator(creator); }} /> : null}
                    <MenuItem icon={LuSettings2} label="Account operations" indicator={LuChevronRight} data-operations="" onClick={() => changeView(true)} />
                  </div>
                </>
              )}
            </div>
            {!viewOperations && account ? (
              <footer className="ugc-iam-footer">
                {Number.isFinite(successfulSync) ? <LuCircleCheck className="is-success" size={13} aria-hidden="true" /> : <LuHistory size={13} aria-hidden="true" />}
                <span>Last successful sync</span>
                <strong title={Number.isFinite(successfulSync) ? `${when(account.lastSuccessfulSynchronization)} IST` : undefined}>
                  {Number.isFinite(successfulSync) ? shortWhen(account.lastSuccessfulSynchronization) : 'Unavailable'}
                </strong>
              </footer>
            ) : null}
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
