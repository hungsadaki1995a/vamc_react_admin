import { changeAuthPassword } from '@/api/common/auth-api';
import { useApiAction } from '@/hooks/use-api-action';

// Change Password hook (VPA01000001) — PUT /api/auth/password.

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export function useChangePassword() {
  return useApiAction(({ currentPassword, newPassword }: ChangePasswordPayload) =>
    changeAuthPassword(currentPassword, newPassword),
  );
}
