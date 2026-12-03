import { useState } from 'react';
import { LuCheck, LuChevronDown, LuChevronRight, LuSearch } from 'react-icons/lu';
import { InstagramLogo, YouTubeLogo } from '../../workspace/platformLogos';
import { MAX_SUBJECTS } from './constants';
import {
  audienceLabel,
  formatAudience,
  formatShortDate,
  initials,
  subjectToken,
  textValue,
} from './helpers';

function PlatformIcon({ platform }) {
  if (platform === 'youtube') return <YouTubeLogo size={18} />;
  return <InstagramLogo size={18} />;
}

export default function SubjectBrowser({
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
}) {
  const [expanded, setExpanded] = useState(() => new Set());
  const atLimit = subjects.length >= MAX_SUBJECTS;

  function toggleExpand(creatorId) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(creatorId)) next.delete(creatorId);
      else next.add(creatorId);
      return next;
    });
  }

  return (
    <aside className="ugc-cmp-selection" aria-label="Select subjects">
      <div className="ugc-cmp-panel-head">
        <div>
          <h2>Select subjects</h2>
          <p>{searching ? 'Searching stored creators.' : 'Creator-level and account-level scopes stay distinct.'}</p>
        </div>
        <span className="ugc-cmp-counter">{subjects.length} of {MAX_SUBJECTS} selected</span>
      </div>

      <div className="ugc-cmp-search">
        <LuSearch size={14} aria-hidden="true" />
        <input
          aria-label="Search by name or handle"
          value={draftQ}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search creators"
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

      <ul className="ugc-cmp-directory">
        {directory.map((creator) => {
          const creatorToken = subjectToken('creator', creator.creatorId);
          const creatorSelected = subjects.includes(creatorToken);
          const isOpen = expanded.has(creator.creatorId) || (creator.accounts || []).some((account) => subjects.includes(subjectToken('account', account.accountId)));
          const accountCount = (creator.accounts || []).length;
          const avatar = creator.avatarUrl || creator.profileImageUrl;

          return (
            <li key={creator.creatorId} className="ugc-cmp-creator">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center' }}>
                <button
                  type="button"
                  className="ugc-cmp-subject"
                  data-selected={creatorSelected ? 'true' : 'false'}
                  aria-label={creatorSelected ? `Remove ${creator.displayName}` : `Add ${creator.displayName}`}
                  disabled={!creatorSelected && atLimit}
                  onClick={() => onToggleSubject(creatorToken)}
                >
                  <span className="ugc-cmp-avatar">
                    {avatar ? <img src={avatar} alt="" /> : initials(creator.displayName)}
                  </span>
                  <span className="ugc-cmp-subject-copy">
                    <strong>{creator.displayName}</strong>
                    <span>{accountCount ? `${accountCount} account${accountCount === 1 ? '' : 's'}` : 'No linked accounts'} · Creator scope</span>
                  </span>
                  <span className="ugc-cmp-check" aria-hidden="true">
                    <LuCheck size={11} />
                  </span>
                </button>
                {accountCount ? (
                  <button
                    type="button"
                    className="ugc-cmp-expand"
                    aria-expanded={isOpen}
                    aria-label={`${isOpen ? 'Collapse' : 'Expand'} accounts for ${creator.displayName}`}
                    onClick={() => toggleExpand(creator.creatorId)}
                  >
                    {isOpen ? <LuChevronDown size={14} /> : <LuChevronRight size={14} />}
                  </button>
                ) : null}
              </div>

              {isOpen ? (
                <ul className="ugc-cmp-accounts">
                  {(creator.accounts || []).map((account) => {
                    const token = subjectToken('account', account.accountId);
                    const selected = subjects.includes(token);
                    const handle = textValue(account.handle) || account.accountId;
                    const handleLabel = handle.startsWith('@') ? handle : `@${handle}`;
                    return (
                      <li key={account.accountId}>
                        <button
                          type="button"
                          className="ugc-cmp-subject is-account"
                          data-selected={selected ? 'true' : 'false'}
                          aria-label={selected
                            ? `Remove ${account.platform} ${handle}`
                            : `Add ${account.platform} ${handle}`}
                          disabled={!selected && atLimit}
                          onClick={() => onToggleSubject(token)}
                        >
                          <span className="ugc-cmp-avatar is-platform">
                            <PlatformIcon platform={account.platform} />
                          </span>
                          <span className="ugc-cmp-subject-copy">
                            <strong>{handleLabel}</strong>
                            <span>
                              {audienceLabel(account)} {formatAudience(account.platform === 'youtube' ? account.subscribers : account.followers)}
                              {' · '}
                              {formatShortDate(account.lastObservedAt, timezone)}
                              {account.classificationCoverage != null
                                ? ` · Coverage ${account.classificationCoverage}`
                                : ''}
                            </span>
                          </span>
                          <span className="ugc-cmp-check" aria-hidden="true">
                            <LuCheck size={11} />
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
          <li className="ugc-cmp-empty" style={{ padding: '24px 8px' }}>
            <strong>No creators found</strong>
            <p>Adjust the search or platform filter to browse stored subjects.</p>
          </li>
        ) : null}
      </ul>

      <div className="ugc-cmp-selection-foot">
        {atLimit ? <p className="ugc-cmp-limit">Maximum of {MAX_SUBJECTS} subjects reached. Remove one to add another.</p> : <span />}
        <button type="button" className="ugc-cmp-btn is-ghost" onClick={onClear} disabled={subjects.length === 0}>
          Clear selection
        </button>
      </div>
    </aside>
  );
}
