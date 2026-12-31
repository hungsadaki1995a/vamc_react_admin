import { QueryClient } from '@tanstack/react-query';

import { ApiError } from './error';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // No caching of API data: every screen or popup that opens calls the API again, and the
      // result is dropped as soon as nothing on screen uses it.
      staleTime: 0,
      gcTime: 0,
      retry: (failureCount, error) => {
        // Do not retry on 401/403/404 — these won't change on retry
        if (error instanceof ApiError) {
          if ([401, 403, 404].includes(error.statusCode)) return false;
        }
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
  },
});
