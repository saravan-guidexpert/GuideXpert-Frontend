export function OpsPageHeader({ eyebrow, title, description, meta }) {
  return (
    <header className="ops-header">
      <div className="ops-header-copy">
        {eyebrow ? <p className="ops-eyebrow">{eyebrow}</p> : null}
        <h1>{title}<span className="ops-period" aria-hidden="true">.</span></h1>
        {description ? <p>{description}</p> : null}
      </div>
      {meta || null}
    </header>
  );
}

export function OpsNotice({ title, children, icon }) {
  return (
    <aside className="ops-notice" role="note">
      <div className="ops-notice-icon" aria-hidden="true">{icon}</div>
      <div>
        <h2>{title}</h2>
        {children}
      </div>
    </aside>
  );
}

export function OpsAlert({ message }) {
  if (!message) return null;
  return <div className="ops-alert" role="alert">{message}</div>;
}

export function OpsLoading({ label = 'Loading' }) {
  return <div className="ops-loading" role="status">{label}</div>;
}

export function OpsEmpty({ children }) {
  return <p className="ops-empty">{children}</p>;
}

export function OpsSurface({ title, meta, children, className = '', ...props }) {
  return (
    <section className={`ops-surface ${className}`.trim()} {...props}>
      {title ? (
        <div className="ops-surface-head">
          <h2>{title}</h2>
          {meta ? <p>{meta}</p> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function OpsRows({ rows }) {
  return (
    <dl className="ops-rows">
      {rows.map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd className={row.tone ? `is-${row.tone}` : undefined}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function OpsTechnicalDetails({ summary = 'Technical details', children }) {
  return (
    <details className="ops-disclosure">
      <summary>{summary}</summary>
      <div className="ops-disclosure-body">{children}</div>
    </details>
  );
}

export function ShieldIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5 5.5 6.2v5.1c0 4.2 2.8 7.9 6.5 9.2 3.7-1.3 6.5-5 6.5-9.2V6.2L12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M9.4 12.1 11.1 13.8 14.8 10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LockIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 11V8.5a4 4 0 0 1 8 0V11" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function SparkIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3.5 13.6 9.1 19 10.5 13.6 11.9 12 17.5 10.4 11.9 5 10.5 10.4 9.1 12 3.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M18.2 15.2 18.8 17.2 20.8 17.8 18.8 18.4 18.2 20.4 17.6 18.4 15.6 17.8 17.6 17.2 18.2 15.2Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}
