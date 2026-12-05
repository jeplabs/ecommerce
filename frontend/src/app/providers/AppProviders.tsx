import { useEffect, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/react-query';
import { ConfigProvider } from '@/app/providers/ConfigProvider';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { useAuth } from '@/app/providers/useAuth';
import { CartProvider } from '@/app/providers/CartProvider';
import { ToastContainer } from '@/components/ui/Toast/Toast';
import { useFavoritesStore } from '@/features/favorites/store/favorites-store';
import { useToastStore } from '@/stores/toast-store';

type AppProvidersProps = {
    children: ReactNode;
};

function GlobalToasts() {
    const toasts = useToastStore((state) => state.toasts);
    const removeToast = useToastStore((state) => state.removeToast);
    return <ToastContainer toasts={toasts} removeToast={removeToast} />;
}

function FavoritesAuthSync() {
    const { isAuthenticated, userRol } = useAuth();
    const setAuthenticated = useFavoritesStore((state) => state.setAuthenticated);
    const canUseFavorites = isAuthenticated && userRol === 'ROLE_CUSTOMER';

    useEffect(() => {
        setAuthenticated(canUseFavorites);
    }, [canUseFavorites, setAuthenticated]);

    return null;
}

/**
 * Providers globales de la app (árbol en App.tsx).
 * Checkout y Profile se montan a nivel de página.
 * Toasts, Favoritos, Categorías y Productos viven en Zustand y TanStack Query.
 */
export function AppProviders({ children }: AppProvidersProps) {
    return (
        <QueryClientProvider client={queryClient}>
            <ConfigProvider>
                <AuthProvider>
                    <FavoritesAuthSync />
                    <CartProvider>
                        {children}
                        <GlobalToasts />
                    </CartProvider>
                </AuthProvider>
            </ConfigProvider>
        </QueryClientProvider>
    );
}
