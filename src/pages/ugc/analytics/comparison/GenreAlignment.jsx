import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuArrowUpRight } from 'react-icons/lu';
import { Panel, SubjectLegend } from './Panel';
import { humanize, subjectRowsOf } from './helpers';

const MIN_CLASSIFIED_SAMPLE = 5;

function coverageFor(comparison, key) {
  return (comparison?.coverage || []).find((row) => row.subject === key) || null;
}

export default function GenreAlignment({ report }) {
  const [showAll, setShowAll] = useState(false);
  const rows = subjectRowsOf(report);
  const genreData = report?.genres;
  const present = genreData?.availability === 'present';

  const matrix = useMemo(() => {
    if (!present) return { genres: [], shared: new Set(), counts: new Map() };
    const shared = new Set(genreData?.comparison?.sharedGenres || []);
    const counts = new Map();
    const all = new Set();
    for (const subject of rows) {
      const reportForSubject = (genreData?.subjects || []).find((row) => row.subject === subject.key)?.report;
      const map = new Map();
      for (const item of reportForSubject?.primaryDistribution || []) {
        map.set(item.genre, item.count);
        all.add(item.genre);
      }
      counts.set(subject.key, map);
    }
    const genres = [...all].sort((left, right) => {
      const sharedDelta = Number(shared.has(right)) - Number(shared.has(left));
      if (sharedDelta !== 0) return sharedDelta;
      const leftTotal = rows.reduce((sum, subject) => sum + (counts.get(subject.key)?.get(left) || 0), 0);
      const rightTotal = rows.reduce((sum, subject) => sum + (counts.get(subject.key)?.get(right) || 0), 0);
      if (rightTotal !== leftTotal) return rightTotal - leftTotal;
      return left.localeCompare(right);
    });
    return { genres, shared, counts };
  }, [genreData, present, rows]);

  const limited = rows.some((subject) => {
    const coverage = coverageFor(genreData?.comparison, subject.key);
    return coverage && (coverage.classified < MIN_CLASSIFIED_SAMPLE || coverage.status === 'insufficient_sample');
  });

  const visibleGenres = showAll ? matrix.genres : matrix.genres.slice(0, 7);
  const legend = rows.map((row) => ({ key: row.key, name: row.creator?.displayName, color: row.color }));

  return (
    <Panel
      className="ugc-cmp-genres"
      title="Genre alignment"
      subtitle="Stored classifications only. Labels are not similarity scores."
      actions={(
        <Link className="ugc-cmp-text-link" to="/ugc/admin/genres">
          Open content intelligence
          <LuArrowUpRight size={13} aria-hidden="true" />
        </Link>
      )}
    >
      {!present ? (
        <div className="ugc-cmp-note" role="status">
          <strong>Classification coverage is unavailable</strong>
          <p>
            Genre classification is not available for this comparison. Missing content intelligence is not
            treated as campaign unsuitability.
          </p>
          <p className="ugc-cmp-note-meta">
            {genreData?.reason ? humanize(genreData.reason) : 'No stored classifications were found for the selected sample.'}
          </p>
        </div>
      ) : (
        <>
          <div className="ugc-cmp-genre-shared">
            <span>Shared primary genres</span>
            {matrix.shared.size ? (
              <ul>
                {[...matrix.shared].map((genre) => <li key={genre}>{humanize(genre)}</li>)}
              </ul>
            ) : (
              <p>No shared primary genres in stored classifications.</p>
            )}
          </div>

          <SubjectLegend subjects={legend} />

          <div className="ugc-cmp-table-scroll">
            <table className="ugc-cmp-genre-table">
              <thead>
                <tr>
                  <th scope="col">Genre</th>
                  {rows.map((subject) => {
                    const coverage = coverageFor(genreData?.comparison, subject.key);
                    return (
                      <th scope="col" key={subject.key} title={`${subject.creator?.displayName} classification coverage`}>
                        <i style={{ background: subject.color }} aria-hidden="true" />
                        <span>{subject.creator?.displayName || 'Creator'}</span>
                        <small>
                          {coverage ? `${coverage.classified} of ${coverage.content} classified` : 'Coverage unavailable'}
                        </small>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {visibleGenres.map((genre) => (
                  <tr key={genre}>
                    <th scope="row">
                      {humanize(genre)}
                      {matrix.shared.has(genre) ? <span className="ugc-cmp-shared-badge">Shared</span> : null}
                    </th>
                    {rows.map((subject) => {
                      const count = matrix.counts.get(subject.key)?.get(genre) || 0;
                      return (
                        <td key={subject.key} className={count ? undefined : 'is-empty'}>
                          {count ? (
                            <>
                              <i style={{ background: subject.color }} aria-hidden="true" />
                              <span>{count}</span>
                            </>
                          ) : (
                            <span title="No classified content for this genre">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {visibleGenres.length === 0 ? (
                  <tr>
                    <td colSpan={rows.length + 1} className="ugc-cmp-table-empty">
                      No primary genres are recorded for the selected sample.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          {matrix.genres.length > 7 ? (
            <button type="button" className="ugc-cmp-text-button" onClick={() => setShowAll((value) => !value)}>
              {showAll ? 'Show fewer genres' : `Show all ${matrix.genres.length} genres`}
            </button>
          ) : null}

          {limited ? (
            <p className="ugc-cmp-inline-warning" role="status">
              Some subjects have fewer than {MIN_CLASSIFIED_SAMPLE} classified items. Genre alignment is indicative only
              and does not establish campaign suitability.
            </p>
          ) : null}

          <p className="ugc-cmp-footnote">
            Counts show classified primary genres. {genreData?.comparison?.sampleNote || 'Unequal samples are not ranked.'}
          </p>
        </>
      )}
    </Panel>
  );
}
