import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  getUgcComparison,
  getUgcComparisonHistory,
  getUgcComparisonHistoryItem,
  getUgcGenreDiscovery,
  listUgcAnalyticsCreators,
  postUgcComparisonAi,
  postUgcComparisonRefresh,
} from '../../../utils/adminApi';
import AddInfluencerDialog from './comparison/AddInfluencerDialog';
import AiAnalysisWorkspace from './comparison/AiAnalysisWorkspace';
import CampaignBriefWorkspace from './comparison/CampaignBriefWorkspace';
import CampaignIntelligence from './comparison/CampaignIntelligence';
import ComparisonHeader from './comparison/ComparisonHeader';
import ComparisonWorkspace from './comparison/ComparisonWorkspace';
import DiscoveryWorkspace from './comparison/DiscoveryWorkspace';
import MethodologyDisclosure from './comparison/MethodologyDisclosure';
import SavedReportsDrawer from './comparison/SavedReportsDrawer';
import SelectedSubjects from './comparison/SelectedSubjects';
import WorkspaceNav from './comparison/WorkspaceNav';
import {
  EMPTY_DISCOVERY,
  EMPTY_REQUIREMENTS,
  FILTER_KEYS,
  MAX_SUBJECTS,
} from './comparison/constants';
import { creatorIdForToken, parseSubjects } from './comparison/helpers';
import './comparison/comparisonStudio.css';

const EMPTY_RESULT = { key: '', report: null, error: '', loading: false };

// When the outcome of a paid request is unknown the server says so; surface it instead of hiding the possible charge.
function failureMessage(response, fallback) {
  const base = response.message || fallback;
  return response.data?.mayIncurAiExpenditure === true
    ? `${base} The provider may have processed this request and it may have incurred AI expenditure.`
    : base;
}

export default function ComparisonPage() {
  const [params, setParams] = useSearchParams();
  const subjectKey = params.get('subjects') || '';
  const subjects = useMemo(() => parseSubjects(subjectKey), [subjectKey]);
  const comparisonKey = ['subjects', 'platform', 'ownership', 'format', 'from', 'to', 'cutoff', 'tz']
    .map((key) => params.get(key) || '')
    .join('|');

  const [workspace, setWorkspace] = useState('compare');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [reportsOpen, setReportsOpen] = useState(false);
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [directoryPlatform, setDirectoryPlatform] = useState(() => params.get('platform') || '');
  const [draft, setDraft] = useState(() => ({
    platform: params.get('platform') || '',
    ownership: params.get('ownership') || 'associated',
    format: params.get('format') || '',
    from: params.get('from') || '',
    to: params.get('to') || '',
    cutoff: params.get('cutoff') || '',
    tz: params.get('tz') || 'Asia/Kolkata',
    q: params.get('q') || '',
  }));
  const [directory, setDirectory] = useState([]);
  const [directoryPage, setDirectoryPage] = useState(1);
  const [directoryTotal, setDirectoryTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [result, setResult] = useState(EMPTY_RESULT);
  const [objective, setObjective] = useState('educational_campaigns');
  const [requirements, setRequirements] = useState(EMPTY_REQUIREMENTS);
  const [discoveryDraft, setDiscoveryDraft] = useState(EMPTY_DISCOVERY);
  const [discovery, setDiscovery] = useState(null);
  const [discovering, setDiscovering] = useState(false);
  const [aiReport, setAiReport] = useState(null);
  const [aiError, setAiError] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMeta, setAiMeta] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      if (directoryPage === 1) setSearching(true);
      else setLoadingMore(true);
      listUgcAnalyticsCreators({
        q: draft.q || undefined,
        platform: directoryPlatform || undefined,
        page: directoryPage,
        pageSize: 8,
      }, undefined, { signal: controller.signal }).then((response) => {
        if (controller.signal.aborted) return;
        const creators = response.success ? response.data.creators || [] : [];
        setDirectory((previous) => {
          if (directoryPage === 1) return creators;
          const seen = new Set(previous.map((creator) => creator.creatorId));
          return [...previous, ...creators.filter((creator) => !seen.has(creator.creatorId))];
        });
        setDirectoryTotal(response.success
          ? Number(response.data?.total ?? creators.length)
          : creators.length);
        setSearching(false);
        setLoadingMore(false);
      }).catch((error) => {
        if (error?.name === 'AbortError') return;
        setSearching(false);
        setLoadingMore(false);
      });
    }, directoryPage === 1 ? 250 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft.q, directoryPlatform, directoryPage]);

  useEffect(() => {
    if (subjects.length < 2) {
      setResult({ key: comparisonKey, report: null, error: '', loading: false });
      return undefined;
    }
    const controller = new AbortController();
    const platform = params.get('platform') || undefined;
    const ownership = params.get('ownership') || undefined;
    const format = params.get('format') || undefined;
    const publishedFrom = params.get('from') || undefined;
    const publishedTo = params.get('to') || undefined;
    const observedAt = params.get('cutoff') || undefined;
    const timezoneParam = params.get('tz') || undefined;

    setResult({ key: comparisonKey, report: null, error: '', loading: true });
    getUgcComparison({
      subjects: subjects.join(','),
      platform,
      ownership,
      format,
      publishedFrom,
      publishedTo,
      observedAt,
      timezone: timezoneParam,
    }, undefined, { signal: controller.signal }).then((response) => {
      if (controller.signal.aborted || response.aborted) return;
      if (!response.success) {
        setResult({
          key: comparisonKey,
          report: null,
          error: response.message || 'The comparison could not be loaded.',
          loading: false,
        });
        return;
      }
      setResult({ key: comparisonKey, report: response.data, error: '', loading: false });
    }).catch((error) => {
      if (error?.name === 'AbortError') return;
      setResult({
        key: comparisonKey,
        report: null,
        error: 'The comparison could not be loaded.',
        loading: false,
      });
    });
    return () => controller.abort();
    // comparisonKey encodes subjects + every analytical filter used above.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional URL fingerprint dependency
  }, [comparisonKey]);

  useEffect(() => {
    const controller = new AbortController();
    getUgcComparisonHistory({ limit: 12 }, undefined, { signal: controller.signal }).then((response) => {
      if (controller.signal.aborted || response.aborted) return;
      if (response.success) setHistory(response.data?.comparisons || response.comparisons || []);
    }).catch(() => {});
    return () => controller.abort();
  }, [aiReport?.id]);

  function write(patch) {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => {
      if (value == null || value === '') next.delete(key);
      else next.set(key, value);
    });
    setParams(next);
  }

  function toggleSubject(token) {
    if (!token) return { ok: false, reason: 'invalid' };
    if (subjects.includes(token)) {
      write({ subjects: subjects.filter((item) => item !== token).join(',') });
      return { ok: true, removed: true };
    }
    if (subjects.length >= MAX_SUBJECTS) return { ok: false, reason: 'limit' };
    const creatorId = creatorIdForToken(token, directory);
    if (creatorId) {
      const conflict = subjects.find((existing) => (
        existing !== token && creatorIdForToken(existing, directory) === creatorId
      ));
      if (conflict) return { ok: false, reason: 'scope_conflict' };
    }
    write({ subjects: [...subjects, token].join(',') });
    return { ok: true };
  }

  function clearSubjects() {
    write({ subjects: '' });
  }

  function updateDirectorySearch(q) {
    setDraft((current) => ({ ...current, q }));
    if (directoryPage !== 1) setDirectoryPage(1);
  }

  function updateDirectoryPlatform(platform) {
    setDirectoryPlatform(platform);
    if (directoryPage !== 1) setDirectoryPage(1);
  }

  function openSelector() {
    if (directoryPage !== 1) setDirectoryPage(1);
    setSelectorOpen(true);
  }

  function applyFilters(event) {
    event.preventDefault();
    write({
      platform: draft.platform,
      ownership: draft.ownership,
      format: draft.format,
      from: draft.from,
      to: draft.to,
      cutoff: draft.cutoff,
      tz: draft.tz,
      q: draft.q,
    });
    setFiltersOpen(false);
  }

  function resetFilters() {
    const nextDraft = {
      platform: '',
      ownership: 'associated',
      format: '',
      from: '',
      to: '',
      cutoff: '',
      tz: 'Asia/Kolkata',
      q: draft.q,
    };
    setDraft(nextDraft);
    write(Object.fromEntries(FILTER_KEYS.map((key) => [key, ''])));
    setFiltersOpen(false);
  }

  function clearFilterKey(key) {
    const nextDraft = {
      ...draft,
      [key]: key === 'ownership' ? 'associated' : key === 'tz' ? 'Asia/Kolkata' : '',
    };
    setDraft(nextDraft);
    write({ [key]: key === 'ownership' || key === 'tz' ? '' : '' });
  }

  async function runDiscovery(event) {
    event.preventDefault();
    setDiscovering(true);
    const response = await getUgcGenreDiscovery({
      dominantGenre: discoveryDraft.dominantGenre || undefined,
      secondaryGenre: discoveryDraft.secondaryGenre || undefined,
      detailedGenre: discoveryDraft.detailedGenre || undefined,
      topic: discoveryDraft.topic || undefined,
      keyword: discoveryDraft.keyword || undefined,
      language: discoveryDraft.language || undefined,
      contentIntent: discoveryDraft.contentIntent || undefined,
      contentFormat: discoveryDraft.contentFormat || undefined,
      platform: discoveryDraft.platform || undefined,
      followerMin: discoveryDraft.followerMin || undefined,
      followerMax: discoveryDraft.followerMax || undefined,
    });
    setDiscovery(response);
    setDiscovering(false);
  }

  async function generateAi() {
    if (aiBusy || subjects.length < 2) return;
    setAiBusy(true);
    setAiError('');
    setAiMeta(null);
    const payload = {
      subjects,
      objective,
      ownership: params.get('ownership') || undefined,
      platform: params.get('platform') || undefined,
      format: params.get('format') || undefined,
      publishedFrom: params.get('from') || undefined,
      publishedTo: params.get('to') || undefined,
      observedAt: params.get('cutoff') || undefined,
      timezone: params.get('tz') || undefined,
      requirements: {
        campaignDescription: requirements.campaignDescription || undefined,
        desiredGenres: requirements.desiredGenres
          ? requirements.desiredGenres.split(',').map((item) => item.trim()).filter(Boolean)
          : undefined,
        desiredTopics: requirements.desiredTopics
          ? requirements.desiredTopics.split(',').map((item) => item.trim()).filter(Boolean)
          : undefined,
        desiredLanguage: requirements.desiredLanguage || undefined,
        preferredFormat: requirements.preferredFormat || undefined,
        targetPerformance: requirements.targetPerformance || undefined,
        constraints: requirements.constraints
          ? requirements.constraints.split(',').map((item) => item.trim()).filter(Boolean)
          : undefined,
        budget: requirements.budget || undefined,
      },
    };
    const response = await postUgcComparisonAi(payload);
    setAiBusy(false);
    if (!response.success) {
      setAiError(failureMessage(response, 'The AI comparison could not be generated.'));
      setWorkspace('ai');
      return;
    }
    setAiReport(response.comparison || response.data?.comparison || null);
    setAiMeta({
      cached: response.cached === true || response.reusedExistingReport === true,
      mayIncurAiExpenditure: response.mayIncurAiExpenditure === true,
    });
    setWorkspace('ai');
  }

  async function openHistory(id) {
    setAiError('');
    const response = await getUgcComparisonHistoryItem(id);
    if (!response.success) {
      setAiError(response.message || 'The saved comparison could not be opened.');
      return;
    }
    setAiReport(response.comparison || response.data?.comparison || null);
    setAiMeta({ cached: true, mayIncurAiExpenditure: false, fromHistory: true });
    setReportsOpen(false);
    setWorkspace('ai');
  }

  async function refreshHistory(id) {
    if (aiBusy) return;
    setAiBusy(true);
    setAiError('');
    const response = await postUgcComparisonRefresh(id);
    setAiBusy(false);
    if (!response.success) {
      setAiError(failureMessage(response, 'Updated analysis was refused.'));
      return;
    }
    setAiReport(response.comparison || response.data?.comparison || null);
    setAiMeta({
      cached: response.cached === true,
      mayIncurAiExpenditure: response.mayIncurAiExpenditure === true,
      refreshed: true,
    });
    setReportsOpen(false);
    setWorkspace('ai');
  }

  const timezone = params.get('tz') || draft.tz || 'Asia/Kolkata';
  const search = params.toString();
  const keyMatches = result.key === comparisonKey;
  const activeReport = subjects.length >= 2 && keyMatches ? result.report : null;
  const activeError = subjects.length >= 2 && keyMatches ? result.error : '';
  const activeLoading = subjects.length >= 2 && (!keyMatches || result.loading);
  const applied = {
    platform: params.get('platform') || '',
    ownership: params.get('ownership') || 'associated',
    format: params.get('format') || '',
    from: params.get('from') || '',
    to: params.get('to') || '',
    cutoff: params.get('cutoff') || '',
    tz: params.get('tz') || 'Asia/Kolkata',
  };

  const campaign = (
    <CampaignIntelligence
      objective={objective}
      requirements={requirements}
      subjects={subjects}
      aiBusy={aiBusy}
      aiMeta={aiMeta}
      onEditBrief={() => setWorkspace('campaign')}
      onGenerate={generateAi}
    />
  );

  return (
    <div className="ugc-comparison">
      <ComparisonHeader onOpenReports={() => setReportsOpen(true)} />
      <WorkspaceNav active={workspace} onChange={setWorkspace} />

      <SelectedSubjects
        subjects={subjects}
        report={activeReport}
        directory={directory}
        timezone={timezone}
        search={search}
        onAdd={openSelector}
        onRemove={toggleSubject}
        onClear={clearSubjects}
      />

      {workspace === 'compare' ? (
        <ComparisonWorkspace
          subjects={subjects}
          report={activeReport}
          loading={activeLoading}
          error={activeError}
          timezone={timezone}
          filtersOpen={filtersOpen}
          onFiltersToggle={setFiltersOpen}
          draft={draft}
          setDraft={setDraft}
          applied={applied}
          onApplyFilters={applyFilters}
          onResetFilters={resetFilters}
          onClearFilterKey={clearFilterKey}
          onAdd={openSelector}
          campaign={campaign}
        />
      ) : null}

      {workspace === 'discovery' ? (
        <DiscoveryWorkspace
          draft={discoveryDraft}
          setDraft={setDiscoveryDraft}
          discovery={discovery}
          discovering={discovering}
          onRun={runDiscovery}
          subjects={subjects}
          onAddSubject={toggleSubject}
          onGoCompare={() => setWorkspace('compare')}
        />
      ) : null}

      {workspace === 'campaign' ? (
        <CampaignBriefWorkspace
          objective={objective}
          setObjective={setObjective}
          requirements={requirements}
          setRequirements={setRequirements}
          subjects={subjects}
          directory={directory}
          report={activeReport}
        />
      ) : null}

      {workspace === 'ai' ? (
        <AiAnalysisWorkspace
          aiReport={aiReport}
          aiError={aiError}
          aiMeta={aiMeta}
          aiBusy={aiBusy}
          subjects={subjects}
          onGenerate={generateAi}
          onOpenReports={() => setReportsOpen(true)}
        />
      ) : null}

      <MethodologyDisclosure
        warnings={activeReport?.warnings}
        aiLimitations={aiReport?.result?.limitations}
      />

      <SavedReportsDrawer
        open={reportsOpen}
        onClose={() => setReportsOpen(false)}
        history={history}
        timezone={timezone}
        aiBusy={aiBusy}
        onOpen={openHistory}
        onRefresh={refreshHistory}
      />

      <AddInfluencerDialog
        open={selectorOpen}
        onClose={() => setSelectorOpen(false)}
        directory={directory}
        searching={searching}
        subjects={subjects}
        draftQ={draft.q}
        onSearchChange={updateDirectorySearch}
        platformFilter={directoryPlatform}
        onPlatformFilter={updateDirectoryPlatform}
        onToggleSubject={toggleSubject}
        onClear={clearSubjects}
        timezone={timezone}
        total={directoryTotal}
        loadingMore={loadingMore}
        onLoadMore={() => setDirectoryPage((page) => page + 1)}
      />
    </div>
  );
}
