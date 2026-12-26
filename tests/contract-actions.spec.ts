import { expect, test } from '@playwright/test';
import type { TradeContractDetail } from '@/api/trade/trade-api';
import { contractActions } from '@/features/trade/_shared/contract-actions';

const draft: TradeContractDetail = {
  srvcCtrtCd: 'contract-1',
  tkcgEmpNo: 'officer-1',
  ctrtSttsCd: 'PREPR',
};

test('read-only access overrides actions returned by the server', () => {
  const detail = { ...draft, availableActions: ['UPDATE_DRAFT'] };
  expect(contractActions(detail, 'officer-1', 'sale', false).size).toBe(0);
});

test('an empty server action list prevents the officer fallback', () => {
  const detail = { ...draft, availableActions: [] };
  expect(contractActions(detail, 'officer-1', 'sale', true).size).toBe(0);
});

test('explicit server actions replace the actions inferred from draft status', () => {
  const detail = { ...draft, availableActions: ['DECIDE'] };
  expect(contractActions(detail, 'officer-1', 'sale', true)).toEqual(new Set(['DECIDE']));
});

test('without server actions only the assigned officer can edit a draft outside approval', () => {
  const pending = { ...draft, atrzSttsCd: 'INPROGRESS' };
  expect(contractActions(draft, 'officer-1', 'sale', true).has('UPDATE_DRAFT')).toBe(true);
  expect(contractActions(draft, 'officer-2', 'sale', true).has('UPDATE_DRAFT')).toBe(false);
  expect(contractActions(pending, 'officer-1', 'sale', true)).toEqual(new Set(['CHANGE_OFFICER']));
});
