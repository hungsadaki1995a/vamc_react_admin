/** Category > Type of a collateral; one name when both are the same (Bất động sản). */
export function collateralTypeText(category?: string | null, type?: string | null): string {
  return [...new Set([category, type].filter(Boolean))].join(' > ');
}
