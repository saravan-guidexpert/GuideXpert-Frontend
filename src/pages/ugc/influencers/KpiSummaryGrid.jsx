import { LuBadgeCheck, LuLayers, LuLibrary, LuRefreshCw } from 'react-icons/lu';
import { formatNumber } from '../analytics/format';
import { InstagramLogo, YouTubeLogo } from '../workspace/platformLogos';

function shareText(part, total) {
  if (!Number.isFinite(part) || !Number.isFinite(total)) return 'Share unavailable';
  if (total <= 0) return '0% of registered';
  return `${Math.round((part / total) * 100)}% of registered`;
}

function num(value) {
  return typeof value === 'number' && Number.isFinite(value) ? formatNumber(value) : 'Unavailable';
}

function buildKpiMetrics(overview) {
  if (!overview) return null;

  const igCount = typeof overview.instagramAccounts === 'number' ? overview.instagramAccounts : null;
  const ytCount = typeof overview.youtubeAccounts === 'number' ? overview.youtubeAccounts : null;
  const totalAccounts = typeof overview.totalRegisteredAccounts === 'number'
    ? overview.totalRegisteredAccounts
    : (igCount != null && ytCount != null ? igCount + ytCount : null);

  const verifiedCount = typeof overview.verifiedAccounts === 'number' ? overview.verifiedAccounts : null;
  const pendingCount = typeof overview.pendingVerificationAccounts === 'number'
    ? overview.pendingVerificationAccounts
    : null;

  const tracking = overview.automaticTracking || null;
  const autoEnabled = typeof tracking?.enabled === 'number' ? tracking.enabled : null;
  const autoPaused = typeof tracking?.paused === 'number' ? tracking.paused : null;
  const autoDisabled = typeof tracking?.disabled === 'number' ? tracking.disabled : null;

  const collectedTotal = typeof overview.collectedContent === 'number' ? overview.collectedContent : null;
  const byPlatform = overview.collectedByPlatform || null;

  return {
    totalAccounts,
    activeCreators: typeof overview.activeCreators === 'number' ? overview.activeCreators : null,
    igCount,
    ytCount,
    verifiedCount,
    pendingCount,
    autoEnabled,
    autoPaused,
    autoDisabled,
    collectedTotal,
    collectedIg: typeof byPlatform?.instagram === 'number' ? byPlatform.instagram : null,
    collectedYt: typeof byPlatform?.youtube === 'number' ? byPlatform.youtube : null,
  };
}

export default function KpiSummaryGrid({
  loading = false,
  error = '',
  overview = null,
  filters = {},
  onFilter,
}) {
  if (loading && !overview) {
    return (
      <section className="ugc-kpi-strip" role="status" aria-label="Loading influencer KPIs">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div key={index} className="ugc-kpi-cell is-skeleton" aria-hidden="true">
            <span className="ugc-kpi-skel-line is-sm" />
            <span className="ugc-kpi-skel-line is-lg" />
            <span className="ugc-kpi-skel-line is-md" />
          </div>
        ))}
      </section>
    );
  }

  const metrics = buildKpiMetrics(overview);
  if (!metrics) {
    if (error) {
      return <p className="ugc-kpi-error" role="status">KPI aggregates are currently unavailable.</p>;
    }
    return (
      <div className="ugc-kpi-unavailable-wrap">
        <section className="ugc-kpi-strip" aria-label="Influencer summary">
          {[
            ['Registered accounts', <LuLayers key="i" size={15} aria-hidden="true" />],
            ['Instagram accounts', <InstagramLogo key="i" size={15} />],
            ['YouTube accounts', <YouTubeLogo key="i" size={15} />],
            ['Verified accounts', <LuBadgeCheck key="i" size={15} aria-hidden="true" />],
            ['Automatic tracking', <LuRefreshCw key="i" size={15} aria-hidden="true" />],
            ['Total collected content', <LuLibrary key="i" size={15} aria-hidden="true" />],
          ].map(([label, icon]) => (
            <article key={label} className="ugc-kpi-cell is-unavailable">
              <div className="ugc-kpi-head">
                <span>{label}</span>
                {icon}
              </div>
              <strong className="ugc-kpi-value">Unavailable</strong>
              <em className="ugc-kpi-sub">Database aggregate unavailable</em>
            </article>
          ))}
        </section>
      </div>
    );
  }

  const allAccountsActive = filters.view === 'accounts'
    && filters.status === 'active'
    && !filters.platform
    && !filters.verification
    && !filters.synchronization;
  const igActive = filters.platform === 'instagram' && !filters.synchronization;
  const ytActive = filters.platform === 'youtube';
  const verifiedActive = filters.verification === 'verified';
  const trackingActive = filters.synchronization === 'enabled';

  const trackingDetail = metrics.autoPaused != null && metrics.autoDisabled != null
    ? `${formatNumber(metrics.autoPaused)} paused · ${formatNumber(metrics.autoDisabled)} off`
    : 'Instagram · 6 AM & 4 PM IST';

  const contentDetail = metrics.collectedIg != null && metrics.collectedYt != null
    ? `${formatNumber(metrics.collectedIg)} IG · ${formatNumber(metrics.collectedYt)} YT`
    : 'Unique stored items';

  return (
    <section className="ugc-kpi-strip" aria-label="Influencer summary">
      <button
        type="button"
        className={`ugc-kpi-cell is-interactive${allAccountsActive ? ' is-active' : ''}`}
        aria-pressed={allAccountsActive}
        title="Total non-archived social media accounts across active creators."
        onClick={() => onFilter?.({ view: 'accounts', status: 'active', platform: '', verification: '', synchronization: '', page: 1 })}
      >
        <div className="ugc-kpi-head">
          <span>Registered accounts</span>
          <LuLayers size={15} aria-hidden="true" />
        </div>
        <strong className="ugc-kpi-value">{num(metrics.totalAccounts)}</strong>
        <em className="ugc-kpi-sub">
          {metrics.activeCreators != null
            ? `Active across ${formatNumber(metrics.activeCreators)} creators`
            : 'Non-archived social accounts'}
        </em>
      </button>

      <button
        type="button"
        className={`ugc-kpi-cell is-interactive is-ig${igActive ? ' is-active' : ''}`}
        aria-pressed={igActive}
        title="Non-archived registered Instagram accounts."
        onClick={() => onFilter?.({ platform: igActive ? '' : 'instagram', synchronization: '', page: 1 })}
      >
        <div className="ugc-kpi-head">
          <span>Instagram accounts</span>
          <InstagramLogo size={15} />
        </div>
        <strong className="ugc-kpi-value">{num(metrics.igCount)}</strong>
        <em className="ugc-kpi-sub">{shareText(metrics.igCount, metrics.totalAccounts)}</em>
      </button>

      <button
        type="button"
        className={`ugc-kpi-cell is-interactive is-yt${ytActive ? ' is-active' : ''}`}
        aria-pressed={ytActive}
        title="Non-archived registered YouTube accounts."
        onClick={() => onFilter?.({ platform: ytActive ? '' : 'youtube', synchronization: '', page: 1 })}
      >
        <div className="ugc-kpi-head">
          <span>YouTube accounts</span>
          <YouTubeLogo size={15} />
        </div>
        <strong className="ugc-kpi-value">{num(metrics.ytCount)}</strong>
        <em className="ugc-kpi-sub">{shareText(metrics.ytCount, metrics.totalAccounts)}</em>
      </button>

      <button
        type="button"
        className={`ugc-kpi-cell is-interactive is-verified${verifiedActive ? ' is-active' : ''}`}
        aria-pressed={verifiedActive}
        title="GuideXpert stored identity verification across platforms, distinct from platform verification badges."
        onClick={() => onFilter?.({ verification: verifiedActive ? '' : 'verified', page: 1 })}
      >
        <div className="ugc-kpi-head">
          <span>Verified accounts</span>
          <LuBadgeCheck size={15} aria-hidden="true" />
        </div>
        <strong className="ugc-kpi-value">{num(metrics.verifiedCount)}</strong>
        <em className="ugc-kpi-sub">
          {metrics.pendingCount != null
            ? `${formatNumber(metrics.pendingCount)} pending · GuideXpert ID`
            : 'GuideXpert identity stored'}
        </em>
      </button>

      <button
        type="button"
        className={`ugc-kpi-cell is-interactive${trackingActive ? ' is-active' : ''}`}
        aria-pressed={trackingActive}
        title="Eligible Instagram accounts with automatic synchronization enabled and active."
        onClick={() => onFilter?.({
          platform: trackingActive ? '' : 'instagram',
          synchronization: trackingActive ? '' : 'enabled',
          page: 1,
        })}
      >
        <div className="ugc-kpi-head">
          <span>Automatic tracking</span>
          <LuRefreshCw size={15} aria-hidden="true" />
        </div>
        <strong className="ugc-kpi-value">{num(metrics.autoEnabled)}</strong>
        <em className="ugc-kpi-sub">{trackingDetail}</em>
      </button>

      <article className="ugc-kpi-cell" title="Unique stored posts, reels, images, carousels, and videos associated with active accounts (collaborative posts counted once).">
        <div className="ugc-kpi-head">
          <span>Total collected content</span>
          <LuLibrary size={15} aria-hidden="true" />
        </div>
        <strong className="ugc-kpi-value">{num(metrics.collectedTotal)}</strong>
        <em className="ugc-kpi-sub">{contentDetail}</em>
      </article>
    </section>
  );
}
