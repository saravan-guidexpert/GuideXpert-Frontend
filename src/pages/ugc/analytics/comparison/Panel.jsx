import { InstagramLogo, YouTubeLogo } from '../../workspace/platformLogos';
import { initials } from './helpers';

export function PlatformGlyph({ platform, size = 14 }) {
  return platform === 'youtube' ? <YouTubeLogo size={size} /> : <InstagramLogo size={size} />;
}

export function SubjectAvatar({ name, avatarUrl, color, size = 32 }) {
  return (
    <span
      className="ugc-cmp-avatar"
      style={{ '--subject-color': color, width: size, height: size }}
      aria-hidden="true"
    >
      {avatarUrl ? <img src={avatarUrl} alt="" /> : initials(name)}
    </span>
  );
}

export function Panel({ title, subtitle, actions, children, className = '', id, as = 'section' }) {
  const Tag = as;
  return (
    <Tag className={`ugc-cmp-card ${className}`.trim()} id={id}>
      <header className="ugc-cmp-card-head">
        <div className="ugc-cmp-card-heading">
          <h2>{title}</h2>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        {actions ? <div className="ugc-cmp-card-actions">{actions}</div> : null}
      </header>
      <div className="ugc-cmp-card-body">{children}</div>
    </Tag>
  );
}

export function SubjectLegend({ subjects }) {
  if (!subjects || subjects.length === 0) return null;
  return (
    <ul className="ugc-cmp-legend" aria-label="Subject colour legend">
      {subjects.map((subject) => (
        <li key={subject.token || subject.key}>
          <i style={{ background: subject.color }} aria-hidden="true" />
          <span>{subject.name || subject.creator?.displayName}</span>
        </li>
      ))}
    </ul>
  );
}

export function MetricValue({ state, className = '' }) {
  return (
    <span
      className={`ugc-cmp-metric-value is-${state.state} ${className}`.trim()}
      title={state.title}
    >
      {state.text}
    </span>
  );
}

export function EmptyNote({ title, children }) {
  return (
    <div className="ugc-cmp-note" role="status">
      <strong>{title}</strong>
      {children ? <p>{children}</p> : null}
    </div>
  );
}
