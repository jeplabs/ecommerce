import { type ReactNode } from 'react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { queryClient as defaultQueryClient } from '@/lib/react-query';
import { ConfigProvider } from '@/app/providers/ConfigProvider';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { CartProvider } from '@/app/providers/CartProvider';
import { ToastContainer } from '@/components/ui/Toast/Toast';
import { useToastStore } from '@/stores/toast-store';

type AppProvidersProps = {
    children: ReactNode;
    queryClient?: QueryClient;
};

function GlobalToasts() {
    const toasts = useToastStore((state) => state.toasts);
    const removeToast = useToastStore((state) => state.removeToast);
    return <ToastContainer toasts={toasts} removeToast={removeToast} />;
}

/**
 * Providers globales de la app (árbol en App.tsx).
 * Checkout y Profile se montan a nivel de página.
 * Toasts y drawer del carrito viven en Zustand; Favoritos, Categorías y Productos en TanStack Query.
 */
export function AppProviders({ children, queryClient = defaultQueryClient }: AppProvidersProps) {
    return (
        <QueryClientProvider client={queryClient}>
            <ConfigProvider>
                <AuthProvider>
                    <CartProvider>
                        {children}
                        <GlobalToasts />
                    </CartProvider>
                </AuthProvider>
            </ConfigProvider>
        </QueryClientProvider>
    );
}
