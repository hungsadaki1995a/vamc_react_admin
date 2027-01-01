export const PUBLIC_ROUTES = {
  LOGIN: '/login',
  FIND_ID: '/find-id',
  FIND_PASSWORD: '/find-password',
} as const;

/**
 * Hardcoded route-to-menu-code mapping.
 * Menu codes not listed here have no mapped route yet and will not navigate the URL.
 */
export const ROUTE_MENU_CODES: Record<string, readonly string[]> = {
  '/home': ['A01000000', 'dashboard', 'Dashboard'],
  '/approval-management': ['A10000000'],
  '/members': ['A03010000', 'A03000000', 'members', 'member.list', 'MemberList'],
  '/npl-info/cic-data': ['A04010000'],
  '/npl-info/management': ['A04020000'],
  '/npl-info/collateral-asset': ['A04030000'],
  '/npl-info/debtor': ['A04040000'],
  '/npl-info/lot-change': ['A04050000'],
  '/npl-info/npl-collateral-mapping': ['A04060000'],
  '/transaction/application': ['A05010000'],
  '/transaction/purchase-brokerage-application': ['A05010100'],
  '/transaction/sale-brokerage-application': ['A05010200'],
  '/transaction/consulting-application': ['A05010300'],
  '/contract/purchase-brokerage-contract': ['A05020100'],
  '/contract/sale-brokerage-contract': ['A05020200'],
  '/contract/consulting-contract': ['A05020300'],
  '/auction/registration': ['A06050100', 'auction-management', 'AuctionManagement'],
  '/auction/bidders': ['A06050200', 'bidder-management', 'BidderManagement'],
  '/auction/live': ['A06050300', 'live-auction-management', 'LiveAuctionManagement'],
  '/content/notice': ['A07010000'],
  '/content/news/list': ['A07020100'],
  '/content/news/media': ['A07020200'],
  '/content/news/resources': ['A07020300'],
  '/content/news/disclosure': ['A07020400'],
  '/content/appraisal-notice': ['A07030100'],
  '/content/sale-brokerage-notice': ['A07030200'],
  '/content/online-auction-notice': ['A06040000'],
  '/content/direct-inquiry': ['A07040000'],
  '/content/faq': ['A07050000'],
  '/content/banner': ['A07060100'],
  '/content/logo': ['A07060200'],
  '/content/slogan': ['A07060300'],
  '/content/legal-documents': ['A07070000'],
  '/content/careers': ['A07080000'],
  '/content/about/organization': ['A07100100'],
  '/content/about/history': ['A07100200'],
  '/content/about/directions': ['A07100300'],
  '/content/about/overview': ['A07100400'],
  '/content/about/leadership': ['A07100500'],
  '/content/about/partners': ['A07100600'],
  '/content/service-guide': ['A07110000'],
  '/statistics/system': ['A08010000', 'system-statistics', 'SystemStatistics'],
  '/statistics/npl-info': ['A08020000', 'npl-info-statistics', 'NplInfoStatistics'],
  '/statistics/collateral': ['A08030000', 'collateral-statistics', 'CollateralStatistics'],
  '/statistics/value': ['A08040000', 'value-statistics', 'ValueStatistics'],
  '/statistics/platform-usage': ['A08050000', 'platform-usage-status', 'PlatformUsageStatus'],
  '/system-operation/npl-platform/menu-settings': ['A09010100'],
  '/system-operation/npl-platform/form': ['A09010200'],
  '/system-operation/npl-platform/fee': ['A09010300'],
  '/system-operation/npl-platform/exchange-rate': ['A09010400'],
  '/system-operation/npl-platform/menu-permission': ['A09010500'],
  '/system-operation/npl-platform/terms': ['A09010700'],
  '/system-operation/admin/menu-settings': ['A09020100'],
  '/system-operation/admin/users': ['A09020200'],
  '/system-operation/admin/user-group': ['A09020300'],
  '/system-operation/admin/menu-permission': ['A09020400'],
  '/system-operation/code/common': ['A09030100'],
  '/system-operation/code/region': ['A09030200'],
  '/system-operation/code/finance': ['A09030300'],
  '/system-operation/system/program': ['A09040100'],
  '/system-operation/system/screen': ['A09040200'],
  '/system-operation/system/label': ['A09040300'],
  '/system-operation/system/batch': ['A09040400'],
  '/system-operation/system/approval-process': ['A09040500'],
  '/system-operation/notification/message': ['A09050100'],
  '/system-operation/notification/history': ['A09050200'],
  '/content-management/inquiry-management': ['inquiry-management', 'InquiryManagement'],
  '/content-management/faq': ['faq-management', 'faq', 'FaqManagement'],
};

// Authenticated shell for menus without a dedicated URL.
export const WORKSPACE_PATH = '/workspace';
export const PRIVATE_ROUTES = [...Object.keys(ROUTE_MENU_CODES), WORKSPACE_PATH];

const MENU_CODE_TO_ROUTE: Record<string, string> = Object.entries(ROUTE_MENU_CODES).reduce(
  (acc, [path, codes]) => {
    for (const code of codes) {
      acc[code] = path;
    }
    return acc;
  },
  {} as Record<string, string>,
);

/** Returns the hardcoded route path for a menu code, or undefined if unmapped. */
export function getRouteByMenuCode(menuCode?: string | null): string | undefined {
  return menuCode ? MENU_CODE_TO_ROUTE[menuCode] : undefined;
}

export const REDIRECT_QUERY_KEY = 'redirect';

/** Validates an internal redirect target against PRIVATE_ROUTES to prevent open redirects. */
export function getSafeRedirectPath(raw: string | null): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return null;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    if (!PRIVATE_ROUTES.includes(url.pathname)) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

/** Builds `/login?redirect=...` for valid private routes, or `/login` otherwise. */
export function buildLoginRedirectUrl(target: string): string {
  const safeTarget = getSafeRedirectPath(target);
  if (!safeTarget) return PUBLIC_ROUTES.LOGIN;
  return `${PUBLIC_ROUTES.LOGIN}?${REDIRECT_QUERY_KEY}=${encodeURIComponent(safeTarget)}`;
}
