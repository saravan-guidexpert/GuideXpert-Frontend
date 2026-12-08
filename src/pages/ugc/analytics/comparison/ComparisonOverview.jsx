import { PlatformGlyph, SubjectAvatar } from './Panel';
import {
  audienceLabel,
  coverageOf,
  coverageText,
  handleText,
  metricState,
  ownerLabel,
  platformLabel,
  subjectRowsOf,
} from './helpers';

function AccountOverview({ account, showIdentity }) {
  const isYouTube = account.platform === 'youtube';
  const audience = metricState(account.metrics?.[isYouTube ? 'subscribers' : 'followers']);
  const collected = metricState(account.metrics?.collectedCount);
  const provider = metricState(account.metrics?.providerContentCount);
  const coverage = coverageText(account);
  const coverageInfo = coverageOf(account);
  const share = coverageInfo?.ratio != null ? Math.max(2, Math.min(100, coverageInfo.ratio * 100)) : null;

  return (
    <div className="ugc-cmp-overview-account">
      {showIdentity ? (
        <p className="ugc-cmp-overview-identity">
          <PlatformGlyph platform={account.platform} size={12} />
          {platformLabel(account.platform)}
          {' · '}
          {handleText(account.handle) || account.id}
        </p>
      ) : null}

      <div className="ugc-cmp-overview-primary">
        <span className="ugc-cmp-overview-label">{audienceLabel(account)}</span>
        <strong className={`ugc-cmp-overview-value is-${audience.state}`} title={audience.title}>
          {audience.text}
        </strong>
        <span className="ugc-cmp-overview-hint">{audience.state === 'present' ? 'Provider-reported' : audience.title}</span>
      </div>

      <dl className="ugc-cmp-overview-pairs">
        <div>
          <dt>Collected posts</dt>
          <dd className={`is-${collected.state}`}>{collected.text}</dd>
        </div>
        <div>
          <dt>Provider-reported</dt>
          <dd className={`is-${provider.state}`} title={provider.title}>{provider.text}</dd>
        </div>
      </dl>

      <div className="ugc-cmp-overview-coverage">
        <div>
          <span>Content coverage</span>
          <strong title={coverage.title}>{coverage.text}</strong>
        </div>
        <span className="ugc-cmp-coverage-track" aria-hidden="true">
          {share != null ? <i style={{ width: `${share}%` }} /> : null}
        </span>
      </div>
    </div>
  );
}

export default function ComparisonOverview({ report, subjects }) {
  const rows = subjectRowsOf(report);
  if (rows.length === 0) return null;

  return (
    <section className="ugc-cmp-overview" aria-label="Comparison overview">
      <div className="ugc-cmp-overview-head">
        <div>
          <span className="ugc-cmp-overview-eyebrow">Side-by-side</span>
          <h2>Observed at a glance</h2>
        </div>
        <span className="ugc-cmp-overview-count">
          {rows.length} {rows.length === 1 ? 'influencer' : 'influencers'} · Stored evidence
        </span>
      </div>

      <div
        className="ugc-cmp-overview-grid"
        data-count={rows.length}
        data-subjects={subjects?.length || rows.length}
      >
        {rows.map((subject) => {
          const accounts = subject.accounts || [];
          const platform = subject.platform === 'mixed'
            ? `${accounts.length} accounts`
            : platformLabel(subject.platform);
          return (
            <article
              key={subject.key}
              className="ugc-cmp-overview-subject"
              style={{ '--subject-color': subject.color }}
            >
              <header className="ugc-cmp-overview-subject-head">
                <SubjectAvatar
                  name={subject.creator?.displayName}
                  avatarUrl={subject.creator?.avatarUrl || subject.creator?.profileImageUrl}
                  color={subject.color}
                />
                <div>
                  <strong>{subject.creator?.displayName || 'Creator'}</strong>
                  <span>{platform} · {ownerLabel(subject.scope)} scope</span>
                </div>
                <i className="ugc-cmp-subject-swatch" aria-hidden="true" />
              </header>

              <div className="ugc-cmp-overview-accounts">
                {accounts.length === 0 ? (
                  <p className="ugc-cmp-overview-identity">No account metrics stored.</p>
                ) : null}
                {accounts.map((account) => (
                  <AccountOverview
                    key={account.id}
                    account={account}
                    showIdentity={accounts.length > 1}
                  />
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
