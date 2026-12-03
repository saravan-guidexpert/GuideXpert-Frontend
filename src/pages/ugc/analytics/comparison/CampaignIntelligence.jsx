import { LuSparkles } from 'react-icons/lu';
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
  const briefLine = [
    objectiveLabel(objective, OBJECTIVES),
    requirements.desiredGenres || null,
    requirements.preferredFormat || null,
  ].filter(Boolean).join(' · ');

  let availability = 'Live execution stays disabled until UGC_AI_COMPARISON_ENABLED and financial admission allow it.';
  if (!ready) availability = 'Select at least two influencers before generating AI analysis.';
  else if (aiBusy) availability = 'Generating AI comparison…';
  else if (aiMeta?.cached || aiMeta?.fromHistory) availability = 'Latest response reused a stored report. Zero AI expenditure.';
  else if (aiMeta?.mayIncurAiExpenditure) availability = 'This request may incur AI expenditure when live execution is enabled.';

  return (
    <section className="ugc-cmp-intel" aria-label="Campaign intelligence">
      <div className="ugc-cmp-intel-icon" aria-hidden="true">
        <LuSparkles size={16} />
      </div>
      <div className="ugc-cmp-intel-copy">
        <h2>Campaign intelligence</h2>
        <p>
          Campaign brief
          {briefLine ? `: ${briefLine}` : ' is ready to refine.'}
          {' '}
          AI analysis runs only after an explicit Generate AI Comparison action.
        </p>
        <p className="ugc-cmp-intel-note">{availability}</p>
      </div>
      <div className="ugc-cmp-intel-actions">
        <button type="button" className="ugc-cmp-btn" onClick={onEditBrief}>
          Edit brief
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
      </div>
    </section>
  );
}
