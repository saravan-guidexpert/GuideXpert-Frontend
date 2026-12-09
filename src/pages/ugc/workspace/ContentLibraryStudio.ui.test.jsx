import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../../../contexts/AuthContext';

vi.mock('recharts', () => {
  const Pass = ({ children }) => <div>{children}</div>;
  return {
    ResponsiveContainer: Pass,
    LineChart: Pass,
    BarChart: Pass,
    Line: () => null,
    Bar: () => null,
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
    Legend: () => null,
    CartesianGrid: () => null,
  };
});

vi.mock('../../../utils/adminApi', () => ({
  getUgcStatus: vi.fn(),
  listUgcContentStudio: vi.fn(),
  listUgcCreators: vi.fn(async () => ({
    success: true,
    data: {
      creators: [
        {
          id: 'cr-1',
          displayName: 'Sushma Journal',
          organizationName: 'GuideXpert',
          accounts: [{ id: 'acc-1', platform: 'instagram', handle: 'sushma_journal' }],
        },
        {
          id: 'cr-2',
          displayName: 'Teja Talks',
          organizationName: 'GuideXpert',
          accounts: [{ id: 'acc-2', platform: 'youtube', handle: 'teja_yt' }],
        },
      ],
    },
  })),
}));

vi.mock('../../../utils/api', () => ({
  sendOtp: vi.fn(),
  verifyOtp: vi.fn(),
}));

import { getUgcStatus, listUgcContentStudio } from '../../../utils/adminApi';
import ContentLibraryPage from './ContentLibraryPage';

const statusResponse = {
  success: true,
  status: 200,
  data: {
    enabled: true,
    mode: 'metadata-only',
    classificationAvailable: true,
    liveSyncAvailable: false,
  },
};

function metric(availability, value = null) {
  return { availability, value };
}

function makeItem(overrides = {}) {
  return {
    contentId: 'cnt-1',
    platformContentId: 'cnt-1',
    platform: 'instagram',
    format: 'reel',
    title: metric('present', 'Everyday Creator Routine in Hyderabad'),
    caption: metric('present', 'Behind the scenes filming workflow and scripting notes.'),
    publishedAt: '2026-12-07T09:30:00.000Z',
    observedAt: '2026-12-07T11:15:00.000Z',
    permalink: metric('present', 'https://www.instagram.com/reel/ABC123/'),
    thumbnail: metric('present', 'https://scontent.cdninstagram.com/v/reel-portrait.jpg'),
    account: { id: 'acc-1', handle: metric('present', 'sushma_journal') },
    creator: { id: 'cr-1', displayName: 'Sushma Journal' },
    likes: metric('present', 2450),
    comments: metric('present', 84),
    views: metric('present', 18400),
    durationSeconds: metric('present', 38),
    relationship: 'owned',
    engagementRate: { availability: 'present', value: 0.137 },
    observations: [
      { observedAt: '2026-12-07T08:00:00.000Z', likeCount: metric('present', 1900), commentCount: metric('present', 60), viewCount: metric('present', 12000) },
      { observedAt: '2026-12-07T11:15:00.000Z', likeCount: metric('present', 2450), commentCount: metric('present', 84), viewCount: metric('present', 18400) },
    ],
    classification: {
      availability: 'present',
      status: 'classified',
      primaryGenre: 'education_learning',
      secondaryGenres: ['productivity'],
      reviewedAt: '2026-12-07T12:00:00.000Z',
    },
    activity: {
      published: true,
      collected: false,
      updated: true,
      classified: true,
      awaiting: false,
    },
    ...overrides,
  };
}

function makeStudioResponse({
  items = [
    makeItem(),
    makeItem({
      contentId: 'cnt-2',
      platformContentId: 'cnt-2',
      platform: 'youtube',
      format: 'video',
      title: metric('present', 'Deep Dive into Creator Analytics Architecture'),
      caption: metric('present', 'Full breakdown for engineering teams.'),
      publishedAt: '2026-12-07T07:00:00.000Z',
      permalink: metric('present', 'https://www.youtube.com/watch?v=xyz987'),
      thumbnail: metric('present', 'https://i.ytimg.com/vi/xyz987/hqdefault.jpg'),
      account: { id: 'acc-2', handle: metric('present', 'teja_yt') },
      creator: { id: 'cr-2', displayName: 'Teja Talks' },
      likes: metric('unsupported', null),
      comments: metric('unsupported', null),
      views: metric('unsupported', null),
      classification: { availability: 'unavailable', status: 'not_classified' },
      activity: { published: false, collected: true, updated: false, classified: false, awaiting: true },
    }),
    makeItem({
      contentId: 'cnt-3',
      platformContentId: 'cnt-3',
      platform: 'instagram',
      format: 'image',
      title: metric('present', 'Minimal Thumbnail Unavailable Example'),
      caption: metric('present', 'Static carousel cover frame.'),
      thumbnail: metric('missing', null),
      publishedAt: '2026-12-06T12:00:00.000Z',
      classification: { availability: 'present', status: 'review_required', primaryGenre: null },
      activity: { published: true, collected: true, updated: false, classified: false, awaiting: false },
    }),
  ],
  total = items.length,
  page = 1,
  pageSize = 10,
  summary = {
    matching: 62,
    instagram: 57,
    youtube: 5,
    published: 48,
    publishingCreators: 5,
    classified: 45,
  },
  activity = {
    published: 4,
    collected: 9,
    updated: 24,
    classified: 6,
    awaiting: 1,
    creators: 3,
  },
  days = [
    {
      date: '2026-12-07',
      count: 2,
      updatedAt: '2026-12-07T12:00:00.000Z',
      preview: {
        contentId: 'cnt-1',
        title: 'Everyday Creator Routine in Hyderabad',
        creator: '@sushma_journal',
        publishedAt: '2026-12-07T09:30:00.000Z',
        platform: 'instagram',
      },
    },
    { date: '2026-12-06', count: 1 },
  ],
} = {}) {
  return {
    success: true,
    status: 200,
    data: {
      studio: {
        summary,
        activity,
        days,
        mode: 'published',
      },
      content: {
        items,
        page,
        pageSize,
        total,
        sort: 'published_desc',
      },
    },
  };
}

function renderStudio(initialPath = '/ugc/admin/content?anchor=2026-12-07&view=calendar') {
  return render(
    <AuthContext.Provider value={{ user: { name: 'Admin', isSuperAdmin: true, sectionAccess: ['ugc'] }, isAuthenticated: true, logout: vi.fn() }}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/ugc/admin/content" element={<ContentLibraryPage />} />
          <Route path="/ugc/admin/creators/:creatorId" element={<h1>Creator Detail</h1>} />
          <Route path="/ugc/admin/content/:contentId" element={<h1>Content Detail</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

// The fixtures are written around 2026-12-07 and treat 2026-12-09 as an empty day. Pin the clock (Date only, so
// timeouts still run) so the suite does not change behaviour when it happens to run on that real calendar day.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-07T10:00:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.clearAllMocks();
});

describe('Content Studio V2 UI', () => {
  it('renders 6 KPI cards, segmented calendar modes, scales, daily summary, and View all', async () => {
    getUgcStatus.mockResolvedValue(statusResponse);
    listUgcContentStudio.mockResolvedValue(makeStudioResponse());

    renderStudio('/ugc/admin/content?anchor=2026-12-07&libraryView=calendar');

    expect(await screen.findByRole('heading', { name: /Content studio/i })).toBeInTheDocument();

    // 6 KPI cards
    const kpiRegion = screen.getByRole('region', { name: 'Content summary' });
    expect(within(kpiRegion).getByText('62')).toBeInTheDocument();
    expect(within(kpiRegion).getByText('Matching content')).toBeInTheDocument();
    expect(within(kpiRegion).getByText('Instagram')).toBeInTheDocument();
    expect(within(kpiRegion).getByText('YouTube')).toBeInTheDocument();
    expect(within(kpiRegion).getByText('Published in period')).toBeInTheDocument();
    expect(within(kpiRegion).getByText('Publishing creators')).toBeInTheDocument();
    expect(within(kpiRegion).getByText('Classified content')).toBeInTheDocument();

    // Segmented Calendar mode strip switches mode cleanly
    const modeGroup = screen.getByRole('group', { name: 'Calendar date basis' });
    fireEvent.click(within(modeGroup).getByRole('button', { name: 'Collected' }));
    await waitFor(() => {
      expect(listUgcContentStudio).toHaveBeenCalledWith(expect.objectContaining({ mode: 'collected' }), undefined, expect.anything());
    });

    // Scale switch: Week and Day
    const scaleGroup = screen.getByRole('group', { name: 'Calendar scale' });
    fireEvent.click(within(scaleGroup).getByRole('button', { name: 'Week' }));
    expect(await screen.findByText('+1 more')).toBeInTheDocument();

    fireEvent.click(within(scaleGroup).getByRole('button', { name: 'Day' }));
    expect(await screen.findByRole('heading', { name: /Monday, December 7, 2026/i })).toBeInTheDocument();

    // Daily summary metrics + View all action (in Month/Week agenda)
    const dailySummary = screen.getByLabelText('Selected date summary');
    expect(within(dailySummary).getByText('Views')).toBeInTheDocument();
    expect(within(dailySummary).getByText('36.8K')).toBeInTheDocument();
    expect(within(dailySummary).getByText('4,900')).toBeInTheDocument();

    fireEvent.click(within(scaleGroup).getByRole('button', { name: 'Month' }));
    fireEvent.click(await screen.findByRole('button', { name: /View all/i }));
    expect(await screen.findByText('Calendar date 2026-12-07')).toBeInTheDocument();
  });

  it('preserves filters across all 4 view tabs and handles empty-date actions', async () => {
    getUgcStatus.mockResolvedValue(statusResponse);
    listUgcContentStudio.mockImplementation(async (params) => {
      if (Object.values(params || {}).some((v) => String(v || '').includes('2026-12-09'))) {
        return makeStudioResponse({ items: [], total: 0 });
      }
      return makeStudioResponse();
    });

    const { container } = renderStudio('/ugc/admin/content?anchor=2026-12-07&libraryView=calendar');
    await screen.findByRole('heading', { name: /Content studio/i });

    // Switch across Gallery, Explorer, Table while keeping search query
    fireEvent.change(screen.getByLabelText('Search title or caption'), { target: { value: 'Hyderabad' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gallery' }));
    expect(await screen.findByRole('region', { name: 'Content gallery' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Explorer' }));
    expect(await screen.findByRole('region', { name: 'Content browser' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(await screen.findByRole('heading', { name: 'Content table' })).toBeInTheDocument();

    // Switch back to Calendar on empty date 2026-12-09 -> empty state actions appear
    fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
    const emptyDayButton = await waitFor(() => {
      const btn = container.querySelector('[data-date="2026-12-09"]');
      if (!btn) throw new Error('Calendar day button not yet mounted');
      return btn;
    });
    fireEvent.click(emptyDayButton);
    expect(await screen.findByText('No observed publications')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Return to Today' })).toBeInTheDocument();
  });

  it('renders smart gallery framing (portrait reel backdrop, landscape video, fallback artwork), inspector navigation, grouped filter drawer, and pagination', async () => {
    getUgcStatus.mockResolvedValue(statusResponse);
    listUgcContentStudio.mockResolvedValue(makeStudioResponse({ total: 85, page: 2, pageSize: 10 }));

    renderStudio('/ugc/admin/content?libraryView=gallery&page=2');

    const gallery = await screen.findByRole('region', { name: 'Content gallery' });

    // Portrait reel gets blurred backdrop, missing thumbnail gets fallback
    expect(gallery.querySelectorAll('.cs-thumb-backdrop').length).toBeGreaterThanOrEqual(1);
    expect(gallery.querySelectorAll('.cs-thumb-box.is-fallback').length).toBe(1);

    // Card metrics & badges
    expect(screen.getAllByText('2,450').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('18.4K').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Education & learning').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Review required')).toBeInTheDocument();

    // Pagination numbered controls + active page
    const pagerNav = screen.getByRole('navigation', { name: 'Pagination' });
    expect(within(pagerNav).getByRole('button', { name: '2' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(within(pagerNav).getByRole('button', { name: '9' }));
    await waitFor(() => {
      expect(listUgcContentStudio).toHaveBeenCalledWith(expect.objectContaining({ page: '9' }), undefined, expect.anything());
    });

    // Grouped Filter Drawer
    fireEvent.click(screen.getByRole('button', { name: /Filters/i }));
    const drawer = await screen.findByRole('dialog', { name: 'Filters' });
    expect(within(drawer).getByText('Account scope')).toBeInTheDocument();
    expect(within(drawer).getByText('Content attributes')).toBeInTheDocument();
    expect(within(drawer).getByText('Classification')).toBeInTheDocument();
    expect(within(drawer).getByText('Performance')).toBeInTheDocument();
    expect(within(drawer).getByText('Observation')).toBeInTheDocument();

    fireEvent.change(within(drawer).getByLabelText('Minimum likes'), { target: { value: '500' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Apply filters' }));
    await waitFor(() => {
      expect(listUgcContentStudio).toHaveBeenCalledWith(expect.objectContaining({ minLikes: '500' }), undefined, expect.anything());
    });

    // Inspector Drawer navigation (open -> Next -> Previous -> Close)
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Everyday Creator Routine in Hyderabad' }));
    const inspector = await screen.findByRole('dialog', { name: 'Everyday Creator Routine in Hyderabad' });
    expect(within(inspector).getByRole('heading', { name: 'Everyday Creator Routine in Hyderabad' })).toBeInTheDocument();

    fireEvent.click(within(inspector).getByRole('button', { name: 'Next post' }));
    expect(within(inspector).getByRole('heading', { name: 'Deep Dive into Creator Analytics Architecture' })).toBeInTheDocument();

    fireEvent.click(within(inspector).getByRole('button', { name: 'Previous post' }));
    expect(within(inspector).getByRole('heading', { name: 'Everyday Creator Routine in Hyderabad' })).toBeInTheDocument();

    fireEvent.click(within(inspector).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Everyday Creator Routine in Hyderabad' })).not.toBeInTheDocument();
  });

  it('disables activity filters with approval-gated notice when YouTube is selected', async () => {
    getUgcStatus.mockResolvedValue(statusResponse);
    listUgcContentStudio.mockResolvedValue(makeStudioResponse());

    renderStudio('/ugc/admin/content?platform=youtube&view=calendar');
    await screen.findByRole('heading', { name: /Content studio/i });

    const kpiRegion = screen.getByRole('region', { name: 'Content summary' });
    expect(within(kpiRegion).queryByText('Restricted')).not.toBeInTheDocument();
    expect(within(kpiRegion).queryByText('Classified content')).not.toBeInTheDocument();

    const activityRegion = screen.getByRole('region', { name: 'Recent content activity' });
    expect(within(activityRegion).getByText(/Activity breakdowns are not available for YouTube/i)).toBeInTheDocument();
    expect(within(activityRegion).getByRole('button', { name: /New publications/i })).toBeDisabled();
  });
});
