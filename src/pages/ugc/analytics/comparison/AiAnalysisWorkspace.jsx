import { LuSparkles } from 'react-icons/lu';
import { MIN_COMPARE_SUBJECTS } from './constants';
import OriginalLinkActions from '../../OriginalLink.jsx';

export default function AiAnalysisWorkspace({
  aiReport,
  aiError,
  aiMeta,
  aiBusy,
  subjects,
  onGenerate,
  onOpenReports,
}) {
  const ready = subjects.length >= MIN_COMPARE_SUBJECTS;
  const result = aiReport?.result;
  const supporting = new Map((aiReport?.supportingContent || []).map((row) => [String(row.contentId), row]));

  return (
    <section className="ugc-cmp-panel" aria-label="AI analysis workspace" id="cmp-panel-ai" role="tabpanel">
      <div className="ugc-cmp-panel-head">
        <div>
          <h2>AI analysis</h2>
          <p>Stored reports only. Opening this workspace never starts a model request.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="ugc-cmp-btn" onClick={onOpenReports}>Saved reports</button>
          <button
            type="button"
            className="ugc-cmp-btn is-lavender"
            aria-label="Generate AI Comparison"
            disabled={aiBusy || !ready}
            onClick={onGenerate}
          >
            {aiBusy ? 'Generating…' : 'Generate AI comparison'}
          </button>
        </div>
      </div>

      {aiError ? <div className="ugc-cmp-alert" role="alert">{aiError}</div> : null}

      {!aiReport ? (
        <div className="ugc-cmp-empty" role="status">
          <div className="ugc-cmp-empty-icon" aria-hidden="true">
            <LuSparkles size={20} />
          </div>
          <strong>No AI comparison available</strong>
          <p>AI analysis appears after an authorized comparison has been explicitly generated and stored.</p>
          <p className="ugc-cmp-intel-note">
            {!ready
              ? 'Select at least two subjects, then use Generate AI comparison when financial admission permits.'
              : 'Live execution remains gated by UGC_AI_COMPARISON_ENABLED and financial admission.'}
          </p>
        </div>
      ) : (
        <div className="ugc-cmp-ai-report">
          {aiReport.potentiallyOutdated ? (
            <p role="status" className="ugc-cmp-intel-note">
              This saved report may be outdated because underlying metrics changed. It was not regenerated automatically.
            </p>
          ) : null}
          {aiMeta?.cached || aiMeta?.fromHistory ? (
            <p className="ugc-cmp-intel-note">Opened from a stored report. Zero AI expenditure.</p>
          ) : null}

          {result?.executiveSummary ? (
            <div className="ugc-cmp-ai-block">
              <h3>Strategic analysis</h3>
              <p>{result.executiveSummary}</p>
            </div>
          ) : null}

          {(result?.individualAnalyses || []).length ? (
            <div className="ugc-cmp-ai-block">
              <h3>Subject-specific observations</h3>
              <div className="ugc-cmp-ai-subjects">
                {(result.individualAnalyses || []).map((row) => (
                  <article key={row.subjectKey} className="ugc-cmp-ai-subject">
                    <strong>{row.subjectKey}</strong>
                    <p>Suitability: {row.campaignSuitability}</p>
                    <p>Strengths: {(row.contentStrengths || []).join('; ') || 'none listed'}</p>
                    <p>Limitations: {(row.performanceLimitations || []).join('; ') || 'none listed'}</p>
                  </article>
                ))}
              </div>
            </div>
          ) : null}

          {result?.strategicRecommendations ? (
            <div className="ugc-cmp-ai-block">
              <h3>Recommendations</h3>
              <p>Shortlist: {(result.strategicRecommendations.shortlist || []).join(', ') || 'none'}</p>
              <p>Reasons: {(result.strategicRecommendations.reasons || []).join(' ')}</p>
              <p>Trade-offs: {(result.strategicRecommendations.tradeoffs || []).join(' ')}</p>
              <p>Campaign roles: {(result.strategicRecommendations.campaignRoles || []).join('; ') || 'none'}</p>
              <p>Suggested formats: {(result.strategicRecommendations.suggestedFormats || []).join(', ') || 'none'}</p>
            </div>
          ) : null}

          {(result?.limitations || []).length ? (
            <div className="ugc-cmp-ai-block">
              <h3>Data qualifications</h3>
              <ul className="ugc-cmp-meta-list">
                {(result.limitations || []).map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          ) : null}

          {(result?.evidenceReferences || []).length ? (
            <div className="ugc-cmp-ai-block">
              <h3>Supporting evidence</h3>
              <ul className="ugc-cmp-meta-list">
                {result.evidenceReferences.map((row) => {
                  const post = row.kind === 'post' ? supporting.get(String(row.id).replace(/^post:/, '')) : null;
                  return (
                    <li key={`${row.id}:${row.kind}`}>
                      {row.kind}: {row.id}
                      {post ? (
                        <>
                          {' '}
                          <OriginalLinkActions variant="text" permalink={post.permalink} platform={post.platform} format={post.format} />
                        </>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
