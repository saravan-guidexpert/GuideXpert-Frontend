export default function GenreCoverage({ genres, className = 'ugc-studio-card' }) {
  if (!genres) {
    return (
      <section className={className} aria-label="Genre coverage">
        <h2>Genre coverage</h2>
        <p>Genre classification is not in this response. No genre was assigned.</p>
      </section>
    );
  }
  const sample = genres.sample || {};
  const dominant = genres.dominant;
  const intelligence = genres.contentIntelligence;
  return (
    <section className={className} aria-label="Genre coverage">
      <h2>Genre coverage</h2>
      <p>{genres.sampleNote || 'Collected content is a sample, not the whole library.'}</p>
      {genres.availability === 'present' ? (
        <>
          <p>
            Dominant genre {dominant?.genre || 'unavailable'} ({dominant?.status || 'insufficient_sample'}).
            Classified {sample.classified ?? 0} of {sample.content ?? 0}. Unclassified {sample.unclassified ?? 0}. Review required {sample.reviewRequired ?? 0}. Queued {sample.pending ?? 0}.
          </p>
          <ul>
            {(genres.distribution || []).map((row) => (
              <li key={row.genre}>{row.name || row.genre}: {row.count}</li>
            ))}
          </ul>
          {(genres.secondary || []).length ? <p>Secondary genres: {genres.secondary.map((row) => row.genre).join(', ')}.</p> : null}
          {intelligence ? (
            <div aria-label="Content intelligence aggregates">
              <p>
                Content intelligence sample size {intelligence.sampleSize ?? 0}.
                {intelligence.nicheNote || (intelligence.nicheClaimAllowed === false
                  ? ' Sample size is below 5 classified posts; niche claims are not warranted.'
                  : '')}
              </p>
              {(intelligence.topics || []).length ? (
                <p>Topics: {intelligence.topics.map((row) => `${row.id} (${row.count})`).join(', ')}.</p>
              ) : null}
              {(intelligence.contentIntents || []).length ? (
                <p>Intents: {intelligence.contentIntents.map((row) => `${row.id} (${row.count})`).join(', ')}.</p>
              ) : null}
              {(intelligence.contentFormats || []).length ? (
                <p>Formats: {intelligence.contentFormats.map((row) => `${row.id} (${row.count})`).join(', ')}.</p>
              ) : null}
              {(intelligence.languages || []).length ? (
                <p>Languages: {intelligence.languages.map((row) => `${row.id} (${row.count})`).join(', ')}.</p>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <p>No stored genre classification is available ({genres.reason || 'no_stored_classification'}). No genre was invented for this account.</p>
      )}
    </section>
  );
}
