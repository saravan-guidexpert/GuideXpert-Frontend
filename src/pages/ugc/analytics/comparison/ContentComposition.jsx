import { Panel } from './Panel';
import { columnsOf, humanize, metricState } from './helpers';

const FORMAT_ORDER = ['reel', 'short', 'video', 'carousel', 'image', 'story', 'live', 'other'];

function formatColor(format) {
  const key = FORMAT_ORDER.includes(format) ? format : 'other';
  return `var(--compare-format-${key})`;
}

function formatName(format) {
  const label = humanize(format).toLowerCase();
  if (!label) return 'Unrecorded';
  return label;
}

function plural(count, format) {
  const name = formatName(format);
  if (count === 1) return `1 ${name}`;
  if (name.endsWith('s')) return `${count} ${name}`;
  return `${count} ${name}s`;
}

export default function ContentComposition({ report, subjects }) {
  const rows = columnsOf(report, subjects);
  const usedFormats = new Set();

  return (
    <Panel
      className="ugc-cmp-composition"
      title="Content composition"
      subtitle="Recorded formats in the collected sample."
      actions={<span className="ugc-cmp-panel-tag">Formats</span>}
    >
      {rows.length === 0 ? (
        <p className="ugc-cmp-note">No collected formats are available.</p>
      ) : (
        <div className="ugc-cmp-format-rows">
          {rows.map((column) => {
            const formats = [...(column.account.formats || [])]
              .filter((row) => row.count > 0)
              .sort((left, right) => {
                const leftIndex = FORMAT_ORDER.indexOf(left.format);
                const rightIndex = FORMAT_ORDER.indexOf(right.format);
                return (leftIndex < 0 ? 99 : leftIndex) - (rightIndex < 0 ? 99 : rightIndex);
              });
            formats.forEach((row) => usedFormats.add(row.format));
            const recorded = formats.reduce((sum, row) => sum + row.count, 0);
            const totalState = metricState(column.account.metrics?.collectedCount);
            const total = totalState.state === 'present' ? totalState.value : recorded;
            const name = column.multiAccount ? `${column.subjectName} · ${column.handle}` : column.subjectName;

            return (
              <article key={column.key} className="ugc-cmp-format-row">
                <header className="ugc-cmp-format-head">
                  <span className="ugc-cmp-format-subject">
                    <i style={{ background: column.color }} aria-hidden="true" />
                    {name}
                  </span>
                  <span className="ugc-cmp-format-total">
                    {totalState.state === 'present' ? `${totalState.text} collected` : 'Collected total unavailable'}
                  </span>
                </header>

                {formats.length === 0 ? (
                  <p className="ugc-cmp-note">No content format breakdown is stored for this account.</p>
                ) : (
                  <>
                    <div
                      className="ugc-cmp-format-bar"
                      role="img"
                      aria-label={`${name}: ${formats.map((row) => plural(row.count, row.format)).join(', ')}`}
                    >
                      {formats.map((row) => (
                        <span
                          key={row.format}
                          className="ugc-cmp-format-segment"
                          style={{
                            width: `${recorded > 0 ? (row.count / recorded) * 100 : 0}%`,
                            background: formatColor(row.format),
                          }}
                          title={`${plural(row.count, row.format)} · ${Math.round((row.count / Math.max(recorded, 1)) * 100)}% of recorded formats`}
                        />
                      ))}
                    </div>
                    <ul className="ugc-cmp-format-counts">
                      {formats.map((row) => (
                        <li key={row.format}>
                          <i style={{ background: formatColor(row.format) }} aria-hidden="true" />
                          {plural(row.count, row.format)}
                        </li>
                      ))}
                    </ul>
                    {recorded < total ? (
                      <p className="ugc-cmp-format-note">
                        Formats recorded for {recorded} of {total} collected posts.
                      </p>
                    ) : null}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}

      {usedFormats.size ? (
        <ul className="ugc-cmp-format-legend" aria-label="Format legend">
          {FORMAT_ORDER.filter((format) => usedFormats.has(format)).map((format) => (
            <li key={format}>
              <i style={{ background: formatColor(format) }} aria-hidden="true" />
              {humanize(format)}
            </li>
          ))}
        </ul>
      ) : null}
    </Panel>
  );
}
