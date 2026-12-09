import { notifyAdminUnauthorized } from './authSession';
import { getApiBaseUrl } from './apiBaseUrl';

const ADMIN_TOKEN_KEY = 'guidexpert_admin_token';

/** Base URL used for admin API (e.g. to show on login page in dev). */
export function getAdminApiBaseUrl() {
  return getApiBaseUrl();
}

export function getStoredToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
  else localStorage.removeItem(ADMIN_TOKEN_KEY);
}

// UGC failures carry a server-side request reference. It is appended to the user-facing message so a support
// request can be matched to the structured server log. Only a short, safe token is ever shown.
function ugcRequestId(endpoint, data) {
  if (!String(endpoint).startsWith('/ugc')) return undefined;
  const id = data && typeof data.requestId === 'string' ? data.requestId : '';
  return /^[A-Za-z0-9._-]{8,64}$/.test(id) ? id : undefined;
}

export function withUgcReference(endpoint, data, message) {
  const id = ugcRequestId(endpoint, data);
  return id ? `${message} (Reference: ${id})` : message;
}

async function adminRequest(endpoint, options = {}, token = getStoredToken()) {
  const url = `${getApiBaseUrl()}/admin${endpoint}`;
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    ...options.headers,
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const config = { ...options, headers };
  if (options.signal) config.signal = options.signal;

  try {
    const response = await fetch(url, config);
    let data;
    try {
      data = await response.json();
    } catch {
      data = { message: 'Invalid response' };
    }
    if (!response.ok) {
      if (response.status === 401) {
        notifyAdminUnauthorized({ endpoint, status: 401 });
      }
      const fallbackMessage =
        response.status === 413
          ? 'File is too large for a single upload. Retrying in smaller parts…'
          : response.status === 405
          ? 'API route blocked (405). Redeploy the frontend with /api proxy rules or set VITE_API_URL to the backend /api URL.'
          : 'Request failed';
      return {
        success: false,
        message: withUgcReference(endpoint, data, data.message || fallbackMessage),
        status: response.status,
        code: typeof data.code === 'string' ? data.code : undefined,
        requestId: ugcRequestId(endpoint, data),
        data,
      };
    }
    return { success: true, data, status: response.status };
  } catch (error) {
    if (error.name === 'AbortError') return { success: false, aborted: true, status: 0 };
    const isNetworkError = error.message === 'Failed to fetch' || error.name === 'TypeError';
    const message = isNetworkError
      ? `Cannot reach server. Check API URL (${getApiBaseUrl()}) and network connectivity.`
      : (error.message || 'Network error');
    return {
      success: false,
      message,
      status: 0,
      error,
    };
  }
}


export const adminLoginWithPhone = async (phone) => {
  return adminRequest('/login-with-phone', {
    method: 'POST',
    body: JSON.stringify({ phone: String(phone ?? '').replace(/\D/g, '').slice(-10) }),
  }, null);
};

export const adminLogin = async (username, password) => {
  return adminRequest('/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  }, null);
};

/** GET /admin/ugc/status — metadata-only module status. Does not collect creators. */
export const getUgcStatus = async (token = getStoredToken()) => {
  return adminRequest('/ugc/status', { method: 'GET' }, token);
};

function ugcQuery(params) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : '';
}

export const listUgcCreators = async (params, token = getStoredToken()) => {
  return adminRequest(`/ugc/creators${ugcQuery(params)}`, { method: 'GET' }, token);
};

export const createUgcCreator = async (payload, token = getStoredToken()) => {
  return adminRequest('/ugc/creators', { method: 'POST', body: JSON.stringify(payload) }, token);
};

export const getUgcCreator = async (creatorId, token = getStoredToken()) => {
  return adminRequest(`/ugc/creators/${encodeURIComponent(creatorId)}`, { method: 'GET' }, token);
};

export const updateUgcCreator = async (creatorId, payload, token = getStoredToken()) => {
  return adminRequest(`/ugc/creators/${encodeURIComponent(creatorId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, token);
};

export const archiveUgcCreator = async (creatorId, token = getStoredToken()) => {
  return adminRequest(`/ugc/creators/${encodeURIComponent(creatorId)}/archive`, { method: 'POST', body: '{}' }, token);
};

export const restoreUgcCreator = async (creatorId, token = getStoredToken()) => {
  return adminRequest(`/ugc/creators/${encodeURIComponent(creatorId)}/restore`, { method: 'POST', body: '{}' }, token);
};

export const createUgcCreatorAccount = async (creatorId, payload, token = getStoredToken()) => {
  return adminRequest(`/ugc/creators/${encodeURIComponent(creatorId)}/accounts`, {
    method: 'POST',
    body: JSON.stringify(payload),
  }, token);
};

export const updateUgcCreatorAccount = async (creatorId, accountId, payload, token = getStoredToken()) => {
  return adminRequest(`/ugc/creators/${encodeURIComponent(creatorId)}/accounts/${encodeURIComponent(accountId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, token);
};

export const archiveUgcCreatorAccount = async (creatorId, accountId, token = getStoredToken()) => {
  return adminRequest(`/ugc/creators/${encodeURIComponent(creatorId)}/accounts/${encodeURIComponent(accountId)}/archive`, {
    method: 'POST',
    body: '{}',
  }, token);
};

function readOptions(options = {}) {
  const request = { method: 'GET' };
  if (options.signal) request.signal = options.signal;
  return request;
}

export const listUgcInstagramAccounts = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/instagram/accounts${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcInstagramAnalytics = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/instagram${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcYouTubeOverview = async (token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/analytics/overview?scope=youtube', readOptions(options), token);
};

export const getUgcAnalyticsOverview = async (token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/analytics/overview', readOptions(options), token);
};

export const listUgcAnalyticsCreators = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/creators${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcAnalyticsCreator = async (creatorId, params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/creators/${encodeURIComponent(creatorId)}${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcCreatorGenrePortfolio = async (creatorId, params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/creators/${encodeURIComponent(creatorId)}/genre-portfolio${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcAnalyticsAccount = async (accountId, params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/accounts/${encodeURIComponent(accountId)}${ugcQuery(params)}`, readOptions(options), token);
};

export const listUgcAnalyticsContent = async (accountId, params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/accounts/${encodeURIComponent(accountId)}/content${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcAnalyticsContent = async (contentId, params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/content/${encodeURIComponent(contentId)}${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcAccountChanges = async (accountId, params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/accounts/${encodeURIComponent(accountId)}/changes${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcContentPerformance = async (contentId, params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/content/${encodeURIComponent(contentId)}/performance${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcOperationsOverview = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/operations/overview${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcOperationsHistory = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/operations/history${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcProviderReadiness = async (token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/operations/providers', readOptions(options), token);
};

export const getUgcClassificationStatus = async (token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/operations/classification-status', readOptions(options), token);
};

// Permanent automation controls. Switches, pause and emergency stop need the manage_schedules grant on the server.
export const getUgcAutomationSettings = async (token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/operations/automation-settings', readOptions(options), token);
};

export const putUgcAutomationSettings = async (body, token = getStoredToken()) => {
  return adminRequest('/ugc/operations/automation-settings', { method: 'PUT', body: JSON.stringify(body || {}) }, token);
};

/** action: 'pause' | 'resume' | 'emergency-stop' | 'emergency-resume' */
export const postUgcAutomationAction = async (action, body, token = getStoredToken()) => {
  return adminRequest(`/ugc/operations/automation/${encodeURIComponent(action)}`, { method: 'POST', body: JSON.stringify(body || {}) }, token);
};

export const putUgcAutomationAccount = async (accountId, body, token = getStoredToken()) => {
  return adminRequest(`/ugc/operations/automation/accounts/${encodeURIComponent(accountId)}`, { method: 'PUT', body: JSON.stringify(body || {}) }, token);
};

export const getUgcAutomationOverview = async (token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/operations/automation-overview', readOptions(options), token);
};

// Informational only. It needs the view_financials grant and never gates any work.
export const getUgcFinancialSummary = async (token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/operations/financial-summary', readOptions(options), token);
};

export const postUgcSchedule = async (accountId, body, token = getStoredToken()) => {
  return adminRequest(`/ugc/operations/accounts/${encodeURIComponent(accountId)}/schedule`, {
    method: 'POST',
    body: JSON.stringify(body || {}),
  }, token);
};

export const postUgcOperation = async (accountId, action, body, token = getStoredToken()) => {
  return adminRequest(`/ugc/operations/accounts/${encodeURIComponent(accountId)}/${action}`, {
    method: 'POST',
    body: JSON.stringify(body || {}),
  }, token);
};

export const getUgcOperationProgress = async (requestKey, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/operations/requests/${encodeURIComponent(requestKey)}`, readOptions(options), token);
};

export const getUgcCompliance = async (token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/compliance', readOptions(options), token);
};

export const listUgcDeletionRequests = async (token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/deletion-requests', readOptions(options), token);
};

export const createUgcDeletionRequest = async (payload, token = getStoredToken()) => {
  return adminRequest('/ugc/deletion-requests', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, token);
};

export const processUgcDeletionRequest = async (requestKey, token = getStoredToken()) => {
  return adminRequest(`/ugc/deletion-requests/${encodeURIComponent(requestKey)}/process`, {
    method: 'POST',
    body: '{}',
  }, token);
};

export const getUgcAccountLifecycleDashboard = async (token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/account-lifecycle/dashboard', readOptions(options), token);
};

export const listUgcLifecycleAccounts = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/account-lifecycle/accounts${ugcQuery(params)}`, readOptions(options), token);
};

export const listUgcAccountDeletionHistory = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/account-lifecycle/deletions${ugcQuery(params)}`, readOptions(options), token);
};

export const listUgcPendingAccountDeletions = async (token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/account-lifecycle/pending', readOptions(options), token);
};

export const createUgcAccountDeletionPreview = async (payload, token = getStoredToken()) => {
  return adminRequest('/ugc/account-lifecycle/preview', { method: 'POST', body: JSON.stringify(payload || {}) }, token);
};

export const confirmUgcAccountDeletion = async (payload, token = getStoredToken()) => {
  return adminRequest('/ugc/account-lifecycle/confirm', { method: 'POST', body: JSON.stringify(payload || {}) }, token);
};

export const advanceUgcAccountDeletion = async (deletionId, token = getStoredToken()) => {
  return adminRequest(`/ugc/account-lifecycle/deletions/${encodeURIComponent(deletionId)}/advance`, { method: 'POST', body: JSON.stringify({ resume: true }) }, token);
};

export const getUgcComparison = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/comparisons${ugcQuery(params)}`, readOptions(options), token);
};

export const postUgcComparisonAi = async (payload, token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/analytics/comparisons/ai', {
    method: 'POST',
    body: JSON.stringify(payload || {}),
    signal: options.signal,
  }, token);
};

export const getUgcComparisonHistory = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/comparisons/history${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcComparisonHistoryItem = async (id, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/comparisons/history/${encodeURIComponent(id)}`, readOptions(options), token);
};

export const postUgcComparisonRefresh = async (id, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/comparisons/history/${encodeURIComponent(id)}/refresh`, {
    method: 'POST',
    body: '{}',
    signal: options.signal,
  }, token);
};

export const getUgcGenreWorkspace = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/genres${ugcQuery(params)}`, readOptions(options), token);
};

export const getUgcGenreQueue = async (token = getStoredToken(), options = {}) => {
  return adminRequest('/ugc/analytics/genres/queue', readOptions(options), token);
};

export const getUgcGenreDiscovery = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/discovery${ugcQuery(params)}`, readOptions(options), token);
};

export const postUgcGenreReview = async (payload, token = getStoredToken()) => {
  return adminRequest('/ugc/analytics/genres/review', {
    method: 'POST',
    body: JSON.stringify(payload || {}),
  }, token);
};

export const listUgcContentStudio = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/content/studio${ugcQuery(params)}`, readOptions(options), token);
};

export const listUgcContentLibrary = async (params, token = getStoredToken(), options = {}) => {
  return adminRequest(`/ugc/analytics/content${ugcQuery(params)}`, readOptions(options), token);
};

export const registerUgcInfluencer = async (payload, token = getStoredToken()) => {
  return adminRequest('/ugc/influencers', { method: 'POST', body: JSON.stringify(payload) }, token);
};

export const listUgcInfluencers = async (params, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers${ugcQuery(params)}`, { method: 'GET' }, token);
};

export const getUgcInfluencerStatus = async (accountId, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers/${encodeURIComponent(accountId)}/status`, { method: 'GET' }, token);
};

export const requestUgcInfluencerVerification = async (accountId, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers/${encodeURIComponent(accountId)}/verification`, { method: 'POST', body: '{}' }, token);
};

export const finalizeUgcOnboarding = async (accountId, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers/${encodeURIComponent(accountId)}/finalize`, { method: 'POST', body: '{}' }, token);
};

export const requestUgcInfluencerCollection = async (accountId, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers/${encodeURIComponent(accountId)}/collection`, { method: 'POST', body: '{}' }, token);
};

export const configureUgcInfluencerSchedule = async (accountId, payload, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers/${encodeURIComponent(accountId)}/schedule`, { method: 'POST', body: JSON.stringify(payload) }, token);
};

export const updateUgcInfluencer = async (accountId, payload, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers/${encodeURIComponent(accountId)}`, { method: 'PATCH', body: JSON.stringify(payload) }, token);
};

export const archiveUgcInfluencer = async (accountId, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers/${encodeURIComponent(accountId)}/archive`, { method: 'POST', body: '{}' }, token);
};

export const getUgcHistoricalCollection = async (accountId, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers/${encodeURIComponent(accountId)}/historical`, { method: 'GET' }, token);
};

export const prepareUgcHistoricalCollection = async (accountId, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers/${encodeURIComponent(accountId)}/historical`, { method: 'POST', body: '{}' }, token);
};

export const approveUgcHistoricalCollection = async (accountId, payload, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers/${encodeURIComponent(accountId)}/historical/approve`, { method: 'POST', body: JSON.stringify(payload) }, token);
};

export const cancelUgcHistoricalCollection = async (accountId, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers/${encodeURIComponent(accountId)}/historical/cancel`, { method: 'POST', body: '{}' }, token);
};

export const setUgcInfluencerCollectionMode = async (accountId, mode, token = getStoredToken()) => {
  return adminRequest(`/ugc/influencers/${encodeURIComponent(accountId)}/collection-mode`, { method: 'POST', body: JSON.stringify({ mode }) }, token);
};

export const restoreUgcCreatorAccount = async (creatorId, accountId, token = getStoredToken()) => {
  return adminRequest(`/ugc/creators/${encodeURIComponent(creatorId)}/accounts/${encodeURIComponent(accountId)}/restore`, {
    method: 'POST',
    body: '{}',
  }, token);
};

/** GET /admin/admins — list admins (super admin only). Returns { success, data: admins[] }. */
export const listAdmins = async (token = getStoredToken()) => {
  return adminRequest('/admins', { method: 'GET' }, token);
};

/** POST /admin/admins — create admin (super admin only). Payload: { username, password, name?, isSuperAdmin?, sectionAccess? }. */
export const createAdmin = async (payload, token = getStoredToken()) => {
  return adminRequest('/admins', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, token);
};

/** PATCH /admin/admins/:id — update role and section access (super admin only). */
export const updateAdmin = async (id, payload, token = getStoredToken()) => {
  return adminRequest(`/admins/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, token);
};

/** DELETE /admin/admins/:id — remove admin (super admin only). Cannot delete self. */
export const deleteAdmin = async (id, token = getStoredToken()) => {
  return adminRequest(`/admins/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
};

/** PATCH /admin/admins/:id/password — reset another admin's password (super admin only). Payload: { newPassword }. */
export const resetAdminPassword = async (id, payload, token = getStoredToken()) => {
  return adminRequest(`/admins/${encodeURIComponent(id)}/password`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, token);
};

/** PATCH /admin/me/password — change own password. Payload: { currentPassword, newPassword }. */
export const changeMyPassword = async (payload, token = getStoredToken()) => {
  return adminRequest('/me/password', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, token);
};

export const getAdminLeads = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.firstJoinedFrom) search.set('firstJoinedFrom', params.firstJoinedFrom);
  else if (params.from) search.set('from', params.from);
  if (params.firstJoinedTo) search.set('firstJoinedTo', params.firstJoinedTo);
  else if (params.to) search.set('to', params.to);
  if (params.applicationStatus) search.set('applicationStatus', params.applicationStatus);
  if (params.otpVerified !== undefined && params.otpVerified !== '') search.set('otpVerified', String(params.otpVerified));
  if (params.slotBooked !== undefined && params.slotBooked !== '') search.set('slotBooked', String(params.slotBooked));
  if (params.demoAttended !== undefined && params.demoAttended !== '') search.set('demoAttended', String(params.demoAttended));
  if (params.trainingFormFilled !== undefined && params.trainingFormFilled !== '') {
    search.set('trainingFormFilled', String(params.trainingFormFilled));
  }
  if (params.assessmentWritten === true || params.assessmentWritten === 'true') search.set('assessmentWritten', 'true');
  if (params.activationCompleted === true || params.activationCompleted === 'true') search.set('activationCompleted', 'true');
  if (params.selectedSlot) search.set('selectedSlot', params.selectedSlot);
  if (params.slotDate && typeof params.slotDate === 'string' && params.slotDate.trim()) search.set('slotDate', params.slotDate);
  if (params.q) search.set('q', params.q);
  if (params.utm_content) search.set('utm_content', params.utm_content);
  if (params.activityType) search.set('activityType', params.activityType);
  search.set('_t', String(Date.now()));
  const query = search.toString();
  return adminRequest(`/leads?${query}`, { method: 'GET' }, token);
};

export const getAdminStats = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  const query = search.toString();
  return adminRequest(`/stats${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getCertifiedCounsellors = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.q && String(params.q).trim()) search.set('q', String(params.q).trim());
  const query = search.toString();
  return adminRequest(`/certified-counsellors${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getCertifiedCounsellorDetail = async (id, token = getStoredToken()) => {
  return adminRequest(`/certified-counsellors/${encodeURIComponent(id)}`, { method: 'GET' }, token);
};

export const getLead = async (id, token = getStoredToken()) => {
  return adminRequest(`/leads/${encodeURIComponent(id)}`, { method: 'GET' }, token);
};

/**
 * IIT counselling list. Only sends `page`, `limit`, `q` — many deployments error or return non-JSON
 * for extra query keys (date/slot/demo filters). Filter those client-side in the admin UI instead.
 */
export const getIitCounsellingSubmissions = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', String(params.page));
  if (params.limit != null) search.set('limit', String(params.limit));
  if (params.q && String(params.q).trim()) search.set('q', String(params.q).trim());
  const query = search.toString();
  return adminRequest(`/iit-counselling${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getAllIitCounsellingSubmissionsPaginated = async (params = {}, token = getStoredToken()) => {
  const limit = params.limit != null ? Number(params.limit) : 200;
  let page = 1;
  let totalPages = 1;
  const allRows = [];
  /** Guard against bad pagination metadata hanging the admin UI. */
  const maxIterations = Math.min(1000, Math.max(1, Number(params.maxPages) || 1000));
  let iterations = 0;

  while (page <= totalPages) {
    iterations += 1;
    if (iterations > maxIterations) {
      return {
        success: false,
        message: `Stopped loading IIT submissions after ${maxIterations} pages (pagination may be inconsistent). Try narrowing search.`,
        data: { data: allRows, pagination: { total: allRows.length, page: 1, totalPages: 1, limit } },
      };
    }
    const res = await getIitCounsellingSubmissions({ ...params, page, limit }, token);
    if (!res.success) return res;
    const rows = Array.isArray(res.data?.data) ? res.data.data : [];
    allRows.push(...rows);
    totalPages = Number(res.data?.pagination?.totalPages) || 1;
    page += 1;
  }

  return {
    success: true,
    data: {
      data: allRows,
      pagination: {
        total: allRows.length,
        page: 1,
        totalPages: 1,
        limit,
      },
    },
  };
};

export const getIitCounsellingSubmission = async (id, token = getStoredToken()) => {
  return adminRequest(`/iit-counselling/${encodeURIComponent(id)}`, { method: 'GET' }, token);
};

export const getIitCounsellingVisitAnalytics = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.fromDate && String(params.fromDate).trim()) search.set('fromDate', String(params.fromDate).trim());
  if (params.toDate && String(params.toDate).trim()) search.set('toDate', String(params.toDate).trim());
  if (params.fromTime && String(params.fromTime).trim()) search.set('fromTime', String(params.fromTime).trim());
  if (params.toTime && String(params.toTime).trim()) search.set('toTime', String(params.toTime).trim());
  if (params.granularity && String(params.granularity).trim()) search.set('granularity', String(params.granularity).trim());
  if (params.linkTarget && String(params.linkTarget).trim()) search.set('linkTarget', String(params.linkTarget).trim());
  const query = search.toString();
  return adminRequest(`/iit-counselling/visits${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getIitCounsellingUtmAnalytics = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.fromDate && String(params.fromDate).trim()) search.set('fromDate', String(params.fromDate).trim());
  if (params.toDate && String(params.toDate).trim()) search.set('toDate', String(params.toDate).trim());
  if (params.fromTime && String(params.fromTime).trim()) search.set('fromTime', String(params.fromTime).trim());
  if (params.toTime && String(params.toTime).trim()) search.set('toTime', String(params.toTime).trim());
  if (params.linkTarget && String(params.linkTarget).trim()) search.set('linkTarget', String(params.linkTarget).trim());
  const query = search.toString();
  return adminRequest(`/iit-counselling/utm-analytics${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

/** Saved IIT counselling UTM links (separate DB collection from influencer /register links). */
const IIT_SAVED_UTM_BASE = '/iit-counselling/saved-utm-links';

export const getIitCounsellingSavedUtmLinks = async (token = getStoredToken(), params = {}) => {
  const search = new URLSearchParams();
  if (params.linkTarget) search.set('linkTarget', params.linkTarget);
  const query = search.toString();
  const path = query ? `${IIT_SAVED_UTM_BASE}?${query}` : IIT_SAVED_UTM_BASE;
  return adminRequest(path, { method: 'GET' }, token);
};

export const createIitCounsellingSavedUtmLink = async (payload, token = getStoredToken()) => {
  return adminRequest(`${IIT_SAVED_UTM_BASE}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  }, token);
};

export const deleteIitCounsellingSavedUtmLink = async (id, token = getStoredToken()) => {
  return adminRequest(`${IIT_SAVED_UTM_BASE}/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
};

/** Saved registration UTM links from Admin → Analytics only (separate Mongo collection from influencer tracking). */
const SALES_ANALYTICS_SAVED_UTM_BASE = '/sales-analytics-saved-utm-links';

export const getSalesAnalyticsSavedUtmLinks = async (token = getStoredToken()) => {
  return adminRequest(SALES_ANALYTICS_SAVED_UTM_BASE, { method: 'GET' }, token);
};

export const createSalesAnalyticsSavedUtmLink = async (payload, token = getStoredToken()) => {
  return adminRequest(SALES_ANALYTICS_SAVED_UTM_BASE, {
    method: 'POST',
    body: JSON.stringify(payload),
  }, token);
};

export const deleteSalesAnalyticsSavedUtmLink = async (id, token = getStoredToken()) => {
  return adminRequest(`${SALES_ANALYTICS_SAVED_UTM_BASE}/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
};

export const updateLeadNotes = async (id, adminNotes, token = getStoredToken()) => {
  return adminRequest(`/leads/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ adminNotes: adminNotes ?? '' }),
  }, token);
};

/**
 * Partial update for a lead. Payload may include adminNotes, leadStatus, leadDescription.
 */
export const updateLead = async (id, payload, token = getStoredToken()) => {
  const body = {};
  if (payload.adminNotes !== undefined) body.adminNotes = payload.adminNotes ?? '';
  if (payload.leadStatus !== undefined) body.leadStatus = payload.leadStatus ?? '';
  if (payload.leadDescription !== undefined) body.leadDescription = payload.leadDescription ?? '';
  return adminRequest(`/leads/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  }, token);
};

/** PATCH /admin/leads/:id/slot — body: { slotDate: "YYYY-MM-DD", selectedSlot: "MONDAY_7PM" } */
export const updateLeadSlotBooking = async (id, payload, token = getStoredToken()) => {
  return adminRequest(`/leads/${encodeURIComponent(id)}/slot`, {
    method: 'PATCH',
    body: JSON.stringify({
      slotDate: payload?.slotDate,
      selectedSlot: payload?.selectedSlot,
    }),
  }, token);
};

export const getSlotConfigs = async (token = getStoredToken()) => {
  return adminRequest('/slots', { method: 'GET' }, token);
};

/** GET /admin/demo-meet-schedule — global IST windows for /meet join gate. */
export const getDemoMeetSchedule = async (token = getStoredToken()) => {
  return adminRequest('/demo-meet-schedule', { method: 'GET' }, token);
};

/** PUT /admin/demo-meet-schedule — body: { recurringWindows, joinEarlyMinutes } */
export const putDemoMeetSchedule = async (payload, token = getStoredToken()) => {
  return adminRequest('/demo-meet-schedule', {
    method: 'PUT',
    body: JSON.stringify(payload),
  }, token);
};

/** GET /admin/slots/for-date?date=YYYY-MM-DD — slots available on that date. Returns data.slots or []. */
export const getSlotsForDate = async (date, token = getStoredToken()) => {
  if (!date || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
    return [];
  }
  const res = await adminRequest(`/slots/for-date?date=${encodeURIComponent(date.trim())}`, { method: 'GET' }, token);
  const slots = res?.data?.data?.slots || res?.data?.slots;
  if (!res.success || !Array.isArray(slots)) return [];
  return slots;
};

export const updateSlotConfig = async (slotId, enabled, token = getStoredToken()) => {
  return adminRequest(`/slots/${slotId}`, {
    method: 'PUT',
    body: JSON.stringify({ enabled }),
  }, token);
};

export const getIitSlotConfigs = async (token = getStoredToken()) => {
  return adminRequest('/iit-slots', { method: 'GET' }, token);
};

export const updateIitSlotConfig = async (slotId, enabled, token = getStoredToken()) => {
  return adminRequest(`/iit-slots/${slotId}`, {
    method: 'PUT',
    body: JSON.stringify({ enabled }),
  }, token);
};

/** GET /admin/iit-slots/overrides?from=YYYY-MM-DD&to=YYYY-MM-DD */
export const getIitSlotOverrides = async (from, to, token = getStoredToken()) => {
  const params = new URLSearchParams({ from, to });
  return adminRequest(`/iit-slots/overrides?${params}`, { method: 'GET' }, token);
};

/** PUT /admin/iit-slots/overrides — body: { date, slotId, enabled } */
export const setIitSlotOverride = async (date, slotId, enabled, token = getStoredToken()) => {
  return adminRequest('/iit-slots/overrides', {
    method: 'PUT',
    body: JSON.stringify({ date, slotId, enabled }),
  }, token);
};

/** GET /admin/iit-slots/booking-counts?from=YYYY-MM-DD&to=YYYY-MM-DD */
export const getIitSlotBookingCounts = async (from, to, token = getStoredToken()) => {
  const params = new URLSearchParams({ from, to });
  return adminRequest(`/iit-slots/booking-counts?${params}`, { method: 'GET' }, token);
};

/** GET /admin/slots/overrides?from=YYYY-MM-DD&to=YYYY-MM-DD */
export const getSlotOverrides = async (from, to, token = getStoredToken()) => {
  const params = new URLSearchParams({ from, to });
  return adminRequest(`/slots/overrides?${params}`, { method: 'GET' }, token);
};

/** PUT /admin/slots/overrides — body: { date, slotId, enabled } */
export const setSlotOverride = async (date, slotId, enabled, token = getStoredToken()) => {
  return adminRequest('/slots/overrides', {
    method: 'PUT',
    body: JSON.stringify({ date, slotId, enabled }),
  }, token);
};

/** GET /admin/slots/booking-counts?from=YYYY-MM-DD&to=YYYY-MM-DD — per-date counts */
export const getSlotBookingCounts = async (from, to, token = getStoredToken()) => {
  const params = new URLSearchParams({ from, to });
  return adminRequest(`/slots/booking-counts?${params}`, { method: 'GET' }, token);
};

export const getMeetingAttendance = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.uniqueByMobile !== undefined) search.set('uniqueByMobile', String(params.uniqueByMobile));
  if (params.dedupeMode) search.set('dedupeMode', params.dedupeMode);
  if (params.meetType === 'demo' || params.meetType === 'orientation') {
    search.set('meetType', params.meetType);
  }
  const query = search.toString();
  return adminRequest(`/meeting-attendance${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

/** GET /admin/activation-counsellor-meet-attendance — /activationcounsellorsgmeet only. */
export const getActivationCounsellorMeetAttendance = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.uniqueByMobile !== undefined) search.set('uniqueByMobile', String(params.uniqueByMobile));
  if (params.dedupeMode) search.set('dedupeMode', params.dedupeMode);
  const query = search.toString();
  return adminRequest(`/activation-counsellor-meet-attendance${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getProFormSubmissions = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.role) search.set('role', params.role);
  if (params.state) search.set('state', params.state);
  if (params.uniqueByMobile !== undefined) search.set('uniqueByMobile', String(params.uniqueByMobile));
  if (params.dedupeMode) search.set('dedupeMode', params.dedupeMode);
  const query = search.toString();
  return adminRequest(`/pro-form-submissions${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getIitMeetAttendance = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.uniqueByMobile !== undefined) search.set('uniqueByMobile', String(params.uniqueByMobile));
  if (params.dedupeMode) search.set('dedupeMode', params.dedupeMode);
  const query = search.toString();
  return adminRequest(`/iit-meet-attendance${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getIitMeetHindiAttendance = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.uniqueByMobile !== undefined) search.set('uniqueByMobile', String(params.uniqueByMobile));
  if (params.dedupeMode) search.set('dedupeMode', params.dedupeMode);
  const query = search.toString();
  return adminRequest(`/iit-meet-hindi-attendance${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getIitFirstFormSubmissions = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.uniqueByMobile !== undefined) search.set('uniqueByMobile', String(params.uniqueByMobile));
  if (params.dedupeMode) search.set('dedupeMode', params.dedupeMode);
  const query = search.toString();
  return adminRequest(`/iit-first-form-submissions${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getIitSecondFormSubmissions = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.uniqueByMobile !== undefined) search.set('uniqueByMobile', String(params.uniqueByMobile));
  if (params.dedupeMode) search.set('dedupeMode', params.dedupeMode);
  const query = search.toString();
  return adminRequest(`/iit-second-form-submissions${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getCollegeDostFormSubmissions = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  const query = search.toString();
  return adminRequest(`/college-dost-form-submissions${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getFdpTeacherAttendance = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.subject) search.set('subject', params.subject);
  if (params.uniqueByMobile !== undefined) search.set('uniqueByMobile', String(params.uniqueByMobile));
  if (params.dedupeMode) search.set('dedupeMode', params.dedupeMode);
  const query = search.toString();
  return adminRequest(`/fdp-teacher-attendance${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getFdpTeacherFeedback = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.subject) search.set('subject', params.subject);
  if (params.uniqueByMobile !== undefined) search.set('uniqueByMobile', String(params.uniqueByMobile));
  if (params.dedupeMode) search.set('dedupeMode', params.dedupeMode);
  const query = search.toString();
  return adminRequest(`/fdp-teacher-feedback${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getCollegeDostMeetAttendance = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.uniqueByMobile !== undefined) search.set('uniqueByMobile', String(params.uniqueByMobile));
  if (params.dedupeMode) search.set('dedupeMode', params.dedupeMode);
  const query = search.toString();
  return adminRequest(`/college-dost-meet-attendance${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getTrainingAttendance = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.uniqueByMobile !== undefined) search.set('uniqueByMobile', String(params.uniqueByMobile));
  if (params.dedupeMode) search.set('dedupeMode', params.dedupeMode);
  const query = search.toString();
  return adminRequest(`/training-attendance${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getTrainingFeedback = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.gender) search.set('gender', params.gender);
  if (params.occupation) search.set('occupation', params.occupation);
  const query = search.toString();
  return adminRequest(`/training-feedback${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getCertifiedCounsellors2627 = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.gender) search.set('gender', params.gender);
  if (params.occupation) search.set('occupation', params.occupation);
  const query = search.toString();
  return adminRequest(`/certified-counsellors-26-27${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getCounsellorOccupations = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  const occupations = Array.isArray(params.occupations)
    ? params.occupations
    : params.occupation
      ? [params.occupation]
      : [];
  occupations.filter(Boolean).forEach((occupation) => search.append('occupation', occupation));
  if (params.source) search.set('source', params.source);
  if (params.status) search.set('status', params.status);
  if (params.funnelNode) search.set('funnelNode', params.funnelNode);
  const query = search.toString();
  return adminRequest(`/counsellor-occupations${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getCounsellorOccupationCategories = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  const query = search.toString();
  return adminRequest(`/counsellor-occupations/categories${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getTrainingFormResponses = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.sessionRating != null) search.set('sessionRating', params.sessionRating);
  const query = search.toString();
  return adminRequest(`/training-form-responses${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getIitainSessionFeedbackSubmissions = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.counselorName) search.set('counselorName', params.counselorName);
  if (params.registeredForNat) search.set('registeredForNat', params.registeredForNat);
  const query = search.toString();
  return adminRequest(`/iitain-session-feedback${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getJeeMainMockTestSummary = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.status) search.set('status', params.status);
  if (params.currentStudying) search.set('currentStudying', params.currentStudying);
  if (params.month) search.set('month', params.month);
  const query = search.toString();
  return adminRequest(`/jee-main-mock-test/summary${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getJeeMainMockTestLeads = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.q) search.set('q', params.q);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.status) search.set('status', params.status);
  if (params.currentStudying) search.set('currentStudying', params.currentStudying);
  const query = search.toString();
  return adminRequest(`/jee-main-mock-test${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getJeeMockTestResultActivity = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.q) search.set('q', params.q);
  if (params.status) search.set('status', params.status);
  const query = search.toString();
  return adminRequest(`/jee-mock-test-results/activity${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getMockTestLeads = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.q) search.set('q', params.q);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.status) search.set('status', params.status);
  const query = search.toString();
  return adminRequest(`/mock-test${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getJeeSessionLeads = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.q) search.set('q', params.q);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.status) search.set('status', params.status);
  const query = search.toString();
  return adminRequest(`/jee-sessions${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getOneOnOneCounselingLeads = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  if (params.leadStatus) search.set('leadStatus', params.leadStatus);
  if (params.currentClass) search.set('currentClass', params.currentClass);
  if (params.interestedBranch) search.set('interestedBranch', params.interestedBranch);
  if (params.collegeBudget) search.set('collegeBudget', params.collegeBudget);
  if (params.biggestConcern) search.set('biggestConcern', params.biggestConcern);
  if (params.preferredLanguage) search.set('preferredLanguage', params.preferredLanguage);
  if (params.preferredTimeSlotDate) search.set('preferredTimeSlotDate', params.preferredTimeSlotDate);
  if (params.sessionAttendee) search.set('sessionAttendee', params.sessionAttendee);
  if (params.utm_source) search.set('utm_source', params.utm_source);
  if (params.utm_medium) search.set('utm_medium', params.utm_medium);
  if (params.utm_campaign) search.set('utm_campaign', params.utm_campaign);
  if (params.utm_content) search.set('utm_content', params.utm_content);
  if (params.bookingFilter) search.set('bookingFilter', params.bookingFilter);
  if (params.bookingStatus) search.set('bookingStatus', params.bookingStatus);
  if (params.selectedSlotId) search.set('selectedSlotId', params.selectedSlotId);
  if (params.oneOnOneCounselorId) search.set('oneOnOneCounselorId', params.oneOnOneCounselorId);
  if (params.slotDate) search.set('slotDate', params.slotDate);
  if (params.parentAttendanceConfirmed === true) search.set('parentAttendanceConfirmed', 'true');
  if (params.whatsappConsent === true) search.set('whatsappConsent', 'true');
  if (params.leadRelevance) search.set('leadRelevance', params.leadRelevance);
  const query = search.toString();
  return adminRequest(`/one-on-one-counseling-leads${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getOneOnOneCounselingFunnelStats = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  const query = search.toString();
  return adminRequest(
    `/one-on-one-counseling-leads/funnel-stats${query ? `?${query}` : ''}`,
    { method: 'GET' },
    token
  );
};

export const patchOneOnOneCounselingLeadStatus = async (id, leadStatus, token = getStoredToken()) => {
  return adminRequest(`/one-on-one-counseling-leads/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ leadStatus }),
  }, token);
};

export const getOneOnOneCounselors = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.activeOnly) search.set('activeOnly', 'true');
  const query = search.toString();
  return adminRequest(`/one-on-one-counselors${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const createOneOnOneCounselor = async (body, token = getStoredToken()) =>
  adminRequest('/one-on-one-counselors', { method: 'POST', body: JSON.stringify(body) }, token);

export const updateOneOnOneCounselor = async (id, body, token = getStoredToken()) =>
  adminRequest(`/one-on-one-counselors/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  }, token);

export const patchOneOnOneCounselorStatus = async (id, isActive, token = getStoredToken()) =>
  adminRequest(`/one-on-one-counselors/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  }, token);

export const deleteOneOnOneCounselor = async (id, token = getStoredToken()) =>
  adminRequest(`/one-on-one-counselors/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);

export const getGuidanceSlots = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.counselorId) search.set('counselorId', params.counselorId);
  if (params.slotDate) search.set('slotDate', params.slotDate);
  if (params.isActive) search.set('isActive', params.isActive);
  if (params.q) search.set('q', params.q);
  if (params.availability) search.set('availability', params.availability);
  const query = search.toString();
  return adminRequest(`/guidance-slots${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const createGuidanceSlot = async (body, token = getStoredToken()) =>
  adminRequest('/guidance-slots', { method: 'POST', body: JSON.stringify(body) }, token);

export const updateGuidanceSlot = async (id, body, token = getStoredToken()) =>
  adminRequest(`/guidance-slots/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  }, token);

export const toggleGuidanceSlot = async (id, token = getStoredToken()) =>
  adminRequest(`/guidance-slots/${encodeURIComponent(id)}/toggle`, { method: 'PATCH' }, token);

export const deleteGuidanceSlot = async (id, token = getStoredToken()) =>
  adminRequest(`/guidance-slots/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);

export const getGuidanceBookings = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
  });
  const query = search.toString();
  return adminRequest(`/guidance-bookings${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const cancelGuidanceBooking = async (id, token = getStoredToken()) =>
  adminRequest(`/guidance-bookings/${encodeURIComponent(id)}/cancel`, { method: 'POST' }, token);

export const getGuidanceReminderStatus = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.slotDate) search.set('slotDate', params.slotDate);
  if (params.messageKind) search.set('messageKind', params.messageKind);
  const query = search.toString();
  return adminRequest(`/guidance-reminder-status${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getGuidanceNatFollowUps = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
  });
  const query = search.toString();
  return adminRequest(`/guidance-nat-follow-ups${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const patchGuidanceNatFollowUp = async (id, body, token = getStoredToken()) =>
  adminRequest(`/guidance-nat-follow-ups/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  }, token);

export const getCounsellorSupportRequests = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.q) search.set('q', params.q);
  const query = search.toString();
  return adminRequest(`/counsellor-support-requests${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

/** GET /admin/assessment-submissions — list with pagination. Returns { submissions, total }. options: { from, to, q }. */
export const getAssessmentSubmissions = async (page = 1, limit = 50, optionsOrToken = {}, token = getStoredToken()) => {
  const options = typeof optionsOrToken === 'string' ? {} : optionsOrToken;
  const actualToken = typeof optionsOrToken === 'string' ? optionsOrToken : token;
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (options.from != null) params.set('from', options.from);
  if (options.to != null) params.set('to', options.to);
  if (options.q != null && String(options.q).trim() !== '') params.set('q', String(options.q).trim());
  return adminRequest(`/assessment-submissions?${params}`, { method: 'GET' }, actualToken);
};

/** GET /admin/assessment-2-submissions — list with pagination. Returns { submissions, total }. options: { from, to, q }. */
export const getAssessment2Submissions = async (page = 1, limit = 50, optionsOrToken = {}, token = getStoredToken()) => {
  const options = typeof optionsOrToken === 'string' ? {} : optionsOrToken;
  const actualToken = typeof optionsOrToken === 'string' ? optionsOrToken : token;
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (options.from != null) params.set('from', options.from);
  if (options.to != null) params.set('to', options.to);
  if (options.q != null && String(options.q).trim() !== '') params.set('q', String(options.q).trim());
  return adminRequest(`/assessment-2-submissions?${params}`, { method: 'GET' }, actualToken);
};

/** GET /admin/assessment-submissions/:id — single submission with questionResults. */
export const getAssessmentSubmissionById = async (id, token = getStoredToken()) => {
  return adminRequest(`/assessment-submissions/${encodeURIComponent(id)}`, { method: 'GET' }, token);
};

/** GET /admin/assessment-2-submissions/:id — single submission with questionResults. */
export const getAssessment2SubmissionById = async (id, token = getStoredToken()) => {
  return adminRequest(`/assessment-2-submissions/${encodeURIComponent(id)}`, { method: 'GET' }, token);
};

/** GET /admin/assessment-3-submissions — list with pagination. Returns { submissions, total }. options: { from, to, q }. */
export const getAssessment3Submissions = async (page = 1, limit = 50, optionsOrToken = {}, token = getStoredToken()) => {
  const options = typeof optionsOrToken === 'string' ? {} : optionsOrToken;
  const actualToken = typeof optionsOrToken === 'string' ? optionsOrToken : token;
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (options.from != null) params.set('from', options.from);
  if (options.to != null) params.set('to', options.to);
  if (options.q != null && String(options.q).trim() !== '') params.set('q', String(options.q).trim());
  return adminRequest(`/assessment-3-submissions?${params}`, { method: 'GET' }, actualToken);
};

/** GET /admin/assessment-3-submissions/:id — single submission with questionResults. */
export const getAssessment3SubmissionById = async (id, token = getStoredToken()) => {
  return adminRequest(`/assessment-3-submissions/${encodeURIComponent(id)}`, { method: 'GET' }, token);
};

/** GET /admin/assessment-4-submissions — list with pagination. options: { from, to, q }. */
export const getAssessment4Submissions = async (page = 1, limit = 50, optionsOrToken = {}, token = getStoredToken()) => {
  const options = typeof optionsOrToken === 'string' ? {} : optionsOrToken;
  const actualToken = typeof optionsOrToken === 'string' ? optionsOrToken : token;
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (options.from != null) params.set('from', options.from);
  if (options.to != null) params.set('to', options.to);
  if (options.q != null && String(options.q).trim() !== '') params.set('q', String(options.q).trim());
  return adminRequest(`/assessment-4-submissions?${params}`, { method: 'GET' }, actualToken);
};

/** GET /admin/assessment-4-submissions/:id — single submission with questionResults. */
export const getAssessment4SubmissionById = async (id, token = getStoredToken()) => {
  return adminRequest(`/assessment-4-submissions/${encodeURIComponent(id)}`, { method: 'GET' }, token);
};

/** GET /admin/assessment-5-submissions — list with pagination. options: { from, to, q }. */
export const getAssessment5Submissions = async (page = 1, limit = 50, optionsOrToken = {}, token = getStoredToken()) => {
  const options = typeof optionsOrToken === 'string' ? {} : optionsOrToken;
  const actualToken = typeof optionsOrToken === 'string' ? optionsOrToken : token;
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (options.from != null) params.set('from', options.from);
  if (options.to != null) params.set('to', options.to);
  if (options.q != null && String(options.q).trim() !== '') params.set('q', String(options.q).trim());
  return adminRequest(`/assessment-5-submissions?${params}`, { method: 'GET' }, actualToken);
};

/** GET /admin/assessment-5-submissions/:id — single submission with questionResults. */
export const getAssessment5SubmissionById = async (id, token = getStoredToken()) => {
  return adminRequest(`/assessment-5-submissions/${encodeURIComponent(id)}`, { method: 'GET' }, token);
};

/** GET /admin/missing-leads — list with pagination. Leads in Assessment 3 not in activation form. options: { from, to, q }. */
export const getMissingLeads = async (page = 1, limit = 50, optionsOrToken = {}, token = getStoredToken()) => {
  const options = typeof optionsOrToken === 'string' ? {} : optionsOrToken;
  const actualToken = typeof optionsOrToken === 'string' ? optionsOrToken : token;
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (options.from != null) params.set('from', options.from);
  if (options.to != null) params.set('to', options.to);
  if (options.q != null && String(options.q).trim() !== '') params.set('q', String(options.q).trim());
  return adminRequest(`/missing-leads?${params}`, { method: 'GET' }, actualToken);
};

// —— Announcements ——
export const getAnnouncements = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.status) search.set('status', params.status);
  const query = search.toString();
  return adminRequest(`/announcements${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getAnnouncementById = async (id, token = getStoredToken()) => {
  return adminRequest(`/announcements/${encodeURIComponent(id)}`, { method: 'GET' }, token);
};

export const getAnnouncementAnalytics = async (id, token = getStoredToken()) => {
  return adminRequest(`/announcements/${encodeURIComponent(id)}/analytics`, { method: 'GET' }, token);
};

export const createAnnouncement = async (payload, token = getStoredToken()) => {
  return adminRequest('/announcements', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, token);
};

export const updateAnnouncement = async (id, payload, token = getStoredToken()) => {
  return adminRequest(`/announcements/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, token);
};

export const deleteAnnouncement = async (id, token = getStoredToken()) => {
  return adminRequest(`/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
};

export const publishAnnouncement = async (id, token = getStoredToken()) => {
  return adminRequest(`/announcements/${encodeURIComponent(id)}/publish`, { method: 'POST' }, token);
};

export const unpublishAnnouncement = async (id, token = getStoredToken()) => {
  return adminRequest(`/announcements/${encodeURIComponent(id)}/unpublish`, { method: 'POST' }, token);
};

/** Request to /api/influencer-links and /api/influencer-analytics (admin auth, no /admin prefix). */
async function influencerRequest(path, options = {}, token = getStoredToken()) {
  const url = `${getApiBaseUrl()}${path}`;
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const response = await fetch(url, { ...options, headers });
    let data;
    try {
      data = await response.json();
    } catch {
      data = { message: 'Invalid response' };
    }
    if (!response.ok) {
      if (response.status === 401) {
        notifyAdminUnauthorized({ endpoint: path, status: 401 });
      }
      return { success: false, message: data.message || 'Request failed', status: response.status, data };
    }
    return { success: true, data, status: response.status };
  } catch (error) {
    const message = error.message === 'Failed to fetch' ? 'Cannot reach server.' : (error.message || 'Network error');
    return { success: false, message, status: 0, error };
  }
}

export const createInfluencerLink = async (payload, save = false, token = getStoredToken()) => {
  return influencerRequest('/influencer-links', {
    method: 'POST',
    body: JSON.stringify({ ...payload, save: Boolean(save) }),
  }, token);
};

export const getInfluencerLinks = async (token = getStoredToken(), params = {}) => {
  const search = new URLSearchParams();
  if (params.linkTarget) search.set('linkTarget', params.linkTarget);
  const query = search.toString();
  return influencerRequest(`/influencer-links${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const deleteInfluencerLink = async (id, token = getStoredToken()) => {
  return influencerRequest(`/influencer-links/${id}`, { method: 'DELETE' }, token);
};

export const updateInfluencerLink = async (id, payload, token = getStoredToken()) => {
  return influencerRequest(`/influencer-links/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, token);
};

export const getInfluencerAnalytics = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.sort) search.set('sort', params.sort);
  const query = search.toString();
  return influencerRequest(`/influencer-analytics${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getInfluencerAnalyticsTrend = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  const query = search.toString();
  return influencerRequest(`/influencer-analytics/trend${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

// ——— Webinar Progress (Admin) ———

function appendWebinarProgressFilterParams(search, params) {
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  if (params.search) search.set('search', params.search);
  if (params.sort) search.set('sort', params.sort);
  if (params.filterMode) search.set('filterMode', params.filterMode);
  if (params.firstJoinedFrom) search.set('firstJoinedFrom', params.firstJoinedFrom);
  else if (params.from) search.set('from', params.from);
  if (params.firstJoinedTo) search.set('firstJoinedTo', params.firstJoinedTo);
  else if (params.to) search.set('to', params.to);
  if (params.activeOn) search.set('activeOn', params.activeOn);
  if (params.modulesMin != null && params.modulesMin !== '') search.set('modulesMin', String(params.modulesMin));
  if (params.modulesMax != null && params.modulesMax !== '') search.set('modulesMax', String(params.modulesMax));
  if (params.modulesBucket) search.set('modulesBucket', params.modulesBucket);
  if (params.progressMin != null && params.progressMin !== '') search.set('progressMin', String(params.progressMin));
  if (params.progressMax != null && params.progressMax !== '') search.set('progressMax', String(params.progressMax));
  if (params.lastActiveModule) search.set('lastActiveModule', params.lastActiveModule);
  if (params.activity) search.set('activity', params.activity);
  if (params.status) {
    const s = Array.isArray(params.status) ? params.status.join(',') : params.status;
    if (s) search.set('status', s);
  }
}

function createWebinarProgressAdminApi(basePath) {
  const getList = async (params = {}, token = getStoredToken()) => {
    const search = new URLSearchParams();
    appendWebinarProgressFilterParams(search, params);
    const query = search.toString();
    return adminRequest(`${basePath}${query ? `?${query}` : ''}`, { method: 'GET', cache: 'no-store' }, token);
  };

  const getStats = async (paramsOrToken = {}, token = getStoredToken()) => {
    const params = typeof paramsOrToken === 'string' ? {} : (paramsOrToken || {});
    const actualToken = typeof paramsOrToken === 'string' ? paramsOrToken : token;
    const search = new URLSearchParams();
    if (params.from) search.set('from', params.from);
    if (params.to) search.set('to', params.to);
    const query = search.toString();
    return adminRequest(`${basePath}/stats${query ? `?${query}` : ''}`, { method: 'GET', cache: 'no-store' }, actualToken);
  };

  const getDetail = async (phone, token = getStoredToken()) => {
    return adminRequest(`${basePath}/${encodeURIComponent(phone)}`, { method: 'GET', cache: 'no-store' }, token);
  };

  const getAssessments = async (phone, token = getStoredToken()) => {
    return adminRequest(`${basePath}/${encodeURIComponent(phone)}/assessments`, { method: 'GET', cache: 'no-store' }, token);
  };

  const update = async (phone, payload, token = getStoredToken()) => {
    return adminRequest(`${basePath}/${encodeURIComponent(phone)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      cache: 'no-store',
    }, token);
  };

  const bulk = async (payload, token = getStoredToken()) => {
    return adminRequest(`${basePath}/bulk`, {
      method: 'POST',
      body: JSON.stringify(payload),
      cache: 'no-store',
    }, token);
  };

  const exportCsv = async (paramsOrToken = {}, token = getStoredToken()) => {
    const params = typeof paramsOrToken === 'string' || paramsOrToken == null ? {} : paramsOrToken;
    const actualToken = typeof paramsOrToken === 'string' ? paramsOrToken : token;
    const search = new URLSearchParams();
    appendWebinarProgressFilterParams(search, params);
    const query = search.toString();
    const url = `${getApiBaseUrl()}/admin${basePath}/export${query ? `?${query}` : ''}`;
    const headers = {};
    if (actualToken) headers.Authorization = `Bearer ${actualToken}`;
    const response = await fetch(url, { method: 'GET', headers });
    if (!response.ok) {
      if (response.status === 401) {
        notifyAdminUnauthorized({ endpoint: `/admin${basePath}/export`, status: 401 });
      }
      let message = 'Export failed';
      try {
        const data = await response.json();
        message = data.message || message;
      } catch {
        message = response.statusText || message;
      }
      return { success: false, message, status: response.status };
    }
    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition');
    const cohortSlug = basePath.includes('26-27') ? '26-27' : '25-26';
    let filename = `training-progress-${cohortSlug}-${new Date().toISOString().slice(0, 10)}.csv`;
    if (disposition) {
      const match = /filename="?([^"]+)"?/.exec(disposition);
      if (match) filename = match[1];
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
    return { success: true };
  };

  return { getList, getStats, getDetail, getAssessments, update, bulk, exportCsv };
}

export const webinarProgressAdminApi = createWebinarProgressAdminApi('/webinar-progress');
export const webinarProgress2627AdminApi = createWebinarProgressAdminApi('/webinar-progress-26-27');

export const getWebinarProgressList = webinarProgressAdminApi.getList;
export const getWebinarProgressStats = webinarProgressAdminApi.getStats;
export const getWebinarProgressDetail = webinarProgressAdminApi.getDetail;
export const getWebinarUserAssessments = webinarProgressAdminApi.getAssessments;
export const adminUpdateWebinarProgress = webinarProgressAdminApi.update;
export const bulkWebinarProgress = webinarProgressAdminApi.bulk;

/**
 * POST /api/admin/certificates/bulk-download — ZIP with PNG, PDF per found cert + manifest.csv
 * @param {{ mobileNumbers?: string[], mobileNumbersText?: string }} payload
 */
export const bulkDownloadCertificates = async (payload = {}, token = getStoredToken()) => {
  const url = `${getApiBaseUrl()}/admin/certificates/bulk-download`;
  const headers = { 'Content-Type': 'application/json; charset=utf-8' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    if (response.status === 401) {
      notifyAdminUnauthorized({ endpoint: '/admin/certificates/bulk-download', status: 401 });
    }
    let message = 'Bulk certificate download failed';
    try {
      const data = await response.json();
      message = data.message || message;
    } catch {
      message = response.statusText || message;
    }
    return { success: false, message, status: response.status };
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition');
  let filename = `certificates-bulk-${new Date().toISOString().slice(0, 10)}.zip`;
  if (disposition) {
    const match = /filename="?([^"]+)"?/.exec(disposition);
    if (match) filename = match[1];
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  return { success: true };
};

export const getWebinarProgressExport = webinarProgressAdminApi.exportCsv;

export async function getAdminLeadsExport(params = {}, token = getStoredToken()) {
  const search = new URLSearchParams();
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.selectedSlot) search.set('selectedSlot', params.selectedSlot);
  if (params.slotDate && String(params.slotDate).trim()) search.set('slotDate', String(params.slotDate).trim());
  if (params.utm_content) search.set('utm_content', params.utm_content);
  const query = search.toString();
  const url = `${getApiBaseUrl()}/admin/leads/export${query ? `?${query}` : ''}`;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { method: 'GET', headers });
  if (!response.ok) {
    if (response.status === 401) {
      notifyAdminUnauthorized({ endpoint: '/admin/leads/export', status: 401 });
    }
    let message = 'Export failed';
    try {
      const data = await response.json();
      message = data.message || message;
    } catch {
      message = response.statusText || message;
    }
    return { success: false, message, status: response.status };
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition');
  let filename = `guidexpert-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  if (disposition) {
    const match = /filename="?([^"]+)"?/.exec(disposition);
    if (match) filename = match[1];
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  return { success: true };
}

/** POST /admin/blogs — create blog (admin). */
export const adminCreateBlog = async (payload, token = getStoredToken()) => {
  return adminRequest(
    '/blogs',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
};

/** PUT /admin/blogs/:id — update blog (admin). */
export const adminUpdateBlog = async (id, payload, token = getStoredToken()) => {
  return adminRequest(
    `/blogs/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    token
  );
};

/** DELETE /admin/blogs/:id — delete blog (admin). */
export const adminDeleteBlog = async (id, token = getStoredToken()) => {
  return adminRequest(`/blogs/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
};

/** GET /admin/app-settings/sidebar — get admin sidebar organization config. */
export const getSidebarConfig = async (token = getStoredToken()) => {
  return adminRequest('/app-settings/sidebar', { method: 'GET' }, token);
};

/**
 * PATCH /admin/app-settings/sidebar — update sidebar organization (super-admin only).
 * @param {{ sectionsEnabled?: { counsellors?: boolean, students?: boolean }, overrides?: Record<string, string> }} config
 */
export const setSidebarConfig = async (config, token = getStoredToken()) => {
  return adminRequest('/app-settings/sidebar', {
    method: 'PATCH',
    body: JSON.stringify(config && typeof config === 'object' ? config : {}),
  }, token);
};

/** GET /admin/app-settings/osvi — get OSVI toggle state. */
export const getOsviSetting = async (token = getStoredToken()) => {
  return adminRequest('/app-settings/osvi', { method: 'GET' }, token);
};

/**
 * PATCH /admin/app-settings/osvi — update OSVI settings (super-admin only).
 * @param {boolean|{enabled?: boolean, osviAbandonedDelayMs?: number}} input
 */
export const setOsviSetting = async (input, token = getStoredToken()) => {
  const body =
    typeof input === 'boolean'
      ? { enabled: input }
      : (input && typeof input === 'object' ? input : {});
  return adminRequest('/app-settings/osvi', { method: 'PATCH', body: JSON.stringify(body) }, token);
};

/** GET /admin/system-prompt — Flow V3 chatbot system prompt. */
export const getSystemPrompt = async (token = getStoredToken()) => {
  return adminRequest('/system-prompt', { method: 'GET' }, token);
};

/**
 * PUT /admin/system-prompt — update Flow V3 system prompt (super-admin only).
 * @param {string} text
 */
export const setSystemPrompt = async (text, token = getStoredToken()) => {
  return adminRequest('/system-prompt', {
    method: 'PUT',
    body: JSON.stringify({ text: typeof text === 'string' ? text : '' }),
  }, token);
};

/**
 * POST /admin/chatbot/clear-profile — full WhatsApp lead reset for one phone (super-admin).
 * Deletes profile, chat history, handoffs, and bot state.
 * @param {string} phone
 */
export const clearChatbotProfile = async (phone, token = getStoredToken()) => {
  return adminRequest(
    '/chatbot/clear-profile',
    {
      method: 'POST',
      body: JSON.stringify({ phone: String(phone ?? '') }),
    },
    token
  );
};

/** GET /admin/system-prompt/history — recent system prompt versions (preview). */
export const getSystemPromptHistory = async (token = getStoredToken()) => {
  return adminRequest('/system-prompt/history', { method: 'GET' }, token);
};

/** GET /admin/system-prompt/history/:id — full prompt text for one version. */
export const getSystemPromptHistoryItem = async (id, token = getStoredToken()) => {
  return adminRequest(`/system-prompt/history/${encodeURIComponent(id)}`, { method: 'GET' }, token);
};

/** GET /osvi/call-sessions — list CRM-stored OSVI call sessions (admin auth, no /admin prefix). */
export const getOsviCallSessionsData = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', params.page);
  if (params.limit != null) search.set('limit', params.limit);
  const query = search.toString();
  const url = `${getApiBaseUrl()}/osvi/call-sessions${query ? `?${query}` : ''}`;
  const headers = {
    'Content-Type': 'application/json',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const response = await fetch(url, { method: 'GET', headers });
    let data;
    try {
      data = await response.json();
    } catch {
      data = { message: 'Invalid response' };
    }
    if (!response.ok) {
      if (response.status === 401) {
        notifyAdminUnauthorized({ endpoint: '/osvi/call-sessions', status: 401 });
      }
      return {
        success: false,
        message: data.message || 'Request failed',
        status: response.status,
        data,
      };
    }
    return { success: true, data, status: response.status };
  } catch (error) {
    const isNetworkError = error.message === 'Failed to fetch' || error.name === 'TypeError';
    const message = isNetworkError
      ? `Cannot reach server. Check API URL (${getApiBaseUrl()}) and network connectivity.`
      : (error.message || 'Network error');
    return {
      success: false,
      message,
      status: 0,
      error,
    };
  }
};

/** GET /admin/poster-downloads — paginated poster download events. Pass includeStats: true to also get chart aggregates (one round trip). */
export const getPosterDownloads = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', String(params.page));
  if (params.limit != null) search.set('limit', String(params.limit));
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.posterKey) search.set('posterKey', params.posterKey);
  if (params.q) search.set('q', params.q);
  if (params.counsellorId) search.set('counsellorId', params.counsellorId);
  if (params.includeStats === true) search.set('includeStats', '1');
  const query = search.toString();
  return adminRequest(`/poster-downloads${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

/** GET /admin/poster-downloads/stats — aggregates by poster and day. */
export const getPosterDownloadStats = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  const query = search.toString();
  return adminRequest(`/poster-downloads/stats${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

/** GET /admin/college-comparisons — saved college comparison searches. */
export const getCollegeComparisons = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page != null) search.set('page', String(params.page));
  if (params.limit != null) search.set('limit', String(params.limit));
  if (params.phone) search.set('phone', params.phone);
  if (params.q) search.set('q', params.q);
  const query = search.toString();
  return adminRequest(`/college-comparisons${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

/** GET /admin/posters?audience=counsellor|pro — list poster templates for one library. */
export const listPosterTemplates = async (audience = 'counsellor', token = getStoredToken()) => {
  const library = audience === 'pro' ? 'pro' : 'counsellor';
  const query = new URLSearchParams({ audience: library }).toString();
  return adminRequest(
    `/posters?${query}`,
    { method: 'GET', headers: { 'X-Poster-Audience': library } },
    token
  );
};

function posterLibrary(audience) {
  return audience === 'pro' ? 'pro' : 'counsellor';
}

function posterAudienceOptions(audience, options = {}) {
  const library = posterLibrary(audience);
  return {
    ...options,
    headers: {
      ...(options.headers || {}),
      'X-Poster-Audience': library,
    },
  };
}

function posterAudiencePath(path, audience) {
  const library = posterLibrary(audience);
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}audience=${encodeURIComponent(library)}`;
}

/** GET /admin/posters/:id */
export const getPosterTemplate = async (id, audience = 'counsellor', token = getStoredToken()) => {
  return adminRequest(
    posterAudiencePath(`/posters/${encodeURIComponent(id)}`, audience),
    posterAudienceOptions(audience, { method: 'GET' }),
    token
  );
};

/** POST /admin/posters — body: { name, route, svgTemplate, elements } */
export const createPosterTemplate = async (payload, token = getStoredToken()) => {
  const audience = posterLibrary(payload?.audience);
  return adminRequest(
    posterAudiencePath('/posters', audience),
    posterAudienceOptions(audience, {
      method: 'POST',
      body: JSON.stringify({ ...payload, audience }),
    }),
    token
  );
};

/** PUT /admin/posters/:id */
export const updatePosterTemplate = async (id, payload, token = getStoredToken()) => {
  const audience = posterLibrary(payload?.audience);
  return adminRequest(
    posterAudiencePath(`/posters/${encodeURIComponent(id)}`, audience),
    posterAudienceOptions(audience, {
      method: 'PUT',
      body: JSON.stringify({ ...payload, audience }),
    }),
    token
  );
};

/** DELETE /admin/posters/:id */
export const deletePosterTemplate = async (id, audience = 'counsellor', token = getStoredToken()) => {
  return adminRequest(
    posterAudiencePath(`/posters/${encodeURIComponent(id)}`, audience),
    posterAudienceOptions(audience, { method: 'DELETE' }),
    token
  );
};

/** POST /admin/posters/:id/publish */
export const publishPosterTemplate = async (id, audience = 'counsellor', token = getStoredToken()) => {
  return adminRequest(
    posterAudiencePath(`/posters/${encodeURIComponent(id)}/publish`, audience),
    posterAudienceOptions(audience, {
      method: 'POST',
      body: JSON.stringify({ audience: posterLibrary(audience) }),
    }),
    token
  );
};

/** POST /admin/posters/:id/unpublish */
export const unpublishPosterTemplate = async (id, audience = 'counsellor', token = getStoredToken()) => {
  return adminRequest(
    posterAudiencePath(`/posters/${encodeURIComponent(id)}/unpublish`, audience),
    posterAudienceOptions(audience, {
      method: 'POST',
      body: JSON.stringify({ audience: posterLibrary(audience) }),
    }),
    token
  );
};

/** POST /admin/posters/:id/marketing-featured — body: { featured: boolean } */
export const setPosterMarketingFeatured = async (id, featured, audience = 'counsellor', token = getStoredToken()) => {
  const library = posterLibrary(audience);
  return adminRequest(
    posterAudiencePath(`/posters/${encodeURIComponent(id)}/marketing-featured`, library),
    posterAudienceOptions(library, {
      method: 'POST',
      body: JSON.stringify({ featured: !!featured, audience: library }),
    }),
    token
  );
};

function buildAnalyticsQuery(params = {}) {
  const search = new URLSearchParams();
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.fromDate) search.set('fromDate', params.fromDate);
  if (params.toDate) search.set('toDate', params.toDate);
  if (params.productLine) search.set('productLine', params.productLine);
  if (params.preset) search.set('preset', params.preset);
  if (params.sinceDays != null) search.set('sinceDays', String(params.sinceDays));
  const query = search.toString();
  return query ? `?${query}` : '';
}

/** GET /admin/analytics/lifecycle/funnel */
export const getLifecycleFunnel = async (params = {}, token = getStoredToken()) => {
  return adminRequest(`/analytics/lifecycle/funnel${buildAnalyticsQuery(params)}`, { method: 'GET' }, token);
};

/** GET /admin/analytics/executive/summary */
export const getExecutiveSummary = async (params = {}, token = getStoredToken()) => {
  return adminRequest(`/analytics/executive/summary${buildAnalyticsQuery(params)}`, { method: 'GET' }, token);
};

/** GET /admin/analytics/lifecycle/validation */
export const getLifecycleValidation = async (params = {}, token = getStoredToken()) => {
  return adminRequest(`/analytics/lifecycle/validation${buildAnalyticsQuery(params)}`, { method: 'GET' }, token);
};

/** GET /admin/analytics/alerts */
export const getAnalyticsAlerts = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.status) search.set('status', params.status);
  if (params.severity) search.set('severity', params.severity);
  if (params.productLine) search.set('productLine', params.productLine);
  if (params.type) search.set('type', params.type);
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  const query = search.toString();
  return adminRequest(`/analytics/alerts${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

/** POST /admin/analytics/alerts/:id/acknowledge */
export const acknowledgeAnalyticsAlert = async (id, token = getStoredToken()) => {
  return adminRequest(`/analytics/alerts/${encodeURIComponent(id)}/acknowledge`, { method: 'POST' }, token);
};

/** POST /admin/analytics/alerts/:id/resolve */
export const resolveAnalyticsAlert = async (id, token = getStoredToken()) => {
  return adminRequest(`/analytics/alerts/${encodeURIComponent(id)}/resolve`, { method: 'POST' }, token);
};

/** GET /admin/analytics/followup-effectiveness */
export const getFollowupEffectiveness = async (params = {}, token = getStoredToken()) => {
  return adminRequest(`/analytics/followup-effectiveness${buildAnalyticsQuery(params)}`, { method: 'GET' }, token);
};

/** GET /admin/analytics/counsellor-performance */
export const getCounsellorPerformance = async (params = {}, token = getStoredToken()) => {
  return adminRequest(`/analytics/counsellor-performance${buildAnalyticsQuery(params)}`, { method: 'GET' }, token);
};

/** GET /admin/analytics/reports/latest */
export const getLatestExecutiveReport = async (token = getStoredToken()) => {
  return adminRequest('/analytics/reports/latest', { method: 'GET' }, token);
};

/** GET /admin/analytics/reports/history */
export const getExecutiveReportHistory = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  const query = search.toString();
  return adminRequest(`/analytics/reports/history${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

/** GET /admin/analytics/reports/:date */
export const getExecutiveReportByDate = async (date, token = getStoredToken()) => {
  return adminRequest(`/analytics/reports/${encodeURIComponent(date)}`, { method: 'GET' }, token);
};

/** POST /admin/analytics/reports/generate */
export const generateExecutiveReport = async (params = {}, token = getStoredToken()) => {
  return adminRequest(
    '/analytics/reports/generate',
    {
      method: 'POST',
      body: JSON.stringify({
        reportDate: params.reportDate,
        force: params.force === true,
      }),
    },
    token
  );
};

/** GET /admin/analytics/demand/summary */
export const getDemandIntelligenceSummary = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.window != null) search.set('window', String(params.window));
  if (params.days != null) search.set('days', String(params.days));
  const query = search.toString();
  return adminRequest(`/analytics/demand/summary${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

/** GET /admin/analytics/predictions/:phone */
export const getLeadPrediction = async (phone, params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.force) search.set('force', 'true');
  const query = search.toString();
  return adminRequest(
    `/analytics/predictions/${encodeURIComponent(phone)}${query ? `?${query}` : ''}`,
    { method: 'GET' },
    token
  );
};

/** GET /admin/analytics/predictions/portfolio */
export const getPredictionPortfolio = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.stage) search.set('stage', params.stage);
  if (params.minScore != null && params.minScore !== '') search.set('minScore', String(params.minScore));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.sortBy) search.set('sortBy', params.sortBy);
  if (params.sinceDays) search.set('sinceDays', String(params.sinceDays));
  const query = search.toString();
  return adminRequest(`/analytics/predictions/portfolio${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

/** POST /admin/analytics/predictions/recompute */
export const recomputePredictions = async (body = {}, token = getStoredToken()) => {
  return adminRequest(
    '/analytics/predictions/recompute',
    {
      method: 'POST',
      body: JSON.stringify(body),
    },
    token
  );
};

/** Student workspace education updates (admin) */
export const getStudentWorkspaceUpdates = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.status) search.set('status', params.status);
  const query = search.toString();
  return adminRequest(`/student-workspace-updates${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getStudentWorkspaceUpdateById = async (id, token = getStoredToken()) =>
  adminRequest(`/student-workspace-updates/${encodeURIComponent(id)}`, { method: 'GET' }, token);

export const createStudentWorkspaceUpdate = async (body, token = getStoredToken()) =>
  adminRequest('/student-workspace-updates', { method: 'POST', body: JSON.stringify(body) }, token);

export const updateStudentWorkspaceUpdate = async (id, body, token = getStoredToken()) =>
  adminRequest(`/student-workspace-updates/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  }, token);

export const deleteStudentWorkspaceUpdate = async (id, token = getStoredToken()) =>
  adminRequest(`/student-workspace-updates/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);

export const publishStudentWorkspaceUpdate = async (id, token = getStoredToken()) =>
  adminRequest(`/student-workspace-updates/${encodeURIComponent(id)}/publish`, { method: 'POST' }, token);

export const unpublishStudentWorkspaceUpdate = async (id, token = getStoredToken()) =>
  adminRequest(`/student-workspace-updates/${encodeURIComponent(id)}/unpublish`, { method: 'POST' }, token);

/** Student testimonials (admin) */
export const getStudentTestimonials = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.status) search.set('status', params.status);
  const query = search.toString();
  return adminRequest(`/student-testimonials${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const createStudentTestimonial = async (body, token = getStoredToken()) =>
  adminRequest('/student-testimonials', { method: 'POST', body: JSON.stringify(body) }, token);

export const updateStudentTestimonial = async (id, body, token = getStoredToken()) =>
  adminRequest(`/student-testimonials/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  }, token);

export const deleteStudentTestimonial = async (id, token = getStoredToken()) =>
  adminRequest(`/student-testimonials/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);

export const publishStudentTestimonial = async (id, token = getStoredToken()) =>
  adminRequest(`/student-testimonials/${encodeURIComponent(id)}/publish`, { method: 'POST' }, token);

export const unpublishStudentTestimonial = async (id, token = getStoredToken()) =>
  adminRequest(`/student-testimonials/${encodeURIComponent(id)}/unpublish`, { method: 'POST' }, token);

/** Student resources (admin) */
export const RESOURCE_CHUNK_SIZE = 2 * 1024 * 1024;
// Vercel functions reject bodies over ~4.5MB. Base64 JSON is ~33% larger than the PDF.
export const RESOURCE_DIRECT_MAX_SIZE = 2 * 1024 * 1024;

function isPdfUploadFile(file) {
  if (!file) return false;
  const nameOk = /\.pdf$/i.test(String(file.name || ''));
  const type = String(file.type || '').toLowerCase();
  const typeOk = !type || type === 'application/pdf' || type === 'application/x-pdf';
  return nameOk && typeOk;
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',').pop() : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export const uploadStudentResourceDirect = async (body, token = getStoredToken()) =>
  adminRequest('/resources/upload/direct', { method: 'POST', body: JSON.stringify(body) }, token);

export const getStudentResources = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.status) search.set('status', params.status);
  const query = search.toString();
  return adminRequest(`/resources${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const getStudentResourceDownloadLogs = async (params = {}, token = getStoredToken()) => {
  const search = new URLSearchParams();
  if (params.resourceId) search.set('resourceId', params.resourceId);
  if (params.limit) search.set('limit', String(params.limit));
  if (params.skip) search.set('skip', String(params.skip));
  const query = search.toString();
  return adminRequest(`/resources/downloads${query ? `?${query}` : ''}`, { method: 'GET' }, token);
};

export const initStudentResourceUpload = async (body, token = getStoredToken()) =>
  adminRequest('/resources/upload/init', { method: 'POST', body: JSON.stringify(body) }, token);

export const uploadStudentResourceChunk = async (formData, token = getStoredToken()) => {
  const url = `${getApiBaseUrl()}/admin/resources/upload/chunk`;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const response = await fetch(url, { method: 'POST', headers, body: formData });
    const data = await response.json();
    if (!response.ok) {
      return {
        success: false,
        message: data?.message || `Upload failed (${response.status})`,
      };
    }
    return data;
  } catch (err) {
    return { success: false, message: err?.message || 'Network error' };
  }
};

export const completeStudentResourceUpload = async (body, token = getStoredToken()) =>
  adminRequest('/resources/upload/complete', { method: 'POST', body: JSON.stringify(body) }, token);

async function uploadStudentResourcePdfChunked(
  file,
  { title = '', description = '', onProgress, token = getStoredToken() } = {}
) {
  const totalChunks = Math.ceil(file.size / RESOURCE_CHUNK_SIZE);
  const initRes = await initStudentResourceUpload(
    {
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'application/pdf',
      title,
      description,
      totalChunks,
    },
    token
  );
  if (!initRes.success) return initRes;
  const uploadId = initRes.data?.data?.uploadId;
  if (!uploadId) return { success: false, message: 'Upload session not created' };

  for (let i = 0; i < totalChunks; i += 1) {
    const start = i * RESOURCE_CHUNK_SIZE;
    const chunkBlob = file.slice(start, start + RESOURCE_CHUNK_SIZE);
    const formData = new FormData();
    formData.append('uploadId', uploadId);
    formData.append('chunkIndex', String(i));
    formData.append('chunk', chunkBlob, `chunk-${i}.pdf`);
    const chunkRes = await uploadStudentResourceChunk(formData, token);
    if (!chunkRes.success) return chunkRes;
    onProgress?.(0.1 + ((i + 1) / totalChunks) * 0.85);
  }

  const completeRes = await completeStudentResourceUpload({ uploadId, title, description }, token);
  onProgress?.(1);
  if (!completeRes.success) return completeRes;
  return { success: true, data: completeRes.data?.data || completeRes.data };
}

export async function uploadStudentResourcePdf(
  file,
  { title = '', description = '', onProgress, token = getStoredToken() } = {}
) {
  if (!isPdfUploadFile(file)) {
    return { success: false, message: 'Please select a valid PDF file (.pdf)' };
  }
  if (file.size > 20 * 1024 * 1024) {
    return { success: false, message: 'PDF must be 20MB or smaller' };
  }

  onProgress?.(0.05);

  if (file.size <= RESOURCE_DIRECT_MAX_SIZE) {
    const fileBase64 = await readFileAsBase64(file);
    onProgress?.(0.6);
    const directRes = await uploadStudentResourceDirect(
      {
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/pdf',
        fileBase64,
        title,
        description,
      },
      token
    );
    if (directRes.success) {
      onProgress?.(1);
      return { success: true, data: directRes.data?.data || directRes.data };
    }
    if (directRes.status !== 413) return directRes;
    onProgress?.(0.08);
  }

  return uploadStudentResourcePdfChunked(file, { title, description, onProgress, token });
}

export const updateStudentResource = async (id, body, token = getStoredToken()) =>
  adminRequest(`/resources/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  }, token);

export const publishStudentResource = async (id, token = getStoredToken()) =>
  adminRequest(`/resources/${encodeURIComponent(id)}/publish`, { method: 'POST' }, token);

export const unpublishStudentResource = async (id, token = getStoredToken()) =>
  adminRequest(`/resources/${encodeURIComponent(id)}/unpublish`, { method: 'POST' }, token);

export const deleteStudentResource = async (id, token = getStoredToken()) =>
  adminRequest(`/resources/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);

/** POST /admin/answer-studio/generate — prompt-only answer. Body is platform and question only. */
export const generateAnswerStudio = async ({ platform, question }, token = getStoredToken()) =>
  adminRequest('/answer-studio/generate', {
    method: 'POST',
    body: JSON.stringify({ platform, question }),
  }, token);

function answerStudioPromptQuery(params = {}) {
  const search = new URLSearchParams();
  if (params.platform) search.set('platform', params.platform);
  if (params.page != null) search.set('page', String(params.page));
  if (params.limit != null) search.set('limit', String(params.limit));
  if (params.key) search.set('key', params.key);
  const query = search.toString();
  return query ? `?${query}` : '';
}

/** GET /admin/answer-studio/prompts — metadata only. The prompt body is omitted. */
export const listAnswerStudioPrompts = async (params = {}, token = getStoredToken()) =>
  adminRequest(`/answer-studio/prompts${answerStudioPromptQuery(params)}`, { method: 'GET' }, token);

/** GET /admin/answer-studio/prompts/:id — includes the immutable prompt body. */
export const getAnswerStudioPrompt = async (id, token = getStoredToken()) =>
  adminRequest(`/answer-studio/prompts/${encodeURIComponent(id)}`, { method: 'GET' }, token);

/** POST /admin/answer-studio/prompts — create a draft. Body is key, platform, and body. */
export const createAnswerStudioPrompt = async (payload, token = getStoredToken()) =>
  adminRequest('/answer-studio/prompts', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, token);

/** POST /admin/answer-studio/prompts/:id/versions — create a new draft version. */
export const createAnswerStudioPromptVersion = async (id, payload, token = getStoredToken()) =>
  adminRequest(`/answer-studio/prompts/${encodeURIComponent(id)}/versions`, {
    method: 'POST',
    body: JSON.stringify(payload),
  }, token);

/** POST /admin/answer-studio/prompts/:id/activate */
export const activateAnswerStudioPrompt = async (id, token = getStoredToken()) =>
  adminRequest(`/answer-studio/prompts/${encodeURIComponent(id)}/activate`, { method: 'POST' }, token);

/** POST /admin/answer-studio/prompts/:id/deactivate */
export const deactivateAnswerStudioPrompt = async (id, token = getStoredToken()) =>
  adminRequest(`/answer-studio/prompts/${encodeURIComponent(id)}/deactivate`, { method: 'POST' }, token);

function supportEmailQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : '';
}

export const getSupportEmailOverview = async (params = {}, token = getStoredToken()) =>
  adminRequest(`/support-email/overview${supportEmailQuery(params)}`, { method: 'GET' }, token);

export const listSupportEmailTickets = async (params = {}, token = getStoredToken()) =>
  adminRequest(`/support-email/tickets${supportEmailQuery(params)}`, { method: 'GET' }, token);

export const getSupportEmailTicket = async (id, token = getStoredToken()) =>
  adminRequest(`/support-email/tickets/${encodeURIComponent(id)}`, { method: 'GET' }, token);

export const reviewSupportEmailTicket = async (id, payload, token = getStoredToken()) =>
  adminRequest(`/support-email/tickets/${encodeURIComponent(id)}/review`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, token);

export const listSupportEmailJobs = async (params = {}, token = getStoredToken()) =>
  adminRequest(`/support-email/jobs${supportEmailQuery(params)}`, { method: 'GET' }, token);

export const retrySupportEmailJob = async (id, token = getStoredToken()) =>
  adminRequest(`/support-email/jobs/${encodeURIComponent(id)}/retry`, { method: 'POST' }, token);

export const getSupportEmailHealth = async (token = getStoredToken()) =>
  adminRequest('/support-email/health', { method: 'GET' }, token);

export const testSupportEmailGraphAuthentication = async (token = getStoredToken()) =>
  adminRequest('/support-email/graph-authentication', { method: 'GET' }, token);

export const getIngestionPolicy = async (token = getStoredToken()) =>
  adminRequest('/support-email/ingestion-policy', { method: 'GET' }, token);

export const createIngestionPolicy = async (payload, token = getStoredToken()) =>
  adminRequest('/support-email/ingestion-policy', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, token);

export const updateIngestionPolicy = async (payload, token = getStoredToken()) =>
  adminRequest('/support-email/ingestion-policy', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, token);

export const getSingleEmailTestReadiness = async (token = getStoredToken()) =>
  adminRequest('/support-email/single-email-test/readiness', { method: 'GET' }, token);

export const runSingleEmailTest = async (graphMessageId, token = getStoredToken()) =>
  adminRequest('/support-email/single-email-test', {
    method: 'POST',
    body: JSON.stringify({ graphMessageId }),
  }, token);

export function supportEmailAttachmentUrl(id) {
  return `${getApiBaseUrl()}/admin/support-email/attachments/${encodeURIComponent(id)}`;
}
