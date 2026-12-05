import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getUgcAnalyticsContent, getUgcContentPerformance } from '../../../utils/adminApi';
import PerformancePanel from './PerformancePanel';
import { buildContentFixture } from './performanceFixture';
import { formatPercent, formatTimestamp, metricText, textValue } from './format';
import { useUgcFilters } from './filters';
import { ObservationChart } from './charts';
import { ErrorState, Kpi, LoadingState, MetricValue } from './ui';
import OriginalLinkActions, { OriginalThumb } from '../OriginalLink.jsx';

function Chip({ children }) {
  return <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700">{children}</span>;
}

function Section({ title, children, label }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5" aria-label={label || title}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-3 space-y-2 text-sm text-slate-700">{children}</div>
    </section>
  );
}

export default function UgcContentAnalyticsPage() {
  const { contentId } = useParams();
  const { filters } = useUgcFilters();
  const [params] = useSearchParams();
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [performance, setPerformance] = useState(null);
  const [performanceError, setPerformanceError] = useState('');
  const [performanceLoading, setPerformanceLoading] = useState(true);
  const [captionOpen, setCaptionOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getUgcAnalyticsContent(contentId, { observedAt: filters.observedAt || undefined, timezone: filters.timezone }).then((result) => {
      if (!active) return;
      if (!result.success) setError(result.message || 'The content analytics could not be loaded.');
      else {
        setError('');
        setDetail(result.data);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [contentId, filters.observedAt, filters.timezone]);

  useEffect(() => {
    if (params.get('performanceFixture') === '1') {
      setPerformance(buildContentFixture());
      setPerformanceError('');
      setPerformanceLoading(false);
      return undefined;
    }
    let active = true;
    setPerformanceLoading(true);
    getUgcContentPerformance(contentId, { timezone: filters.timezone || 'Asia/Kolkata' }).then((result) => {
      if (!active) return;
      if (!result || result.success === false) {
        const stale = result && (result.status === 404 || /not found|cannot get/i.test(result.message || ''));
        setPerformance(null);
        setPerformanceError(stale ? 'This API process does not expose historical performance yet.' : (result && result.message) || 'Stored post performance could not be loaded.');
      } else {
        setPerformanceError('');
        setPerformance(result.data);
      }
      setPerformanceLoading(false);
    });
    return () => {
      active = false;
    };
  }, [contentId, filters.timezone, params]);

  if (loading) return <LoadingState label="Loading content analytics" />;
  if (error) return <ErrorState message={error} />;
  if (!detail) return <ErrorState message="The content analytics could not be loaded." />;
  const content = detail.content;
  const classification = detail.classification;
  const aiTitle = classification?.contentTitle || null;
  const displayTitle = aiTitle || textValue(content.title) || textValue(content.caption) || content.platformContentId;
  const originalCaption = detail.originalCaption?.availability === 'present'
    ? detail.originalCaption.value
    : textValue(content.caption);
  const mean = detail.engagement.viewBased?.meanOfIndividualRates;
  const languages = classification?.languages?.length
    ? classification.languages
    : (classification?.language ? [classification.language] : []);
  const coverage = classification?.evidenceCoverage;
  const related = detail.relatedContent;

  return (
    <div className="space-y-5">
      <header className="overflow-hidden rounded-lg border border-slate-200 bg-white p-5" aria-label="Content overview">
        <p className="text-xs uppercase tracking-wide text-slate-500">{content.platform} {content.format}</p>
        <h2 className="mt-1 break-words text-xl font-semibold [overflow-wrap:anywhere]">{displayTitle}</h2>
        {aiTitle ? <p className="mt-1 text-xs text-slate-500">AI title (stored classification). Influencer caption is separate below.</p> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {classification?.primaryGenre ? <Chip>{classification.primaryGenre}</Chip> : <Chip>not classified</Chip>}
          {classification?.detailedGenre ? <Chip>{classification.detailedGenre}</Chip> : null}
          {classification?.subgenre ? <Chip>{classification.subgenre}</Chip> : null}
          {classification?.status ? <Chip>{classification.status}</Chip> : null}
          {classification?.reviewStatus ? <Chip>review {classification.reviewStatus}</Chip> : null}
        </div>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Published</dt><dd>{formatTimestamp(content.publishedAt, filters.timezone)}</dd></div>
          <div><dt className="text-slate-500">Observed</dt><dd>{formatTimestamp(content.observedAt, filters.timezone)}</dd></div>
          <div><dt className="text-slate-500">Ownership</dt><dd>{content.relationship}</dd></div>
          <div><dt className="text-slate-500">Evidence</dt><dd>{content.relationshipEvidence || 'Unavailable'}</dd></div>
        </dl>
        <div className="mt-3 flex flex-wrap items-center gap-3" aria-label="Original content">
          <OriginalThumb thumbnail={content.thumbnail} platform={content.platform} format={content.format} size="md" />
          <OriginalLinkActions permalink={content.permalink} platform={content.platform} format={content.format} prominent />
        </div>
        <p className="mt-3 text-sm text-slate-600">{detail.dataQuality.ownershipLimitation}</p>
        <Link className="mt-3 inline-block text-sm underline" to={`/ugc/admin/accounts/${detail.account.id}`}>Back to account</Link>
      </header>

      <Section title="Performance" label="Content performance">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi label="Likes" value={<MetricValue metric={content.likes} />} />
          <Kpi label="Comments" value={<MetricValue metric={content.comments} />} />
          <Kpi label="Views" value={<MetricValue metric={content.views} />} />
          <Kpi label="Plays" value={<MetricValue metric={content.plays} />} />
        </div>
        <p>
          View-based engagement: {mean?.status === 'present' ? formatPercent(mean.value) : metricText({ availability: detail.engagement.viewBased?.status || 'missing' })}.
          {detail.dataQuality.historicalSufficiency !== 'present' ? ' Historical growth unavailable: only one observation.' : ''}
        </p>
        <p className="text-slate-500">Shares, saves, and reach are not fabricated when absent from storage.</p>
        <PerformancePanel data={performance} error={performanceError} loading={performanceLoading} title="Post performance" />
      </Section>

      <Section title="Content intelligence" label="Content intelligence">
        {classification?.availability === 'present' ? (
          <>
            <p>Primary {classification.primaryGenre}. Secondary {(classification.secondaryGenres || []).join(', ') || 'none'}.</p>
            <p>Subgenre {classification.subgenre || 'not stated'}.</p>
            <p>Detailed genre {classification.detailedGenre || 'not stated'}. Intent {classification.contentIntent || 'not stated'}. Format {classification.contentFormat || 'unknown'}.</p>
            <p>AI title: {classification.contentTitle || 'not stated'}.</p>
            <p>AI summary: {classification.contentSummary || 'not stated'}.</p>
            <p>Topics {(classification.topics || []).join(', ') || 'none'}. Languages {languages.join(', ') || 'not identified'}.</p>
            <p>Keywords {(classification.keywords || []).join(', ') || 'none'}.</p>
            {(classification.keyTakeaways || []).length ? (
              <ul aria-label="Key takeaways">
                {classification.keyTakeaways.map((item) => <li key={item}>{item}</li>)}
              </ul>
            ) : <p>Key takeaways: none stored.</p>}
            <p>{classification.explanation}</p>
          </>
        ) : (
          <p>{classification?.reason === 'queued'
            ? 'This post is queued for video genre classification. The genre screen shows the live status. No genre is assigned until that classification finishes.'
            : classification?.reason === 'classifying'
            ? 'Video genre classification is in progress. The genre screen shows the live status.'
            : classification?.reason === 'budget_blocked'
            ? 'This post is queued for genre classification and is processed automatically.'
            : classification?.reason === 'awaiting_historical_classification'
            ? 'This post was collected as part of a historical import and is waiting to join the video genre queue. No genre was assigned yet.'
            : `Genre classification is not available for this content (${classification?.reason || 'not_classified'}). No genre was assigned.`}</p>
        )}
      </Section>

      <Section title="Original caption" label="Original caption">
        {originalCaption ? (
          <>
            <button type="button" className="text-sm underline" onClick={() => setCaptionOpen((open) => !open)}>
              {captionOpen ? 'Hide influencer caption' : 'Show influencer caption'}
            </button>
            {captionOpen ? <p className="break-words whitespace-pre-wrap [overflow-wrap:anywhere]">{originalCaption}</p> : <p className="text-slate-500">Caption is collapsed. This is the influencer text, not the AI title or summary.</p>}
          </>
        ) : (
          <p>No influencer caption is stored.</p>
        )}
      </Section>

      <Section title="Observation history" label="Observation history">
        <div className="grid gap-4 lg:grid-cols-2">
          <ObservationChart title="Likes history" points={detail.history.likes} label="Likes" timezone={filters.timezone} />
          <ObservationChart title="Comments history" points={detail.history.comments} label="Comments" color="#9a3412" timezone={filters.timezone} />
          <ObservationChart title="Views history" points={detail.history.views} label="Views" color="#0f766e" timezone={filters.timezone} />
        </div>
      </Section>

      <Section title="Transparency" label="Classification transparency">
        {classification?.availability === 'present' ? (
          <>
            <p>Evidence level {classification.evidenceLevel}. Confidence {classification.confidenceIndicator || 'not stated'} ({classification.confidenceMeaning}).</p>
            <p>Missing evidence: {(classification.missingEvidence || []).join(', ') || 'none listed'}.</p>
            {coverage ? (
              <p>
                Evidence coverage — caption {coverage.caption ? 'yes' : 'no'}, frames {coverage.frames ? 'yes' : 'no'}, slides {coverage.slides ? 'yes' : 'no'}, transcript {coverage.transcript ? 'yes' : 'no'}, audio {coverage.audio ? 'yes' : 'no'}
                {coverage.note ? `. ${coverage.note}` : '.'}
              </p>
            ) : <p>Evidence coverage object is not stored on this row.</p>}
            <p>Review {classification.reviewStatus}. Version {classification.version}. Model {classification.modelId}. Prompt {classification.promptVersion}. Taxonomy {classification.taxonomyVersion}.</p>
            <p>Live inference is disabled. This page does not call OpenAI or Gemini.</p>
          </>
        ) : (
          <p>No classification transparency is available ({classification?.reason || 'not_classified'}).</p>
        )}
      </Section>

      <Section title="Related content" label="Related content">
        {related?.availability === 'present' && related.items?.length ? (
          <>
            <p>{related.matchingNote || 'Deterministic related matching on stored classifications.'}</p>
            <ul>
              {related.items.map((item) => (
                <li key={item.contentId}>
                  <Link to={`/ugc/admin/content/${item.contentId}`}>{item.contentTitle || item.platformContentId || item.contentId}</Link>
                  {' '}{item.primaryGenre}
                  {item.overlappingTopics?.length ? ` · topics ${item.overlappingTopics.join(', ')}` : ''}
                  {' '}
                  <OriginalLinkActions variant="text" permalink={item.permalink} platform={item.platform} format={item.format} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>Related content is unavailable ({related?.reason || related?.availability || 'empty'}). No semantic search was used.</p>
        )}
      </Section>

      {(detail.ownership || []).length ? (
        <Section title="Collaborators" label="Collaborators">
          <ul>
            {detail.ownership.map((row) => (
              <li key={`${row.accountId}-${row.relationship}`}>
                Account {row.accountId}: {row.relationship}{row.relationshipEvidence ? ` (${row.relationshipEvidence})` : ''}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </div>
  );
}
