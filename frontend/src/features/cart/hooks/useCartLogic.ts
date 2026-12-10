import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cartApi } from '../api';
import { mapCartApiToUiItems } from './mappers';
import { useCartUiStore } from '../store/cart-ui-store';
import type {
    CartActionResult,
    CartExpirationApi,
    ItemNoRestauradoApi,
    RestaurarCartResult,
    CartApi,
} from '../types';
import type { ProductApi } from '@/features/catalog';
import { useAuth } from '@/app/providers';
import { useProducts } from '@/features/catalog';
import { ApiError, queryKeys } from '@/lib';

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error desconocido';
}

function is410GoneError(error: unknown): boolean {
    if (error instanceof ApiError && error.status === 410) {
        return true;
    }
    if (
        error &&
        typeof error === 'object' &&
        'status' in error &&
        (error as { status?: number }).status === 410
    ) {
        return true;
    }
    return false;
}

export function useCartLogic() {
    const queryClient = useQueryClient();
    const { isAuthenticated, userRol } = useAuth();
    const isCustomerSession = isAuthenticated && userRol === 'ROLE_CUSTOMER';
    const { productos } = useProducts({ enabled: isCustomerSession });

    const [mutationError, setMutationError] = useState<string | null>(null);
    const [showExpiredModal, setShowExpiredModal] = useState(false);
    const [itemsNoRestaurados, setItemsNoRestaurados] = useState<ItemNoRestauradoApi[]>([]);

    const catalog = productos as ProductApi[];
    const deadlineMsRef = useRef<number | null>(null);

    const syncExpirationFromCart = useCallback((data: CartApi | null) => {
        const setSegundos = useCartUiStore.getState().setSegundosRestantes;
        if (!data?.expiracion) {
            deadlineMsRef.current = null;
            setSegundos(null);
            return;
        }

        const hasItems = (data.items?.length ?? 0) > 0;
        if (hasItems && data.expiracion.segundosRestantes > 0) {
            deadlineMsRef.current = performance.now() + data.expiracion.segundosRestantes * 1000;
            setSegundos(data.expiracion.segundosRestantes);
        } else {
            deadlineMsRef.current = null;
            setSegundos(0);
        }

        if (data.expiracion.carritoAnteriorExpirado) {
            setShowExpiredModal(true);
        }
    }, []);

    const handleExpirationError = useCallback(
        (err: unknown): boolean => {
            const message = toErrorMessage(err);
            setMutationError(message);
            if (is410GoneError(err)) {
                queryClient.setQueryData<CartApi | null>(queryKeys.cart.all, null);
                deadlineMsRef.current = null;
                useCartUiStore.getState().setSegundosRestantes(0);
                setShowExpiredModal(true);
                return true;
            }
            return false;
        },
        [queryClient]
    );

    const cartQuery = useQuery<CartApi | null>({
        queryKey: queryKeys.cart.all,
        queryFn: async () => {
            try {
                const data = await cartApi.getCart();
                setMutationError(null);
                return data;
            } catch (err) {
                if (handleExpirationError(err)) {
                    return null;
                }
                const message = toErrorMessage(err);
                if (
                    message.toLowerCase().includes('expir') ||
                    message.toLowerCase().includes('no encontrado') ||
                    message.toLowerCase().includes('not found')
                ) {
                    return null;
                }
                throw err;
            }
        },
        enabled: isCustomerSession,
        refetchOnWindowFocus: true,
    });

    const cartData = isCustomerSession ? (cartQuery.data ?? null) : null;

    // Sincronizar deadline/timer en el store aislado cuando llegan datos del carrito
    useEffect(() => {
        if (!isCustomerSession) {
            deadlineMsRef.current = null;
            useCartUiStore.getState().setSegundosRestantes(null);
            setMutationError(null);
            setShowExpiredModal(false);
            setItemsNoRestaurados([]);
            return;
        }
        if (cartData) {
            syncExpirationFromCart(cartData);
        }
    }, [isCustomerSession, cartData, syncExpirationFromCart]);

    const items = useMemo(
        () => (cartData ? mapCartApiToUiItems(cartData, catalog) : []),
        [cartData, catalog]
    );

    const expiracion: CartExpirationApi | null = cartData?.expiracion ?? null;
    const hasActiveCountdown =
        isCustomerSession && items.length > 0 && (expiracion?.segundosRestantes ?? 0) > 0;

    // Reloj monótono de cuenta regresiva: solo actualiza `cart-ui-store`, sin re-renderizar CartProvider
    useEffect(() => {
        if (!hasActiveCountdown || deadlineMsRef.current === null) {
            return;
        }

        const timer = setInterval(() => {
            if (deadlineMsRef.current === null) return;
            const diffSec = Math.max(0, Math.round((deadlineMsRef.current - performance.now()) / 1000));
            useCartUiStore.getState().setSegundosRestantes(diffSec);

            if (diffSec <= 0) {
                clearInterval(timer);
                deadlineMsRef.current = null;
                setShowExpiredModal(true);
            }
        }, 1000);

        return () => clearInterval(timer);
    }, [hasActiveCountdown, expiracion?.segundosRestantes]);

    const applyCartMutationSuccess = useCallback(
        (data: CartApi) => {
            setMutationError(null);
            queryClient.setQueryData<CartApi | null>(queryKeys.cart.all, data);
            syncExpirationFromCart(data);
        },
        [queryClient, syncExpirationFromCart]
    );

    const addMutation = useMutation({
        mutationFn: ({ productId, quantity }: { productId: number; quantity: number }) =>
            cartApi.addToCart(productId, quantity),
        onSuccess: applyCartMutationSuccess,
    });

    const removeMutation = useMutation({
        mutationFn: (itemId: number) => cartApi.removeItem(itemId),
        onMutate: async (itemId: number) => {
            await queryClient.cancelQueries({ queryKey: queryKeys.cart.all });
            const previousCart = queryClient.getQueryData<CartApi | null>(queryKeys.cart.all);
            if (previousCart) {
                const updatedCart: CartApi = {
                    ...previousCart,
                    items: previousCart.items.filter((item) => item.id !== itemId),
                };
                queryClient.setQueryData<CartApi | null>(queryKeys.cart.all, updatedCart);
            }
            return { previousCart };
        },
        onSuccess: applyCartMutationSuccess,
        onError: (_err, _itemId, context) => {
            if (context?.previousCart !== undefined) {
                queryClient.setQueryData(queryKeys.cart.all, context.previousCart);
            }
        },
    });

    const updateQuantityMutation = useMutation({
        mutationFn: ({ itemId, quantity }: { itemId: number; quantity: number }) =>
            cartApi.updateItemQuantity(itemId, quantity),
        onSuccess: applyCartMutationSuccess,
    });

    const clearMutation = useMutation({
        mutationFn: () => cartApi.clearCart(),
        onSuccess: applyCartMutationSuccess,
    });

    const renewMutation = useMutation({
        mutationFn: () => cartApi.renovarCart(),
        onSuccess: applyCartMutationSuccess,
    });

    const restoreMutation = useMutation({
        mutationFn: () => cartApi.restaurarCart(),
        onSuccess: (result) => {
            applyCartMutationSuccess(result.carrito);
            setItemsNoRestaurados(result.itemsNoRestaurados);
            setShowExpiredModal(false);
        },
    });

    const addToCart = useCallback(
        async (productId: number, quantity = 1): Promise<CartActionResult> => {
            if (userRol === 'ROLE_ADMIN') {
                return {
                    success: false,
                    error: 'Las cuentas administrativas no tienen carrito de compras',
                };
            }
            try {
                await addMutation.mutateAsync({ productId, quantity });
                return { success: true };
            } catch (err) {
                const isExpired = handleExpirationError(err);
                return { success: false, error: toErrorMessage(err), isExpired };
            }
        },
        [userRol, addMutation, handleExpirationError]
    );

    const removeFromCart = useCallback(
        async (itemId: number): Promise<CartActionResult> => {
            try {
                await removeMutation.mutateAsync(itemId);
                return { success: true };
            } catch (err) {
                const isExpired = handleExpirationError(err);
                return { success: false, error: toErrorMessage(err), isExpired };
            }
        },
        [removeMutation, handleExpirationError]
    );

    const updateQuantity = useCallback(
        async (itemId: number, quantity: number): Promise<CartActionResult> => {
            if (quantity <= 0) {
                return removeFromCart(itemId);
            }
            try {
                await updateQuantityMutation.mutateAsync({ itemId, quantity });
                return { success: true };
            } catch (err) {
                const isExpired = handleExpirationError(err);
                return { success: false, error: toErrorMessage(err), isExpired };
            }
        },
        [removeFromCart, updateQuantityMutation, handleExpirationError]
    );

    const clearCart = useCallback(async (): Promise<CartActionResult> => {
        try {
            await clearMutation.mutateAsync();
            return { success: true };
        } catch (err) {
            const isExpired = handleExpirationError(err);
            return { success: false, error: toErrorMessage(err), isExpired };
        }
    }, [clearMutation, handleExpirationError]);

    const renovarCart = useCallback(async (): Promise<CartActionResult> => {
        try {
            await renewMutation.mutateAsync();
            return { success: true };
        } catch (err) {
            const isExpired = handleExpirationError(err);
            return { success: false, error: toErrorMessage(err), isExpired };
        }
    }, [renewMutation, handleExpirationError]);

    const restaurarCart = useCallback(async (): Promise<RestaurarCartResult> => {
        try {
            const result = await restoreMutation.mutateAsync();
            return { success: true, itemsNoRestaurados: result.itemsNoRestaurados };
        } catch (err) {
            const message = toErrorMessage(err);
            setMutationError(message);
            return { success: false, error: message };
        }
    }, [restoreMutation]);

    const { refetch } = cartQuery;
    const refreshCart = useCallback(async () => {
        if (!isCustomerSession) return;
        await refetch();
    }, [isCustomerSession, refetch]);

    const closeExpiredModal = useCallback(() => setShowExpiredModal(false), []);

    const isMutating =
        addMutation.isPending ||
        removeMutation.isPending ||
        updateQuantityMutation.isPending ||
        clearMutation.isPending ||
        renewMutation.isPending ||
        restoreMutation.isPending;

    const loading = (isCustomerSession && cartQuery.isLoading) || isMutating;
    const error = mutationError ?? (cartQuery.error ? toErrorMessage(cartQuery.error) : null);

    const cartCount = useMemo(
        () => items.reduce((acc, item) => acc + item.quantity, 0),
        [items]
    );
    const cartTotal = useMemo(
        () => items.reduce((acc, item) => acc + item.price * item.quantity, 0),
        [items]
    );
    const isEmpty = items.length === 0;

    return useMemo(
        () => ({
            items,
            loading,
            error,
            cartCount,
            cartTotal,
            isEmpty,
            expiracion,
            showExpiredModal,
            closeExpiredModal,
            itemsNoRestaurados,
            addToCart,
            updateQuantity,
            removeFromCart,
            clearCart,
            renovarCart,
            restaurarCart,
            refreshCart,
        }),
        [
            items,
            loading,
            error,
            cartCount,
            cartTotal,
            isEmpty,
            expiracion,
            showExpiredModal,
            closeExpiredModal,
            itemsNoRestaurados,
            addToCart,
            updateQuantity,
            removeFromCart,
            clearCart,
            renovarCart,
            restaurarCart,
            refreshCart,
        ]
    );
}
