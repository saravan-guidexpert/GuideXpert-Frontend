import {
  LuColumns3,
  LuCompass,
  LuClipboardList,
  LuSparkles,
} from 'react-icons/lu';
import { WORKSPACES } from './constants';

const ICONS = {
  compare: LuColumns3,
  discovery: LuCompass,
  campaign: LuClipboardList,
  ai: LuSparkles,
};

export default function WorkspaceNav({ active, onChange }) {
  return (
    <div className="ugc-cmp-nav-row">
      <div className="ugc-cmp-tabs" role="tablist" aria-label="Comparison workspaces">
        {WORKSPACES.map(([id, label]) => {
          const Icon = ICONS[id];
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`cmp-tab-${id}`}
              aria-selected={active === id}
              aria-controls={`cmp-panel-${id}`}
              tabIndex={active === id ? 0 : -1}
              onClick={() => onChange(id)}
              onKeyDown={(event) => {
                const index = WORKSPACES.findIndex(([key]) => key === active);
                if (event.key === 'ArrowRight') {
                  event.preventDefault();
                  onChange(WORKSPACES[(index + 1) % WORKSPACES.length][0]);
                }
                if (event.key === 'ArrowLeft') {
                  event.preventDefault();
                  onChange(WORKSPACES[(index - 1 + WORKSPACES.length) % WORKSPACES.length][0]);
                }
                if (event.key === 'Home') {
                  event.preventDefault();
                  onChange(WORKSPACES[0][0]);
                }
                if (event.key === 'End') {
                  event.preventDefault();
                  onChange(WORKSPACES[WORKSPACES.length - 1][0]);
                }
              }}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
      <p className="ugc-cmp-nav-meta">
        <i aria-hidden="true" />
        No model calls while browsing
      </p>
    </div>
  );
}
