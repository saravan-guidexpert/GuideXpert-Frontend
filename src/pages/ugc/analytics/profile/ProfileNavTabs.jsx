import { useEffect, useRef, useState } from 'react';
import { LuChevronDown } from 'react-icons/lu';

const PRIMARY_TABS = [
  { id: 'overview', label: 'Overview', ariaLabel: 'Overview' },
  { id: 'accounts', label: 'Accounts', ariaLabel: 'Connected Accounts' },
  { id: 'content', label: 'Performance', ariaLabel: 'Content Performance' },
  { id: 'growth', label: 'Audience', ariaLabel: 'Audience Growth' },
  { id: 'engagement', label: 'Engagement', ariaLabel: 'Engagement' },
  { id: 'genres', label: 'Genre intelligence', ariaLabel: 'Genre Intelligence' },
];

const MORE_TABS = [
  { id: 'posting', label: 'Posting activity' },
  { id: 'formats', label: 'Content formats' },
  { id: 'collection', label: 'Collection & Sync' },
  { id: 'settings', label: 'Settings' },
];

export default function ProfileNavTabs({ section, onChange }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef(null);

  useEffect(() => {
    if (!moreOpen) return undefined;
    function onPointer(event) {
      if (moreRef.current && !moreRef.current.contains(event.target)) setMoreOpen(false);
    }
    function onKey(event) {
      if (event.key === 'Escape') setMoreOpen(false);
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [moreOpen]);

  const activeMore = MORE_TABS.find((tab) => tab.id === section);

  return (
    <nav className="ugc-p3-tabs" aria-label="Creator analytics sections">
      <div className="ugc-p3-tabs-list">
        {PRIMARY_TABS.map((tab) => {
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`ugc-p3-tab${active ? ' is-active' : ''}`}
              aria-label={tab.ariaLabel}
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                setMoreOpen(false);
                onChange({ section: tab.id });
              }}
            >
              {tab.label}
            </button>
          );
        })}
        <div className="ugc-p3-tabs-more" ref={moreRef}>
          <button
            type="button"
            className={`ugc-p3-tab ugc-p3-tab-more${activeMore ? ' is-active' : ''}`}
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            onClick={() => setMoreOpen((v) => !v)}
          >
            <span>{activeMore ? `More · ${activeMore.label}` : 'More'}</span>
            <LuChevronDown size={13} aria-hidden="true" />
          </button>
          {moreOpen ? (
            <div className="ugc-p3-menu ugc-p3-tabs-menu" role="menu" aria-label="Additional profile sections">
              {MORE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="menuitem"
                  className={section === tab.id ? 'is-selected' : ''}
                  aria-current={section === tab.id ? 'page' : undefined}
                  onClick={() => {
                    setMoreOpen(false);
                    onChange({ section: tab.id });
                  }}
                >
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </nav>
  );
}
