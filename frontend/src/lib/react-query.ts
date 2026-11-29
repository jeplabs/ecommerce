import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api/api-error';

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 409, 410, 422]);

const isTestEnv = import.meta.env.MODE === 'test';

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
    if (isTestEnv) return false;
    if (error instanceof ApiError && NON_RETRYABLE_STATUSES.has(error.status)) {
        return false;
    }
    return failureCount < 1;
}

export function createAppQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 5 * 60 * 1000,
                gcTime: 10 * 60 * 1000,
                refetchOnWindowFocus: false,
                structuralSharing: false,
                retry: shouldRetryQuery,
            },
            mutations: {
                retry: false,
            },
        },
    });
}

export const queryClient = createAppQueryClient();

/**
 * Limpia la caché global de TanStack Query (usado en cierre de sesión y entre tests unitarios).
 */
export function resetQueryClientCache(): void {
    queryClient.clear();
}
