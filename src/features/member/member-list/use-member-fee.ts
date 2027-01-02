import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction } from '@/hooks/use-api-action';
import {
  getMemberFeePayments,
  registerMembershipPayment,
  terminateMembership,
} from '@/api/member/member-fee-api';
import type {
  MemberFeePayment,
  RegisterMembershipPaymentRequest,
} from '@/api/member/member-fee-api';

// Data hooks of the membership fee part of the member detail / edit popups.

const MEMBER_FEE_KEYS = {
  histories: ['member', 'fee', 'history'] as const,
  history: (mbrNo: string | null) => ['member', 'fee', 'history', mbrNo] as const,
};

/** Payments of a member, newest first; skipped while `mbrNo` is null. */
export function useMemberFeePayments(mbrNo: string | null) {
  return useApiQuery<MemberFeePayment[]>(
    MEMBER_FEE_KEYS.history(mbrNo),
    () => getMemberFeePayments(mbrNo as string),
    {
      enabled: !!mbrNo,
    },
  );
}

/** A payment or termination changes the history, the member detail (period, grade) and the list. */
const AFTER_WRITE = [MEMBER_FEE_KEYS.histories, ['memberDetail'], ['members']];

export function useRegisterMembershipPayment() {
  return useApiAction(
    ({ mbrNo, request }: { mbrNo: string; request: RegisterMembershipPaymentRequest }) =>
      registerMembershipPayment(mbrNo, request),
    { invalidate: AFTER_WRITE },
  );
}

export function useTerminateMembership() {
  return useApiAction((mbrNo: string) => terminateMembership(mbrNo), { invalidate: AFTER_WRITE });
}
