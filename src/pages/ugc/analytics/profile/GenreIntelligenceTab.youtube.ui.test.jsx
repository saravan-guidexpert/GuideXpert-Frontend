import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import GenreIntelligenceTab from './GenreIntelligenceTab';

const youtube = { source: 'youtube', collected: 3, categories: [{ label: 'Education', count: 2 }, { label: 'Category unavailable', count: 1 }] };
const view = (data) => render(<MemoryRouter><GenreIntelligenceTab data={data} creatorId="c1" filters={{}} /></MemoryRouter>);

describe('Genre Intelligence for YouTube', () => {
  it('shows official categories, names the source and links to the filtered library', () => {
    view({ aiScope: false, youtube });
    expect(screen.getByText(/Official YouTube metadata/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Education' }))
      .toHaveAttribute('href', '/ugc/admin/content?platform=youtube&libraryView=table&creator=c1&officialCategory=Education');
    expect(screen.getByRole('link', { name: 'Category unavailable' })).toBeInTheDocument();
    expect(screen.queryByText(/AI genre|Classified posts|approval/i)).not.toBeInTheDocument();
  });

  it('keeps the AI portfolio beside the categories for a mixed creator', () => {
    view({ aiScope: true, youtube, collected: 0, classified: 0, distribution: [], performance: [] });
    expect(screen.getByText('YouTube Categories')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Instagram Genres' })).toBeInTheDocument();
  });

  it('shows approved AI genres and subgenres separately, with shares only when supplied', () => {
    const ai = { classified: 2, distribution: [{ genre: 'education_learning', name: 'Education & Learning', count: 2 }],
      subgenres: [{ genre: 'education_learning', genreName: 'Education & Learning', subgenre: 'Algebra', count: 1 }] };
    view({ aiScope: false, youtube: { ...youtube, ai } });
    expect(screen.getByText('YouTube Categories')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'YouTube AI genres' })).toBeInTheDocument();
    expect(screen.getByText('Education & Learning · Algebra')).toBeInTheDocument();
    expect(screen.getByText('1 not classified yet.')).toBeInTheDocument();
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
  });
});
