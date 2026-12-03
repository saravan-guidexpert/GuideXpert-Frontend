import { OBJECTIVES } from './constants';
import { labelForToken, objectiveLabel } from './helpers';

export default function CampaignBriefWorkspace({
  objective,
  setObjective,
  requirements,
  setRequirements,
  subjects,
  directory,
  report,
}) {
  const summaryBits = [
    requirements.desiredGenres,
    requirements.desiredTopics,
    requirements.desiredLanguage,
    requirements.preferredFormat,
  ].filter(Boolean);

  return (
    <section className="ugc-cmp-brief-grid" aria-label="Campaign brief workspace" id="cmp-panel-campaign" role="tabpanel">
      <div className="ugc-cmp-panel">
        <div className="ugc-cmp-panel-head">
          <div>
            <h2>Campaign requirements</h2>
            <p>Objectives stay local until Generate AI Comparison. Audience geography is never inferred from content language.</p>
          </div>
        </div>

        <div className="ugc-cmp-form-sections">
          <div className="ugc-cmp-form-section">
            <h3>Campaign objective</h3>
            <div className="ugc-cmp-form-grid">
              <label className="ugc-cmp-field is-full">
                <span>Objective</span>
                <select aria-label="Campaign objective" value={objective} onChange={(event) => setObjective(event.target.value)}>
                  {OBJECTIVES.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
              <label className="ugc-cmp-field is-full">
                <span>Campaign description</span>
                <textarea
                  aria-label="Campaign description"
                  value={requirements.campaignDescription}
                  onChange={(event) => setRequirements({ ...requirements, campaignDescription: event.target.value })}
                  rows={4}
                />
              </label>
            </div>
          </div>

          <div className="ugc-cmp-form-section">
            <h3>Creative direction</h3>
            <div className="ugc-cmp-form-grid">
              <label className="ugc-cmp-field">
                <span>Desired genres</span>
                <input
                  aria-label="Desired genres"
                  value={requirements.desiredGenres}
                  onChange={(event) => setRequirements({ ...requirements, desiredGenres: event.target.value })}
                  placeholder="Comma-separated"
                />
              </label>
              <label className="ugc-cmp-field">
                <span>Desired topics</span>
                <input
                  aria-label="Desired topics"
                  value={requirements.desiredTopics}
                  onChange={(event) => setRequirements({ ...requirements, desiredTopics: event.target.value })}
                  placeholder="Comma-separated"
                />
              </label>
              <label className="ugc-cmp-field">
                <span>Desired language</span>
                <input
                  aria-label="Desired language"
                  value={requirements.desiredLanguage}
                  onChange={(event) => setRequirements({ ...requirements, desiredLanguage: event.target.value })}
                />
              </label>
              <label className="ugc-cmp-field">
                <span>Preferred format</span>
                <input
                  aria-label="Preferred format"
                  value={requirements.preferredFormat}
                  onChange={(event) => setRequirements({ ...requirements, preferredFormat: event.target.value })}
                />
              </label>
            </div>
          </div>

          <div className="ugc-cmp-form-section">
            <h3>Performance requirements</h3>
            <div className="ugc-cmp-form-grid">
              <label className="ugc-cmp-field is-full">
                <span>Target performance</span>
                <input
                  aria-label="Target performance"
                  value={requirements.targetPerformance}
                  onChange={(event) => setRequirements({ ...requirements, targetPerformance: event.target.value })}
                />
              </label>
            </div>
          </div>

          <div className="ugc-cmp-form-section">
            <h3>Commercial considerations</h3>
            <div className="ugc-cmp-form-grid">
              <label className="ugc-cmp-field">
                <span>Budget</span>
                <input
                  aria-label="Campaign budget"
                  value={requirements.budget}
                  onChange={(event) => setRequirements({ ...requirements, budget: event.target.value })}
                />
              </label>
              <label className="ugc-cmp-field">
                <span>Constraints</span>
                <input
                  aria-label="Campaign constraints"
                  value={requirements.constraints}
                  onChange={(event) => setRequirements({ ...requirements, constraints: event.target.value })}
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      <aside className="ugc-cmp-panel ugc-cmp-summary" aria-label="Campaign brief summary">
        <div className="ugc-cmp-panel-head">
          <div>
            <h2>Brief summary</h2>
            <p>Local preview of entered requirements. This is not an AI assessment.</p>
          </div>
        </div>
        <dl>
          <div>
            <dt>Objective</dt>
            <dd>{objectiveLabel(objective, OBJECTIVES)}</dd>
          </div>
          <div>
            <dt>Description</dt>
            <dd>{requirements.campaignDescription || 'Not specified'}</dd>
          </div>
          <div>
            <dt>Creative direction</dt>
            <dd>{summaryBits.length ? summaryBits.join(' · ') : 'Not specified'}</dd>
          </div>
          <div>
            <dt>Performance</dt>
            <dd>{requirements.targetPerformance || 'Not specified'}</dd>
          </div>
          <div>
            <dt>Budget &amp; constraints</dt>
            <dd>
              {[requirements.budget, requirements.constraints].filter(Boolean).join(' · ') || 'Not specified'}
            </dd>
          </div>
          <div>
            <dt>Selected subjects</dt>
            <dd>
              {subjects.length
                ? subjects.map((token) => labelForToken(token, directory, report)).join('\n')
                : 'None selected'}
            </dd>
          </div>
        </dl>
      </aside>
    </section>
  );
}
