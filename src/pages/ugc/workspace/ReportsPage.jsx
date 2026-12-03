import { useEffect, useState } from 'react';
import { getUgcAnalyticsOverview } from '../../../utils/adminApi';
import { formatNumber } from '../analytics/format';
import { InstagramLogo, YouTubeLogo } from './platformLogos';
import {
  OpsAlert,
  OpsPageHeader,
  OpsSurface,
  OpsTechnicalDetails,
} from './operationsUi';
import './operationsCenter.css';

function metricDisplay(state, value) {
  if (state === 'loading') return { text: 'Loading', className: 'is-loading' };
  if (state === 'error') return { text: 'Unavailable', className: 'is-error' };
  return { text: formatNumber(value), className: '' };
}

export default function ReportsPage() {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();
    getUgcAnalyticsOverview(undefined, { signal: controller.signal }).then((result) => {
      if (result.aborted) return;
      if (!result.success) {
        setError(result.message || 'Reporting overview could not be loaded.');
        setStatus('error');
        return;
      }
      setOverview(result.data.overview || null);
      setError('');
      setStatus('ready');
    });
    return () => controller.abort();
  }, []);

  const creators = metricDisplay(status, overview?.activeCreators);
  const instagram = metricDisplay(status, overview?.instagramAccounts);
  const youtube = metricDisplay(status, overview?.youtubeAccounts);
  const content = metricDisplay(status, overview?.collectedContent);

  return (
    <div className="ops">
      <OpsPageHeader
        eyebrow="Reporting workspace"
        title="Reports"
        description="A structured overview of your available creator and content data."
        meta={<p className="ops-chip is-muted">Read-only</p>}
      />

      <OpsAlert message={error} />

      <section className="ops-metrics" aria-label="Reporting metrics">
        <article>
          <h2>Active creators</h2>
          <p className={creators.className}>{creators.text}</p>
          <small>Creators currently tracked in GuideXpert</small>
        </article>
        <article>
          <h2>Instagram accounts</h2>
          <p className={instagram.className}>{instagram.text}</p>
          <small>Linked Instagram identities</small>
        </article>
        <article>
          <h2>YouTube channels</h2>
          <p className={youtube.className}>{youtube.text}</p>
          <small>Linked YouTube identities</small>
        </article>
        <article>
          <h2>Collected content</h2>
          <p className={content.className}>{content.text}</p>
          <small>Stored content associations</small>
        </article>
      </section>

      <div className="ops-grid-equal">
        <OpsSurface title="Platform coverage">
          <div className="ops-platform-row">
            <InstagramLogo size={18} />
            <strong>Instagram</strong>
            <span>
              {status === 'ready'
                ? `${formatNumber(overview?.instagramAccounts)} ${overview?.instagramAccounts === 1 ? 'account' : 'accounts'}`
                : status === 'loading' ? 'Loading' : 'Unavailable'}
            </span>
          </div>
          <div className="ops-platform-row">
            <YouTubeLogo size={18} />
            <strong>YouTube</strong>
            <span>
              {status === 'ready'
                ? `${formatNumber(overview?.youtubeAccounts)} ${overview?.youtubeAccounts === 1 ? 'channel' : 'channels'}`
                : status === 'loading' ? 'Loading' : 'Unavailable'}
            </span>
          </div>
          {overview?.audience?.note ? (
            <p style={{ marginTop: 12, color: 'var(--ops-text-muted)', fontSize: 12 }}>{overview.audience.note}</p>
          ) : (
            <p style={{ marginTop: 12, color: 'var(--ops-text-muted)', fontSize: 12 }}>
              Followers and subscribers stay on each platform account.
            </p>
          )}
        </OpsSurface>

        <OpsSurface title="Report availability">
          <dl className="ops-capability">
            <div>
              <dt>On-screen reporting overview</dt>
              <dd className="is-available">Available</dd>
            </div>
            <div>
              <dt>Report downloads</dt>
              <dd className="is-unavailable">Unavailable</dd>
            </div>
          </dl>
        </OpsSurface>
      </div>

      <OpsSurface title="Data coverage & reporting methodology">
        <div className="ops-method">
          <p>
            Figures below are the current read-only overview. Downloads are not available from this workspace.
          </p>
          {overview?.coverage?.note ? <p>{overview.coverage.note}</p> : null}
        </div>
        <OpsTechnicalDetails summary="Methodology notes">
          <ul>
            <li>Metrics reflect authorized stored GuideXpert data only.</li>
            <li>Instagram followers and YouTube subscribers are never combined into one audience total.</li>
            <li>Collected content counts associations already stored; provider-reported totals may differ.</li>
            <li>Observation semantics remain visible on each individual analytics report.</li>
            {overview?.coverage?.status ? <li>Coverage status: {overview.coverage.status}.</li> : null}
          </ul>
        </OpsTechnicalDetails>
      </OpsSurface>
    </div>
  );
}
