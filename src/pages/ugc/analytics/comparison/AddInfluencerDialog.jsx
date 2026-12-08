import { useEffect, useRef, useState } from 'react';
import {
  LuCheck,
  LuChevronDown,
  LuChevronRight,
  LuPlus,
  LuSearch,
  LuX,
} from 'react-icons/lu';
import { MAX_SUBJECTS } from './constants';
import { SubjectAvatar } from './Panel';
import {
  audienceLabel,
  creatorIdForToken,
  formatAudience,
  formatShortDate,
  subjectToken,
  textValue,
} from './helpers';

function platformIcon(platform) {
  return platform === 'youtube' ? 'YouTube' : 'Instagram';
}

export default function AddInfluencerDialog({
  open,
  onClose,
  directory,
  searching,
  subjects,
  draftQ,
  onSearchChange,
  platformFilter,
  onPlatformFilter,
  onToggleSubject,
  onClear,
  timezone,
  total,
  loadingMore,
  onLoadMore,
}) {
  const searchRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  const [expanded, setExpanded] = useState(() => new Set());
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const timer = setTimeout(() => searchRef.current?.focus(), 40);
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setNotice('');
        onCloseRef.current();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      if (previous && typeof previous.focus === 'function') previous.focus();
    };
  }, [open]);

  if (!open) return null;

  function closeDialog() {
    setNotice('');
    onClose();
  }

  const atLimit = subjects.length >= MAX_SUBJECTS;
  const totalCount = Number.isFinite(total) ? total : directory.length;
  const canLoadMore = directory.length < totalCount;

  function toggleExpanded(creatorId) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(creatorId)) next.delete(creatorId);
      else next.add(creatorId);
      return next;
    });
  }

  function toggle(token, label) {
    const outcome = onToggleSubject(token);
    if (outcome && outcome.ok === false) {
      setNotice(outcome.reason === 'limit'
        ? `A comparison holds up to ${MAX_SUBJECTS} influencers. Remove one before adding ${label}.`
        : `${label} belongs to a creator that is already in this comparison. Remove the existing scope first.`);
      return;
    }
    setNotice('');
  }

  function conflictFor(creator, token) {
    return subjects.find((selected) => (
      selected !== token
      && creatorIdForToken(selected, directory) === creator.creatorId
    )) || null;
  }

  return (
    <div className="ugc-cmp-dialog-layer">
      <button
        type="button"
        className="ugc-cmp-dialog-backdrop"
        aria-label="Close add influencer"
        onClick={closeDialog}
      />
      <div
        className="ugc-cmp-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cmp-add-influencer-title"
      >
        <header className="ugc-cmp-dialog-head">
          <div>
            <span className="ugc-cmp-eyebrow">Creator directory</span>
            <h2 id="cmp-add-influencer-title">Add influencer</h2>
            <p>Compare a full creator or one linked account. Creator scope and account scope are never combined.</p>
          </div>
          <button type="button" className="ugc-cmp-icon-button" aria-label="Close add influencer dialog" onClick={closeDialog}>
            <LuX size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="ugc-cmp-dialog-toolbar">
          <div className="ugc-cmp-search">
            <LuSearch size={14} aria-hidden="true" />
            <input
              ref={searchRef}
              aria-label="Search by name or handle"
              value={draftQ}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search creators or handles"
            />
          </div>
          <div className="ugc-cmp-platform-tabs" role="group" aria-label="Platform filter">
            {[
              ['', 'All'],
              ['instagram', 'Instagram'],
              ['youtube', 'YouTube'],
            ].map(([value, label]) => (
              <button
                key={value || 'all'}
                type="button"
                aria-pressed={platformFilter === value}
                onClick={() => onPlatformFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="ugc-cmp-dialog-meta">
          <span>
            {searching ? 'Searching stored creators…' : `${directory.length} of ${totalCount} creators loaded`}
          </span>
          <span>{subjects.length} of {MAX_SUBJECTS} selected</span>
        </div>

        {notice ? <p className="ugc-cmp-dialog-notice" role="status">{notice}</p> : null}

        <ul className="ugc-cmp-directory" aria-label="Creator directory">
          {directory.map((creator) => {
            const creatorToken = subjectToken('creator', creator.creatorId);
            const creatorSelected = subjects.includes(creatorToken);
            const creatorConflict = conflictFor(creator, creatorToken);
            const accounts = creator.accounts || [];
            const isOpen = expanded.has(creator.creatorId)
              || accounts.some((account) => subjects.includes(subjectToken('account', account.accountId)));
            const avatar = creator.avatarUrl || creator.profileImageUrl;
            const name = creator.displayName || creator.creatorId;

            return (
              <li key={creator.creatorId} className="ugc-cmp-creator">
                <div className="ugc-cmp-picker-row">
                  <button
                    type="button"
                    className="ugc-cmp-picker-select"
                    data-selected={creatorSelected ? 'true' : 'false'}
                    aria-label={creatorSelected
                      ? `Remove ${name}`
                      : creatorConflict
                        ? `${name} is already compared`
                        : `Add ${name}`}
                    disabled={!creatorSelected && (atLimit || Boolean(creatorConflict))}
                    onClick={() => toggle(creatorToken, name)}
                  >
                    <SubjectAvatar name={name} avatarUrl={avatar} color="var(--compare-subject-1)" size={34} />
                    <span className="ugc-cmp-picker-copy">
                      <strong>{name}</strong>
                      <span>
                        {accounts.length
                          ? `${accounts.length} account${accounts.length === 1 ? '' : 's'} · Creator scope`
                          : 'No linked accounts · Creator scope'}
                      </span>
                    </span>
                    <span className={`ugc-cmp-picker-check${creatorSelected ? ' is-on' : ''}`} aria-hidden="true">
                      {creatorSelected ? <LuCheck size={13} /> : <LuPlus size={13} />}
                    </span>
                  </button>
                  {accounts.length ? (
                    <button
                      type="button"
                      className="ugc-cmp-picker-expand"
                      aria-expanded={isOpen}
                      aria-label={`${isOpen ? 'Collapse' : 'Expand'} accounts for ${name}`}
                      onClick={() => toggleExpanded(creator.creatorId)}
                    >
                      {isOpen ? <LuChevronDown size={15} /> : <LuChevronRight size={15} />}
                    </button>
                  ) : null}
                </div>

                {creatorConflict ? (
                  <p className="ugc-cmp-picker-conflict">
                    Already in the comparison through another scope for this creator.
                  </p>
                ) : null}

                {isOpen ? (
                  <ul className="ugc-cmp-accounts">
                    {accounts.map((account) => {
                      const token = subjectToken('account', account.accountId);
                      const selected = subjects.includes(token);
                      const handle = textValue(account.handle) || account.accountId;
                      const handleLabel = handle.startsWith('@') ? handle : `@${handle}`;
                      const conflict = conflictFor(creator, token);
                      const audience = formatAudience(
                        account.platform === 'youtube' ? account.subscribers : account.followers,
                      );
                      return (
                        <li key={account.accountId}>
                          <button
                            type="button"
                            className="ugc-cmp-picker-select is-account"
                            data-selected={selected ? 'true' : 'false'}
                            aria-label={selected
                              ? `Remove ${account.platform} ${handle}`
                              : conflict
                                ? `${handleLabel} is already compared`
                                : `Add ${account.platform} ${handle}`}
                            disabled={!selected && (atLimit || Boolean(conflict))}
                            onClick={() => toggle(token, handleLabel)}
                          >
                            <span className="ugc-cmp-platform-badge" aria-hidden="true">
                              {account.platform === 'youtube' ? 'YT' : 'IG'}
                            </span>
                            <span className="ugc-cmp-picker-copy">
                              <strong>{handleLabel}</strong>
                              <span>
                                {platformIcon(account.platform)}
                                {' · '}
                                {audienceLabel(account)} {audience}
                                {' · '}
                                {formatShortDate(account.lastObservedAt, timezone)}
                              </span>
                            </span>
                            <span className={`ugc-cmp-picker-check${selected ? ' is-on' : ''}`} aria-hidden="true">
                              {selected ? <LuCheck size={13} /> : <LuPlus size={13} />}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            );
          })}

          {!searching && directory.length === 0 ? (
            <li className="ugc-cmp-picker-empty">
              <strong>No creators found</strong>
              <p>Adjust the search or platform filter to browse stored subjects.</p>
            </li>
          ) : null}
        </ul>

        {canLoadMore ? (
          <button
            type="button"
            className="ugc-cmp-picker-more"
            onClick={onLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? 'Loading creators…' : `Load more creators (${Math.max(0, totalCount - directory.length)})`}
          </button>
        ) : null}

        <footer className="ugc-cmp-dialog-foot">
          <span className="ugc-cmp-dialog-foot-note">
            {atLimit
              ? `Maximum of ${MAX_SUBJECTS} influencers reached.`
              : 'Missing metrics stay distinct from zero after selection.'}
          </span>
          <div>
            <button
              type="button"
              className="ugc-cmp-btn is-ghost"
              onClick={onClear}
              disabled={subjects.length === 0}
            >
              Clear selection
            </button>
            <button type="button" className="ugc-cmp-btn is-primary" onClick={onClose}>
              Done
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
