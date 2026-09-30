import { useQuery, useMutation, UseQueryOptions, UseMutationOptions, QueryKey } from '@tanstack/react-query';

// Type helper for common API response structure
export type ApiResponse<T> = T;

export interface UseApiQueryOptions<TData, TError = Error> extends Omit<UseQueryOptions<TData, TError, TData, QueryKey>, 'queryKey' | 'queryFn'> {
  queryKey: QueryKey;
  queryFn: (context: { signal: AbortSignal }) => Promise<TData>;
  // Optional cache policy overrides
  cachePolicy?: 'static' | 'dynamic' | 'no-cache';
}

/**
 * Centralized API Query Hook
 * Wraps @tanstack/react-query to enforce consistent cache policies, cancellation, and error handling.
 */
export function useApiQuery<TData, TError = Error>({
  queryKey,
  queryFn,
  cachePolicy = 'dynamic',
  ...options
}: UseApiQueryOptions<TData, TError>) {
  // Define sensible cache policies
  const cachePolicies = {
    static: {
      staleTime: 1000 * 60 * 60, // 1 hour
      gcTime: 1000 * 60 * 60 * 24, // 24 hours
    },
    dynamic: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30, // 30 minutes
    },
    'no-cache': {
      staleTime: 0,
      gcTime: 0,
    }
  };

  const appliedPolicy = cachePolicies[cachePolicy];

  return useQuery<TData, TError>({
    queryKey,
    queryFn: async ({ signal }) => {
      // The AbortSignal is passed from React Query to support request cancellation
      return queryFn({ signal });
    },
    staleTime: appliedPolicy.staleTime,
    gcTime: appliedPolicy.gcTime,
    // Retry only once for appropriate transient errors by default
    retry: options.retry ?? 1,
    // Do not refetch on window focus by default in hospital setting unless requested
    refetchOnWindowFocus: options.refetchOnWindowFocus ?? false,
    ...options,
  });
}
