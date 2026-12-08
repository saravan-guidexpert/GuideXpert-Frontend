import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import DiscoveryContentCard, { DiscoverySkeleton } from './DiscoveryContentCard';
import { discoveryPostFromSources } from './discoveryModel';

export default function GenreDiscovery({
  taxonomy,
  discovery,
  influencers,
  content,
  youtubeContent,
  records,
  loading,
}) {
  return (
    <section className="ugc-genre-panel ugc-genre-discovery" aria-label="Creator discovery">
      <div className="ugc-genre-panel-head">
        <div>
          <h2>Creator discovery<span className="ugc-genre-period" aria-hidden="true">.</span></h2>
          <p>Discover creators through their content and stored classifications.</p>
        </div>
        <p className="ugc-discovery-note">Stored-field matching</p>
      </div>

      {loading ? (
        <div className="ugc-discovery-feed" aria-hidden="true">
          <DiscoverySkeleton />
          <DiscoverySkeleton />
        </div>
      ) : null}

      <DiscoveryResults
        discovery={discovery}
        content={content}
        youtubeContent={youtubeContent}
        influencers={influencers}
        records={records}
        taxonomy={taxonomy}
        loading={loading}
      />

      <p className="ugc-genre-meta">Stored-field matching only. This is not semantic search. One matching post does not establish overall creator suitability. Missing follower, engagement, or freshness data stays insufficient.</p>
    </section>
  );
}

function DiscoveryResults({ discovery, content, youtubeContent, influencers, records, taxonomy, loading }) {
  const storedById = useMemo(() => {
    const map = new Map();
    (records || []).forEach((item) => {
      if (item?.contentId) map.set(String(item.contentId), item);
    });
    return map;
  }, [records]);
  const workspaceById = useMemo(() => {
    const map = new Map();
    (content || []).forEach((row) => {
      if (row?.id) map.set(String(row.id), row);
    });
    return map;
  }, [content]);

  if (loading) return null;

  const accounts = discovery?.success ? (discovery.data.influencers || []) : [];
  const matched = accounts.flatMap((account) => (account.matchedContent || []).map((item) => ({ account, item })));
  const reported = accounts.reduce((sum, account) => sum + (Number(account.matchedPosts) || 0), 0);
  const matchedKeys = new Set(matched.map(({ item }) => `${item.contentId}|${item.format || ''}|${item.permalink?.value || ''}`));
  // YouTube rows come from stored provider metadata, so they replace any classification-based rows.
  const videos = youtubeContent || [];
  const rows = videos.length
    ? [...(content || []).filter((row) => row.platform !== 'youtube'), ...videos.map((video) => ({ ...video, id: video.contentId }))]
    : (content || []);
  const sample = rows.filter((row) => !matchedKeys.has(`${row.id}|${row.format || ''}|${row.permalink?.value || ''}`));

  return (
    <>
      {discovery?.success ? (
        accounts.length === 0 ? (
          <div className="ugc-discovery-empty" role="status">
            <strong>No matching content</strong>
            <p>No creators matched these stored classification filters. Try adjusting the filters.</p>
          </div>
        ) : (
          <div>
            {matched.length ? (
              <div className="ugc-discovery-results-head">
                <h3>Matching content</h3>
                <p>
                  {reported > matched.length
                    ? `Showing ${matched.length} of ${reported} matched posts returned for these accounts`
                    : `${matched.length} in this response`}
                </p>
              </div>
            ) : null}
            <div className="ugc-discovery-groups">
              {accounts.map((account) => {
                const posts = account.matchedContent || [];
                return (
                  <section key={account.accountId} aria-label={account.displayName || 'Creator'}>
                    <p className="ugc-discovery-account">
                      {account.creatorId ? (
                        <Link to={`/ugc/admin/creators/${account.creatorId}`}>{account.displayName || 'Creator name not stored'}</Link>
                      ) : (
                        account.displayName || 'Creator name not stored'
                      )}
                      {account.platform === 'youtube' ? ' · YouTube' : account.platform === 'instagram' ? ' · Instagram' : ''}
                      {account.matchedPosts != null ? ` · matched posts ${account.matchedPosts}` : ''}
                      {account.platform === 'youtube' ? '' : ` · fit ${account.fit || 'unavailable'}`}
                      {account.reason ? ` (${account.reason})` : ''}
                      {account.platform === 'youtube' ? '' : ` · strong fit ${account.strong ? 'yes' : 'no'}`}
                    </p>
                    {(account.matchReasons || []).length ? (
                      <p className="ugc-genre-meta">
                        Reasons: {account.matchReasons.map((reason) => `${reason.kind === 'officialCategory' ? 'category' : reason.kind}=${reason.value}`).join(', ')}
                      </p>
                    ) : null}
                    {posts.length ? (
                      <div className="ugc-discovery-feed" aria-label="Matched posts">
                        {posts.map((item) => (
                          <DiscoveryContentCard
                            key={item.contentId}
                            post={discoveryPostFromSources({
                              source: item,
                              account,
                              stored: storedById.get(String(item.contentId)),
                              workspaceRow: workspaceById.get(String(item.contentId)),
                              taxonomy,
                            })}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="ugc-genre-meta">No matched posts were returned for this account.</p>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        )
      ) : discovery ? (
        <div className="ugc-discovery-empty" role="status">
          <strong>Discovery is unavailable</strong>
          <p>Influencer discovery is not available on this API process. No influencer was labeled.</p>
        </div>
      ) : null}

      {sample.length ? (
        <div>
          <div className="ugc-discovery-results-head">
            <h3>Stored content in view</h3>
            <p>{sample.length} in this view</p>
          </div>
          <div className="ugc-discovery-feed" aria-label="Stored content in view">
            {sample.map((row) => (
              <DiscoveryContentCard
                key={`content-${row.id}`}
                post={discoveryPostFromSources({
                  source: row.youtube ? row : { contentId: row.id, platform: row.platform, format: row.format, permalink: row.permalink },
                  account: null,
                  stored: storedById.get(String(row.id)),
                  workspaceRow: row,
                  taxonomy,
                })}
              />
            ))}
          </div>
        </div>
      ) : null}
      {(influencers || []).length ? (
        <p className="ugc-genre-meta">
          Creators in this sample:{' '}
          {influencers.map((row, index) => (
            <span key={`inf-${row.id}`}>
              {index ? ', ' : ''}
              <Link to={`/ugc/admin/creators/${row.id}`}>{row.label}</Link>
            </span>
          ))}
        </p>
      ) : null}
    </>
  );
}
