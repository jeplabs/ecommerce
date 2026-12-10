import type { ReactNode } from 'react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { createAppQueryClient } from '@/lib/react-query';

/**
 * Crea un wrapper con un `QueryClient` aislado para `renderHook` y tests de componentes.
 */
export function createQueryWrapper(queryClient: QueryClient = createAppQueryClient()) {
    return function QueryWrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    };
}
