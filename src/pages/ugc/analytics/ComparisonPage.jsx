import { useEffect, useState } from 'react';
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
import AiAnalysisWorkspace from './comparison/AiAnalysisWorkspace';
import CampaignBriefWorkspace from './comparison/CampaignBriefWorkspace';
import CampaignIntelligence from './comparison/CampaignIntelligence';
import ComparisonHeader from './comparison/ComparisonHeader';
import ComparisonMatrix from './comparison/ComparisonMatrix';
import DiscoveryWorkspace from './comparison/DiscoveryWorkspace';
import MethodologyDisclosure from './comparison/MethodologyDisclosure';
import SavedReportsDrawer from './comparison/SavedReportsDrawer';
import SubjectBrowser from './comparison/SubjectBrowser';
import WorkspaceNav from './comparison/WorkspaceNav';
import {
  EMPTY_DISCOVERY,
  EMPTY_REQUIREMENTS,
  FILTER_KEYS,
  MAX_SUBJECTS,
} from './comparison/constants';
import { parseSubjects } from './comparison/helpers';
import './comparison/comparisonStudio.css';

export default function ComparisonPage() {
  const [params, setParams] = useSearchParams();
  const subjectKey = params.get('subjects') || '';
  const subjects = parseSubjects(subjectKey);
  const comparisonKey = ['subjects', 'platform', 'ownership', 'format', 'from', 'to', 'cutoff', 'tz']
    .map((key) => params.get(key) || '')
    .join('|');

  const [workspace, setWorkspace] = useState('compare');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [reportsOpen, setReportsOpen] = useState(false);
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
  const [searching, setSearching] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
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
      setSearching(true);
      listUgcAnalyticsCreators({
        q: draft.q || undefined,
        platform: directoryPlatform || undefined,
        pageSize: 8,
      }, undefined, { signal: controller.signal }).then((result) => {
        if (controller.signal.aborted) return;
        setDirectory(result.success ? result.data.creators || [] : []);
        setSearching(false);
      }).catch((err) => {
        if (err?.name === 'AbortError') return;
        setSearching(false);
      });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft.q, directoryPlatform]);

  useEffect(() => {
    if (subjects.length < 2) return undefined;
    const controller = new AbortController();
    const platform = params.get('platform') || undefined;
    const ownership = params.get('ownership') || undefined;
    const format = params.get('format') || undefined;
    const publishedFrom = params.get('from') || undefined;
    const publishedTo = params.get('to') || undefined;
    const observedAt = params.get('cutoff') || undefined;
    const timezoneParam = params.get('tz') || undefined;
    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setLoading(true);
      setError('');
    });
    getUgcComparison({
      subjects: subjects.join(','),
      platform,
      ownership,
      format,
      publishedFrom,
      publishedTo,
      observedAt,
      timezone: timezoneParam,
    }, undefined, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted || result.aborted) return;
      setLoading(false);
      if (!result.success) {
        setReport(null);
        setError(result.message || 'The comparison could not be loaded.');
        return;
      }
      setReport(result.data);
    }).catch((err) => {
      if (err?.name === 'AbortError') return;
      setLoading(false);
      setError('The comparison could not be loaded.');
    });
    return () => controller.abort();
    // comparisonKey encodes subjects + analytical filter params used above.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional URL fingerprint dependency
  }, [comparisonKey, subjectKey]);

  useEffect(() => {
    const controller = new AbortController();
    getUgcComparisonHistory({ limit: 12 }, undefined, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted || result.aborted) return;
      if (result.success) setHistory(result.data?.comparisons || result.comparisons || []);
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
    if (subjects.includes(token)) {
      write({ subjects: subjects.filter((item) => item !== token).join(',') });
      return;
    }
    if (subjects.length >= MAX_SUBJECTS) return;
    write({ subjects: [...subjects, token].join(',') });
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
    write(Object.fromEntries(FILTER_KEYS.map((key) => [key, key === 'ownership' ? '' : ''])));
    setFiltersOpen(false);
  }

  function clearFilterKey(key) {
    const nextDraft = { ...draft, [key]: key === 'ownership' ? 'associated' : key === 'tz' ? 'Asia/Kolkata' : '' };
    setDraft(nextDraft);
    write({ [key]: key === 'ownership' ? 'associated' : '' });
  }

  async function runDiscovery(event) {
    event.preventDefault();
    setDiscovering(true);
    const result = await getUgcGenreDiscovery({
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
    setDiscovery(result);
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
    const result = await postUgcComparisonAi(payload);
    setAiBusy(false);
    if (!result.success) {
      setAiError(result.message || 'The AI comparison could not be generated.');
      setWorkspace('ai');
      return;
    }
    setAiReport(result.comparison || result.data?.comparison || null);
    setAiMeta({
      cached: result.cached === true || result.reusedExistingReport === true,
      mayIncurAiExpenditure: result.mayIncurAiExpenditure === true,
    });
    setWorkspace('ai');
  }

  async function openHistory(id) {
    setAiError('');
    const result = await getUgcComparisonHistoryItem(id);
    if (!result.success) {
      setAiError(result.message || 'The saved comparison could not be opened.');
      return;
    }
    setAiReport(result.comparison || result.data?.comparison || null);
    setAiMeta({ cached: true, mayIncurAiExpenditure: false, fromHistory: true });
    setReportsOpen(false);
    setWorkspace('ai');
  }

  async function refreshHistory(id) {
    if (aiBusy) return;
    setAiBusy(true);
    setAiError('');
    const result = await postUgcComparisonRefresh(id);
    setAiBusy(false);
    if (!result.success) {
      setAiError(result.message || 'Updated analysis was refused.');
      return;
    }
    setAiReport(result.comparison || result.data?.comparison || null);
    setAiMeta({
      cached: result.cached === true,
      mayIncurAiExpenditure: result.mayIncurAiExpenditure === true,
      refreshed: true,
    });
    setReportsOpen(false);
    setWorkspace('ai');
  }

  const timezone = params.get('tz') || draft.tz || 'Asia/Kolkata';
  const search = params.toString();
  const activeReport = subjects.length < 2 ? null : report;
  const activeError = subjects.length < 2 ? '' : error;
  const activeLoading = subjects.length >= 2 && loading;
  const applied = {
    platform: params.get('platform') || '',
    ownership: params.get('ownership') || 'associated',
    format: params.get('format') || '',
    from: params.get('from') || '',
    to: params.get('to') || '',
    cutoff: params.get('cutoff') || '',
    tz: params.get('tz') || 'Asia/Kolkata',
  };

  return (
    <div className="ugc-comparison">
      <ComparisonHeader onOpenReports={() => setReportsOpen(true)} />
      <WorkspaceNav active={workspace} onChange={setWorkspace} />

      {workspace === 'compare' ? (
        <>
          <div className="ugc-cmp-workspace">
            <SubjectBrowser
              directory={directory}
              searching={searching}
              subjects={subjects}
              draftQ={draft.q}
              onSearchChange={(q) => setDraft({ ...draft, q })}
              platformFilter={directoryPlatform}
              onPlatformFilter={setDirectoryPlatform}
              onToggleSubject={toggleSubject}
              onClear={() => write({ subjects: '' })}
              timezone={timezone}
            />
            <ComparisonMatrix
              subjects={subjects}
              report={activeReport}
              loading={activeLoading}
              error={activeError}
              timezone={timezone}
              search={search}
              onRemoveSubject={(token) => write({ subjects: subjects.filter((item) => item !== token).join(',') })}
              filtersOpen={filtersOpen}
              onFiltersToggle={setFiltersOpen}
              draft={draft}
              setDraft={setDraft}
              applied={applied}
              onApplyFilters={applyFilters}
              onResetFilters={resetFilters}
              onClearFilterKey={clearFilterKey}
            />
          </div>
          <CampaignIntelligence
            objective={objective}
            requirements={requirements}
            subjects={subjects}
            aiBusy={aiBusy}
            aiMeta={aiMeta}
            onEditBrief={() => setWorkspace('campaign')}
            onGenerate={generateAi}
          />
        </>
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
    </div>
  );
}
