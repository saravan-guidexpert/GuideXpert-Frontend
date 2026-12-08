import { LuArrowRight, LuSparkles } from 'react-icons/lu';
import { MIN_COMPARE_SUBJECTS, OBJECTIVES } from './constants';
import { objectiveLabel } from './helpers';

export default function CampaignIntelligence({
  objective,
  requirements,
  subjects,
  aiBusy,
  aiMeta,
  onEditBrief,
  onGenerate,
}) {
  const ready = subjects.length >= MIN_COMPARE_SUBJECTS;
  const briefBits = [
    requirements.desiredGenres || null,
    requirements.preferredFormat || null,
    requirements.desiredLanguage || null,
  ].filter(Boolean);

  let availability = 'Live execution stays disabled until UGC_AI_COMPARISON_ENABLED and financial admission allow it.';
  if (!ready) availability = 'Select at least two influencers before generating AI analysis.';
  else if (aiBusy) availability = 'Generating AI comparison…';
  else if (aiMeta?.cached || aiMeta?.fromHistory) availability = 'Latest response reused a stored report. Zero AI expenditure.';
  else if (aiMeta?.mayIncurAiExpenditure) availability = 'This request may incur AI expenditure when live execution is enabled.';

  return (
    <section className="ugc-cmp-intel" aria-label="Campaign intelligence">
      <span className="ugc-cmp-intel-glow" aria-hidden="true" />
      <div className="ugc-cmp-intel-icon" aria-hidden="true">
        <LuSparkles size={18} />
      </div>
      <div className="ugc-cmp-intel-copy">
        <span className="ugc-cmp-intel-eyebrow">Campaign brief</span>
        <h2>Turn stored evidence into a campaign decision</h2>
        <p>
          {objectiveLabel(objective, OBJECTIVES)}
          {briefBits.length ? ` · ${briefBits.join(' · ')}` : ' · Add creative direction in the brief workspace.'}
        </p>
        <ul className="ugc-cmp-intel-chips" aria-label="Brief summary">
          <li>{objectiveLabel(objective, OBJECTIVES)}</li>
          {requirements.desiredTopics ? <li>{requirements.desiredTopics}</li> : null}
          {requirements.targetPerformance ? <li>{requirements.targetPerformance}</li> : null}
        </ul>
        <p className="ugc-cmp-intel-note">{availability}</p>
      </div>
      <div className="ugc-cmp-intel-actions">
        <button type="button" className="ugc-cmp-btn is-intel-ghost" onClick={onEditBrief}>
          Edit brief
          <LuArrowRight size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ugc-cmp-btn is-lavender"
          aria-label="Generate AI Comparison"
          disabled={aiBusy || !ready}
          onClick={onGenerate}
        >
          {aiBusy ? 'Generating…' : 'Generate AI comparison'}
        </button>
        <span className="ugc-cmp-intel-footnote">AI runs only after an explicit click.</span>
      </div>
    </section>
  );
}
