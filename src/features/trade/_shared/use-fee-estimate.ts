import { useEffect, useState } from 'react';
import { useApiQuery } from '@/hooks/use-api-query';
import { brokerageFeeEstimate } from '@/api/trade/trade-api';

// Estimated fee of the price typed in Debt Purchase / Sale Brokerage Application (VPA050101P01, VPA050102P01).

/** The value once it has stopped changing for `delay` ms (no request per key typed). */
export function useSettled<T>(value: T, delay = 400): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

/** Estimated fee of a desired purchase / sale price; skipped without a price. */
export const useFeeEstimate = (
  kind: 'purchase' | 'sale',
  price: number | undefined,
  crncCd: string,
) =>
  useApiQuery(
    ['trade', 'form', 'fee', kind, price, crncCd],
    () => brokerageFeeEstimate(kind, price as number, crncCd),
    { enabled: price !== undefined && price > 0, staleTime: 60_000 },
  );
