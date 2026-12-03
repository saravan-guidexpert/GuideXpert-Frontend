import { Navigate, useLocation } from 'react-router-dom';

export default function UgcLegacyRedirect() {
  const location = useLocation();
  const suffix = location.pathname.replace(/^\/ugc-admin/, '') || '/';
  const next = suffix === '/manage' ? '/ugc/admin/creators' : `/ugc/admin${suffix === '/' ? '' : suffix}`;
  return <Navigate to={`${next}${location.search || ''}`} replace />;
}
