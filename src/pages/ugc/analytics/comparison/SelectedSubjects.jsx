import { Link } from 'react-router-dom';
import { LuArrowUpRight, LuPlus, LuX } from 'react-icons/lu';
import { MAX_SUBJECTS } from './constants';
import { PlatformGlyph, SubjectAvatar } from './Panel';
import {
  formatShortDate,
  subjectSummaries,
} from './helpers';

export default function SelectedSubjects({
  subjects,
  report,
  directory,
  timezone,
  search,
  onAdd,
  onRemove,
  onClear,
}) {
  const summaries = subjectSummaries(subjects, report, directory);
  const atLimit = subjects.length >= MAX_SUBJECTS;

  return (
    <section className="ugc-cmp-roster" aria-label="Selected influencers">
      <div className="ugc-cmp-roster-head">
        <div className="ugc-cmp-roster-title">
          <span className="ugc-cmp-roster-eyebrow">Comparison set</span>
          <strong>
            {subjects.length} of {MAX_SUBJECTS}
            <span> influencers selected</span>
          </strong>
        </div>
        <div className="ugc-cmp-roster-tools">
          <span className={`ugc-cmp-limit-pill${atLimit ? ' is-full' : ''}`}>
            {atLimit ? 'Selection full' : `${MAX_SUBJECTS - subjects.length} slot${MAX_SUBJECTS - subjects.length === 1 ? '' : 's'} open`}
          </span>
          {subjects.length ? (
            <button type="button" className="ugc-cmp-text-button" onClick={onClear}>
              Clear all
            </button>
          ) : null}
        </div>
      </div>

      <div className="ugc-cmp-roster-track">
        {summaries.map((subject) => (
          <article
            key={subject.token}
            className="ugc-cmp-roster-card"
            style={{ '--subject-color': `var(--compare-subject-${(subject.index % 5) + 1})` }}
          >
            <span className="ugc-cmp-roster-accent" aria-hidden="true" />
            <SubjectAvatar
              name={subject.name}
              avatarUrl={subject.avatarUrl}
              color="var(--subject-color)"
              size={38}
            />
            <div className="ugc-cmp-roster-copy">
              <strong title={subject.name}>{subject.name}</strong>
              <span className="ugc-cmp-roster-meta" title={subject.meta}>
                {subject.platform && subject.platform !== 'mixed' ? (
                  <PlatformGlyph platform={subject.platform} size={12} />
                ) : null}
                {subject.meta}
              </span>
              <span className="ugc-cmp-roster-observed">
                {subject.observedAt ? `Observed ${formatShortDate(subject.observedAt, timezone)}` : 'Observation date unavailable'}
              </span>
            </div>
            <div className="ugc-cmp-roster-actions">
              {subject.creatorId ? (
                <Link
                  className="ugc-cmp-icon-button"
                  aria-label={`Open creator profile for ${subject.name}`}
                  to={`/ugc/admin/creators/${subject.creatorId}${search ? `?${search}` : ''}`}
                >
                  <LuArrowUpRight size={14} aria-hidden="true" />
                </Link>
              ) : null}
              <button
                type="button"
                className="ugc-cmp-icon-button is-remove"
                aria-label={`Remove ${subject.name} from comparison`}
                onClick={() => onRemove(subject.token)}
              >
                <LuX size={14} aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}

        {!atLimit ? (
          <button type="button" className="ugc-cmp-roster-add" onClick={onAdd}>
            <span className="ugc-cmp-roster-add-icon" aria-hidden="true">
              <LuPlus size={16} />
            </span>
            <span>
              <strong>Add influencer</strong>
              <span>{subjects.length ? 'Creator or single account' : 'Start with a creator or account'}</span>
            </span>
          </button>
        ) : (
          <div className="ugc-cmp-roster-limit" role="status">
            <strong>Maximum reached</strong>
            <span>Remove an influencer to add another.</span>
          </div>
        )}
      </div>
    </section>
  );
}
