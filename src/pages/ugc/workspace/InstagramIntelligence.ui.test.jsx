import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getUgcInstagramAnalytics, listUgcInstagramAccounts } from '../../../utils/adminApi';
import InstagramIntelligence from './InstagramIntelligence';

vi.mock('../../../utils/adminApi', () => ({
  getUgcInstagramAnalytics: vi.fn(),
  listUgcInstagramAccounts: vi.fn(),
}));

const accounts = [
  { id: 'a', name: 'Alpha', handle: 'alpha' },
  { id: 'b', name: 'Beta', handle: 'beta' },
];
const unavailable = { total: null, available: 0 };
const metrics = { likes: unavailable, comments: unavailable, views: unavailable };

function payload(params = {}) {
  const selectedAccounts = accounts.filter((row) => params.accountIds?.split(',').includes(row.id));
  const rows = (selectedAccounts.length ? selectedAccounts : accounts).map((row) => ({
    ...row, metrics, history: { count: 0, points: [] }, followerRate: null,
    followerSamples: 0, viewSamples: 0, periodOwned: 0, periodContent: 0,
  }));
  return { success: true, data: {
    scope: { timezone: 'Asia/Kolkata' },
    summary: { accounts: rows.length, creators: rows.length, verified: 0, followers: { value: 42, coverage: rows.length }, reported: { value: 0 }, collected: 0, withContent: 0, withoutContent: rows.length },
    counts: { collected: 0, eligible: 0, published: 0, classified: 0, review: 0 },
    metrics, selectedAccounts,
    daily: { rows: [] }, weekly: { rows: [] }, audience: [], formats: [], genres: [],
    top: { rows: [], page: 1, total: 0, pageSize: 6 },
    accounts: { rows, total: rows.length, page: 1, pageSize: 10 },
    attention: { rows: [], counts: {} },
  } };
}

function open(path = '/ugc/admin/instagram') {
  return render(<MemoryRouter initialEntries={[path]}><InstagramIntelligence /></MemoryRouter>);
}

beforeEach(() => {
  vi.resetAllMocks();
  getUgcInstagramAnalytics.mockImplementation(async (params) => payload(params));
  listUgcInstagramAccounts.mockResolvedValue({ success: true, data: { rows: accounts, page: 1, total: 2 } });
});
afterEach(cleanup);

it('opens the complete platform scope and preserves explicit account drill-downs', async () => {
  open();
  expect(await screen.findByText('All Instagram accounts')).toBeTruthy();
  expect(await screen.findByText('2 creators · 0 verified')).toBeTruthy();
  expect(getUgcInstagramAnalytics.mock.calls[0][0]).toMatchObject({ accountIds: '', range: '30d' });
  expect(listUgcInstagramAccounts).not.toHaveBeenCalled();
  expect(screen.getByRole('link', { name: 'Open analytics for Beta' }).getAttribute('href')).toBe('/ugc/admin/accounts/b');
  expect(screen.getByText('No observed publications in the selected period.')).toBeTruthy();
});

it('preserves the publication filter and ignores a late response from a superseded request', async () => {
  let release;
  getUgcInstagramAnalytics.mockImplementation((params) => {
    if (params.range === '7d') return new Promise((resolve) => { release = resolve; });
    return Promise.resolve(payload(params));
  });
  open();
  await screen.findByText('2 creators · 0 verified');
  const period = screen.getByRole('combobox', { name: 'Publication period' });
  fireEvent.change(period, { target: { value: '7d' } });
  expect(await screen.findByText('Refreshing stored observations…')).toBeTruthy();
  fireEvent.change(period, { target: { value: 'all' } });
  await waitFor(() => expect(screen.queryByText('Refreshing stored observations…')).toBeNull());
  await act(async () => release({ success: false, message: 'Late failure' }));
  expect(period.value).toBe('all');
  expect(screen.queryByRole('alert')).toBeNull();
});

it('passes explicit multiple-account scopes without replacing individual analytics links', async () => {
  open('/ugc/admin/instagram?account=a,b&range=90d&section=accounts');
  expect(await screen.findByText('2 accounts')).toBeTruthy();
  expect(getUgcInstagramAnalytics.mock.calls[0][0]).toMatchObject({ accountIds: 'a,b', range: '90d' });
  expect(await screen.findByRole('heading', { name: 'Account performance' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Open analytics for Alpha' }).getAttribute('href')).toBe('/ugc/admin/accounts/a');
});
