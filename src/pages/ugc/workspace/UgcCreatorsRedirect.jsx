import { Navigate, useLocation } from 'react-router-dom';

export default function UgcCreatorsRedirect() {
  const location = useLocation();
  return <Navigate to={`/ugc/admin/influencers${location.search || ''}`} replace />;
}
