import { WORKSPACES } from './constants';

export default function WorkspaceNav({ active, onChange }) {
  return (
    <div className="ugc-cmp-nav-row">
      <div className="ugc-cmp-tabs" role="tablist" aria-label="Comparison workspaces">
        {WORKSPACES.map(([id, label]) => (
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
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="ugc-cmp-nav-meta">Stored analytics</p>
    </div>
  );
}
