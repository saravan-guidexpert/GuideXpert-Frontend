import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LuChevronDown, LuCompass, LuUsers } from 'react-icons/lu';
import OriginalLinkActions from '../../OriginalLink.jsx';
import { resolveThumbnail } from '../../originalLink.js';
import { shortDate } from '../genre/constants';
import { PlatformMark } from './ContentHero';
import {
  formatLabel,
  humanize,
  ownershipEvidenceCopy,
  platformLabel,
  profileInfo,
  relatedCopy,
  relationshipLabel,
  shortId,
} from './contentModel';

const INITIAL_ITEMS = 4;
const TOPIC_LIMIT = 3;

function RelatedThumb({ item, to }) {
  const src = resolveThumbnail(item.thumbnail);
  const [broken, setBroken] = useState('');
  const showImage = Boolean(src) && broken !== src;
  return (
    <Link className="cx-related-thumb" to={to} tabIndex={-1} aria-hidden="true">
      {showImage ? (
        <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(src)} />
      ) : (
        <span className="cx-related-glyph">
          <PlatformMark platform={item.platform} size={16} />
          <b>{formatLabel(item.format)}</b>
        </span>
      )}
    </Link>
  );
}

function RelatedRow({ item, timezone }) {
  const to = `/ugc/admin/content/${item.contentId}`;
  const title = item.contentTitle || item.platformContentId || item.contentId;
  const topics = item.overlappingTopics || [];
  const date = item.publishedAt ? shortDate(item.publishedAt, timezone) : '';
  return (
    <li className="cx-related-item">
      <div className="cx-related-row">
      <RelatedThumb item={item} to={to} />
      <div className="cx-related-copy">
        <Link className="cx-related-title" to={to}>{title}</Link>
        <p className="cx-related-meta">
          <PlatformMark platform={item.platform} size={13} />
          <span>{platformLabel(item.platform)}</span>
          <i aria-hidden="true">{'\u00b7'}</i>
          <span>{formatLabel(item.format)}</span>
          {date ? <><i aria-hidden="true">{'\u00b7'}</i><span>{date}</span></> : null}
        </p>
        <ul className="cx-tags is-small" aria-label="Why this matched">
          {item.primaryGenre ? <li className="is-intelligence" title="Shared primary genre">{humanize(item.primaryGenre)}</li> : null}
          {topics.slice(0, TOPIC_LIMIT).map((topic) => <li key={topic} title="Shared topic">{topic}</li>)}
          {topics.length > TOPIC_LIMIT ? <li title="More shared topics">+{topics.length - TOPIC_LIMIT}</li> : null}
        </ul>
      </div>
      <div className="cx-related-actions">
        <Link className="cx-btn is-small" to={to}>Open analytics</Link>
        <OriginalLinkActions variant="text" permalink={item.permalink} platform={item.platform} format={item.format} />
      </div>
      </div>
    </li>
  );
}

/**
 * Stored-field matches only. The matching rule stays visible so these are not
 * mistaken for AI recommendations, and no similarity score is invented.
 */
export function RelatedContent({ related, timezone }) {
  const [expanded, setExpanded] = useState(false);
  const empty = relatedCopy(related);
  const items = empty ? [] : related.items;
  const shown = expanded ? items : items.slice(0, INITIAL_ITEMS);
  return (
    <section className="cx-panel cx-related" aria-label="Related content">
      <header className="cx-panel-head">
        <div>
          <h2 className="cx-heading"><LuCompass size={16} aria-hidden="true" className="cx-heading-icon" />Related content</h2>
          <p className="cx-subtle">
            Matched on a shared primary genre, with overlapping topics shown where they exist. Instagram only.
            This compares stored fields. It is not an AI recommendation.
          </p>
        </div>
        {items.length ? <span className="cx-panel-aside">{items.length} {items.length === 1 ? 'match' : 'matches'}</span> : null}
      </header>
      {empty ? <p className="cx-empty is-compact">{empty} No semantic search was used.</p> : (
        <>
          <ul className={`cx-related-list${shown.length === 1 ? ' is-single' : ''}`}>
            {shown.map((item) => <RelatedRow key={item.contentId} item={item} timezone={timezone} />)}
          </ul>
          {items.length > INITIAL_ITEMS ? (
            <button type="button" className="cx-link-button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
              {expanded ? 'Show fewer' : `Show all ${items.length} related items`}
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}

const OWNERSHIP_FALLBACK = 'A different owner id is evidence of an ownership difference. It is not proof of an official collaboration.';

/** Who the content is associated with, in words. Raw evidence keys live in Technical provenance. */
export function Associations({ detail }) {
  const { account, content } = detail;
  const profile = profileInfo(account);
  const rows = (detail.ownership || []).length
    ? detail.ownership
    : [{ accountId: account?.id, relationship: content.relationship, relationshipEvidence: content.relationshipEvidence }];
  const limitation = detail.dataQuality?.ownershipLimitation || OWNERSHIP_FALLBACK;

  return (
    <section className="cx-panel cx-associations" aria-label="Ownership and associations">
      <header className="cx-panel-head">
        <div>
          <h2 className="cx-heading"><LuUsers size={16} aria-hidden="true" className="cx-heading-icon" />Ownership and associations</h2>
          <p className="cx-subtle">How this content is tied to tracked accounts.</p>
        </div>
      </header>
      <ul className="cx-assoc-list">
        {rows.map((row) => {
          const primary = String(row.accountId) === String(account?.id);
          return (
            <li key={`${row.accountId}-${row.relationship}`}>
              <div>
                <strong>{relationshipLabel(row.relationship)}</strong>
                <p>{ownershipEvidenceCopy(row.relationshipEvidence)}</p>
              </div>
              <dl className="cx-assoc-meta">
                <div><dt>Platform</dt><dd>{platformLabel(account?.platform || content.platform)}</dd></div>
                <div>
                  <dt>{primary && profile?.handle ? 'Username' : 'Account ID'}</dt>
                  <dd className={primary && profile?.handle ? undefined : 'is-mono'}>{primary && profile?.handle ? profile.handle : shortId(row.accountId)}</dd>
                </div>
              </dl>
              {row.accountId ? (
                <div className="cx-assoc-links">
                  <Link className="cx-btn is-small" to={`/ugc/admin/accounts/${row.accountId}`}>View account analytics</Link>
                  {primary && profile ? <a className="cx-link" href={profile.href} target="_blank" rel="noopener noreferrer">Open profile</a> : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <details className="cx-disclosure is-flat">
        <summary><span>Ownership limitations</span><LuChevronDown size={15} aria-hidden="true" /></summary>
        <div className="cx-disclosure-body"><p className="cx-prose">{limitation}</p></div>
      </details>
    </section>
  );
}
