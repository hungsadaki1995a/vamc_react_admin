import { useEffect, useState } from 'react';
import { useApiQuery } from '@/hooks/use-api-query';
import { purchaseFeeEstimate } from '@/api/trade/trade-api';

// Read hooks only Debt Purchase Brokerage Application needs (VPA050101P01); the others are in
// `_shared/use-application-details`.

/** The value once it has stopped changing for `delay` ms (no request per key typed). */
export function useSettled<T>(value: T, delay = 400): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

/** Estimated fee of a desired purchase price; skipped without a price. */
export const usePurchaseFeeEstimate = (price: number | undefined, crncCd: string) =>
  useApiQuery(
    ['trade', 'form', 'purchase-fee', price, crncCd],
    () => purchaseFeeEstimate(price as number, crncCd),
    { enabled: price !== undefined && price > 0, staleTime: 60_000 },
  );
