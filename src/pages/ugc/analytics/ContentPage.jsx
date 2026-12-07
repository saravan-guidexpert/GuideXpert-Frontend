import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { LuArrowLeft } from 'react-icons/lu';
import { getUgcAnalyticsContent, getUgcContentPerformance } from '../../../utils/adminApi';
import { buildContentFixture } from './performanceFixture';
import { useUgcFilters } from './filters';
import ContentHero from './contentIntelligence/ContentHero';
import { EvidenceInspector, IntelligencePanel } from './contentIntelligence/ContentIntelligencePanels';
import ObservationHistory from './contentIntelligence/ContentHistory';
import { Associations, RelatedContent } from './contentIntelligence/ContentRelated';
import { CaptionDisclosure, Methodology, TechnicalProvenance } from './contentIntelligence/ContentDisclosures';
import ContentSkeleton from './contentIntelligence/ContentSkeleton';
import { classificationPresent, originalCaptionText } from './contentIntelligence/contentModel';
import './contentIntelligence/contentIntelligence.css';

function PageHeader({ accountId }) {
  return (
    <header className="cx-page-head">
      {accountId ? (
        <Link className="cx-back" to={`/ugc/admin/accounts/${accountId}`}>
          <LuArrowLeft size={14} aria-hidden="true" />
          Back to account
        </Link>
      ) : <span className="cx-back is-placeholder" aria-hidden="true">&nbsp;</span>}
      <h2 className="cx-page-title">Content intelligence</h2>
      <p className="cx-page-sub">Explore individual content performance, classification and supporting evidence.</p>
    </header>
  );
}

export default function UgcContentAnalyticsPage() {
  const { contentId } = useParams();
  const { filters } = useUgcFilters();
  const [params] = useSearchParams();
  const useFixture = params.get('performanceFixture') === '1';
  const timezone = filters.timezone || 'Asia/Kolkata';
  const detailKey = `${contentId}|${filters.observedAt}|${filters.timezone}`;
  const performanceKey = `${contentId}|${filters.timezone}`;
  const [detailState, setDetailState] = useState({ key: null, detail: null, error: '' });
  const [performanceState, setPerformanceState] = useState({ key: null, data: null, error: '' });
  const fixture = useMemo(() => (useFixture ? buildContentFixture() : null), [useFixture]);

  useEffect(() => {
    let active = true;
    getUgcAnalyticsContent(contentId, { observedAt: filters.observedAt || undefined, timezone: filters.timezone }).then((result) => {
      if (!active) return;
      setDetailState(result.success
        ? { key: detailKey, detail: result.data, error: '' }
        : { key: detailKey, detail: null, error: result.message || 'The content analytics could not be loaded.' });
    });
    return () => {
      active = false;
    };
  }, [contentId, filters.observedAt, filters.timezone, detailKey]);

  useEffect(() => {
    if (useFixture) return undefined;
    let active = true;
    getUgcContentPerformance(contentId, { timezone }).then((result) => {
      if (!active) return;
      if (!result || result.success === false) {
        const stale = result && (result.status === 404 || /not found|cannot get/i.test(result.message || ''));
        setPerformanceState({
          key: performanceKey,
          data: null,
          error: stale ? 'This API process does not expose historical performance yet.' : (result && result.message) || 'Stored post performance could not be loaded.',
        });
      } else {
        setPerformanceState({ key: performanceKey, data: result.data, error: '' });
      }
    });
    return () => {
      active = false;
    };
  }, [contentId, timezone, useFixture, performanceKey]);

  const loading = detailState.key !== detailKey;
  const { detail, error } = detailState;
  const performance = useFixture ? fixture : performanceState.data;
  const performanceError = useFixture ? '' : performanceState.error;
  const performanceLoading = !useFixture && performanceState.key !== performanceKey;

  let body;
  let accountId = null;
  if (loading) {
    body = <ContentSkeleton />;
  } else if (error || !detail) {
    body = (
      <div role="alert" className="cx-alert">
        <p>{error || 'The content analytics could not be loaded.'}</p>
        <Link className="cx-btn is-small" to="/ugc/admin/content">Back to Content Library</Link>
      </div>
    );
  } else {
    const classified = classificationPresent(detail.classification);
    accountId = detail.account?.id || null;
    body = (
      <>
        <ContentHero detail={detail} timezone={timezone} />
        <div className={`cx-workspace${classified ? '' : ' is-single'}`}>
          <IntelligencePanel classification={detail.classification} />
          {classified ? <EvidenceInspector detail={detail} timezone={timezone} /> : null}
        </div>
        <CaptionDisclosure caption={originalCaptionText(detail)} />
        <ObservationHistory
          history={detail.history}
          timezone={timezone}
          platform={detail.content.platform}
          performance={performance}
          performanceError={performanceError}
          performanceLoading={performanceLoading}
        />
        <RelatedContent related={detail.relatedContent} timezone={timezone} />
        <Associations detail={detail} />
        <Methodology detail={detail} timezone={timezone} />
        <TechnicalProvenance detail={detail} timezone={timezone} />
      </>
    );
  }

  return (
    <div className="cx">
      <PageHeader accountId={accountId} />
      {body}
    </div>
  );
}
