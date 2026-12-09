// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import GenreDiscovery from './GenreDiscovery';
import GenreFilterToolbar from './GenreFilterToolbar';
import { EMPTY_FILTERS, normalizeFilters } from './constants';

const count = (value) => ({ value, availability: 'present' });
const video = (id, extra = {}) => ({
  contentId: id,
  platform: 'youtube',
  format: 'video',
  permalink: { value: `https://www.youtube.com/watch?v=${id}`, availability: 'present' },
  youtube: {
    title: `Title ${id}`, category: 'Education', tags: ['exam'], topics: ['Knowledge'], thumbnail: null,
    handle: 'manu.crea8', likes: count(5), comments: count(2), views: count(90), creatorId: 'c1', creatorName: 'Manu', ...extra,
  },
});
const reel = { id: 'ig1', label: 'Instagram reel', platform: 'instagram', format: 'reel', primaryGenre: 'travel' };
const show = (props) => render(<MemoryRouter><GenreDiscovery taxonomy={[{ id: 'travel', name: 'Travel' }]} {...props} /></MemoryRouter>);
const card = (title) => within(screen.getByRole('article', { name: title }));

afterEach(cleanup);

describe('YouTube creator discovery', () => {
  it('shows the official category without AI fields', () => {
    show({ content: [], youtubeContent: [video('abcdefghijk')] });
    const view = card('Title abcdefghijk');
    expect(view.getByText('Official category')).toBeTruthy();
    expect(view.getByText('Education')).toBeTruthy();
    expect(view.getByText('Genre source')).toBeTruthy();
    expect(view.getByText(/@manu\.crea8/)).toBeTruthy();
    expect(view.getByText('Tags and Topics')).toBeTruthy();
    expect(view.getByText('Watch video')).toBeTruthy();
    expect(view.getByText('Copy link')).toBeTruthy();
    expect(view.queryByText('Classification evidence')).toBeNull();
    expect(view.queryByText('Subgenre')).toBeNull();
    expect(view.queryByText('Classified')).toBeNull();
  });

  it('handles missing category, tags and topics', () => {
    show({ content: [], youtubeContent: [video('abcdefghijk', { category: null, tags: [], topics: [] })] });
    const view = card('Title abcdefghijk');
    expect(view.getByText('Category unavailable')).toBeTruthy();
    expect(view.queryByText(/Tags|Topics/)).toBeNull();
  });

  it('keeps the Instagram card in mixed results and drops fit text for YouTube only', () => {
    show({
      content: [reel],
      youtubeContent: [video('lmnopqrstuv')],
      discovery: { success: true, data: { influencers: [
        { accountId: 'y', creatorId: 'c1', displayName: 'Manu', platform: 'youtube', matchedPosts: 1, matchedContent: [video('abcdefghijk')] },
        { accountId: 'i', creatorId: 'c2', displayName: 'Asha', platform: 'instagram', fit: 'match', strong: true, matchedContent: [] },
      ] } },
    });
    expect(card('Instagram reel').getByText('Classification evidence')).toBeTruthy();
    expect(card('Instagram reel').queryByText('Genre source')).toBeNull();
    expect(screen.getByRole('article', { name: 'Title abcdefghijk' })).toBeTruthy();
    expect(screen.getByRole('article', { name: 'Title lmnopqrstuv' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Manu' }).textContent).not.toMatch(/fit/);
    expect(screen.getByRole('region', { name: 'Asha' }).textContent).toMatch(/strong fit yes/);
  });
});

describe('platform-aware genre filter', () => {
  const toolbar = (filters, onApply = () => {}) => render(
    <GenreFilterToolbar
      filters={{ ...EMPTY_FILTERS, ...filters }}
      creators={[]}
      taxonomy={[{ id: 'travel', name: 'Travel' }]}
      youtubeCategories={['Education']}
      onApply={onApply}
      onReset={() => {}}
    />,
  );
  const names = (label) => within(screen.getByLabelText(label)).getAllByRole('option').map((option) => option.textContent);

  it('offers AI genres and, separately, official categories for YouTube', () => {
    toolbar({ platform: 'youtube' });
    expect(screen.getByRole('group', { name: 'AI genres' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'YouTube categories (supplementary)' })).toBeTruthy();
    expect(screen.getByLabelText('Classification status')).toBeTruthy();
  });

  it('keeps the Instagram genre list', () => {
    toolbar({ platform: 'instagram' });
    expect(names('Genre')).toEqual(['All genres', 'Travel']);
    expect(screen.getByLabelText('Classification status')).toBeTruthy();
  });

  it('groups both lists for all platforms and applies a category without a stale genre', () => {
    let applied;
    toolbar({ genre: 'travel', status: 'classified' }, (next) => { applied = next; });
    expect(screen.getByRole('group', { name: 'Instagram genres' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'YouTube categories' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Genre'), { target: { value: 'youtube:Education' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    // Status now applies to YouTube AI classifications too, so it is kept; only the stale genre is cleared.
    expect(applied).toMatchObject({ officialCategory: 'Education', genre: '', status: 'classified' });
  });

  it('drops hidden filters carried in a link', () => {
    expect(normalizeFilters({ ...EMPTY_FILTERS, platform: 'youtube', status: 'failed' }).status).toBe('failed');
    expect(normalizeFilters({ ...EMPTY_FILTERS, platform: 'instagram', officialCategory: 'Education' }).officialCategory).toBe('');
  });
});
