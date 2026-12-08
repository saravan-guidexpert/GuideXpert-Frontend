// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import GenreDiscovery from './GenreDiscovery';

const count = (value) => ({ value, availability: 'present' });
const video = (id, extra = {}) => ({
  contentId: id,
  platform: 'youtube',
  format: 'video',
  permalink: { value: `https://www.youtube.com/watch?v=${id}`, availability: 'present' },
  youtube: {
    title: `Title ${id}`, category: 'Education', tags: ['exam'], topics: ['Knowledge'], thumbnail: null,
    likes: count(5), comments: count(2), views: count(90), creatorId: 'c1', creatorName: 'Manu', ...extra,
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
