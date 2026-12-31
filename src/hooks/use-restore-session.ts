import { useEffect } from 'react';
import { fetchAuthMe, refreshToken } from '@/api/common/auth-api';
import type { MeResponse } from '@/lib/api/types';
import { useAuthStore } from '@/stores/auth-store';
import { useLabelStore } from '@/stores/label-store';
import { useMenuStore } from '@/stores/menu-store';
import { isTokenExpired, jwtToMeResponse } from '@/utils/jwt-utils';
import { getAccessToken } from '@/utils/token-storage';

async function hydrateProfileFromServer(token: string, fallback: MeResponse): Promise<MeResponse> {
  try {
    const res = await fetchAuthMe();
    if (res.success && res.data) {
      const emp = res.data.employee;
      return {
        ...fallback,
        usrId: emp?.empNo || res.data.empNo || fallback.usrId,
        usrNm: emp?.empNm || res.data.empNm || fallback.usrNm,
        email: emp?.empEmlAddr || res.data.empEmlAddr || fallback.email,
        phnNo: emp?.empMoblTelno || res.data.empMoblTelno || fallback.phnNo,
        jbpsNm: emp?.jbpsNm || res.data.jbpsNm || fallback.jbpsNm,
        requirePasswordChange: Boolean(res.data.requirePasswordChange),
        roles: res.data.roles?.length ? res.data.roles : fallback.roles,
      };
    }
  } catch {
    // Keep JWT-derived fallback if /api/auth/me is temporarily unreachable.
  }
  return { ...fallback, usrId: fallback.usrId || jwtToMeResponse(token).usrId };
}

/** Restores the user session on app mount using the stored or refreshed access token. */
export function useRestoreSession() {
  const { setLoading, setAuth, logout } = useAuthStore();

  useEffect(() => {
    async function restoreSession() {
      // Skip session restore on public auth pages
      if (window.location.pathname === '/login' || window.location.pathname === '/find-id') {
        setLoading(false);
        return;
      }

      const token = useAuthStore.getState().accessToken || getAccessToken();
      if (!token) {
        logout();
        setLoading(false);
        return;
      }

      if (!isTokenExpired(token)) {
        const currentUser = useAuthStore.getState().user;
        const me = jwtToMeResponse(token);
        const initial: MeResponse = {
          ...me,
          usrNm: currentUser?.usrNm || me.usrNm,
          email: currentUser?.email || me.email,
          phnNo: currentUser?.phnNo || me.phnNo,
          jbpsNm: currentUser?.jbpsNm,
        };
        setAuth(token, initial);
        setLoading(false);
        void useMenuStore.getState().loadMenuForProject();
        void useLabelStore.getState().loadLabels();
        if (!currentUser?.jbpsNm || currentUser.usrNm === currentUser.usrId) {
          const hydrated = await hydrateProfileFromServer(token, initial);
          setAuth(token, hydrated);
        }
        return;
      }

      // Access token is expired — attempt silent refresh
      setLoading(true);
      try {
        const refreshRes = await refreshToken();
        if (
          refreshRes.success &&
          refreshRes.data?.accessToken &&
          !isTokenExpired(refreshRes.data.accessToken)
        ) {
          const newToken = refreshRes.data.accessToken;
          const fallback = jwtToMeResponse(newToken);
          setAuth(newToken, fallback);
          const hydrated = await hydrateProfileFromServer(newToken, fallback);
          setAuth(newToken, hydrated);
          void useMenuStore.getState().loadMenuForProject();
          void useLabelStore.getState().loadLabels();
        } else {
          logout();
        }
      } catch {
        logout();
      } finally {
        setLoading(false);
      }
    }

    restoreSession();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
