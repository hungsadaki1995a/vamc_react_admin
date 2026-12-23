import { useApiAction } from '@/hooks/use-api-action';
import { suspendMember, unsuspendMember } from '@/api/member/member-suspension-api';

// Data hooks for member suspension / unsuspension (VPA030100P02 / VPA030100P04).

export interface SuspendMemberVariables {
  mbrNo: string;
  reason: string;
}

export function useSuspendMember() {
  return useApiAction(
    ({ mbrNo, reason }: SuspendMemberVariables) => suspendMember(mbrNo, reason),
    { invalidate: [['members'], ['memberDetail']] },
  );
}

export function useUnsuspendMember() {
  return useApiAction((mbrNo: string) => unsuspendMember(mbrNo), {
    invalidate: [['members'], ['memberDetail']],
  });
}
