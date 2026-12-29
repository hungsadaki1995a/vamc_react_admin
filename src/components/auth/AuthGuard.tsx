import { type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { buildLoginRedirectUrl } from '@/app/route-constants';
import FullscreenLoading from '@/components/common/loading/FullscreenLoading';
import { useAuthStore } from '@/stores/auth-store';

type AuthGuardProps = {
  children: ReactNode;
};

export default function AuthGuard({ children }: AuthGuardProps) {
  const location = useLocation();
  const isLoading = useAuthStore((s) => s.isLoading);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  // Session restore on reload: the common full-viewport loading, shown at once (nothing else is on screen yet).
  if (isLoading) return <FullscreenLoading delay={0} />;

  if (!isAuthenticated) {
    const redirectTo = buildLoginRedirectUrl(
      `${location.pathname}${location.search}${location.hash}`,
    );
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
}
