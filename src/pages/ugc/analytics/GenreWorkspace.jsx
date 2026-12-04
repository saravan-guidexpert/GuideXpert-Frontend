import { useLocation } from 'react-router-dom';
import GenreAnalyticsStudio from './genre/GenreAnalyticsStudio';
import GenreReviewStudio from './genre/GenreReviewStudio';
import './genre/genreStudio.css';
import './genre/reviewWorkspace.css';
import './genre/operationsConsole.css';

export default function GenreWorkspace() {
  const location = useLocation();
  const reviewFocus = /\/genres\/review\/?$/.test(location.pathname);
  return reviewFocus ? <GenreReviewStudio /> : <GenreAnalyticsStudio />;
}
