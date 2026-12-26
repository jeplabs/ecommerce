import { useMemo, type ReactNode } from 'react';
import { useCart } from '@/app/providers/useCart';
import { EnvioOpcionesProvider } from '@/app/providers/EnvioOpcionesProvider';
import { useCheckoutLogic } from '@/features/checkout/hooks/useCheckoutLogic';
import { CheckoutContext } from './checkout-context';

type CheckoutProviderInnerProps = {
    children: ReactNode;
};

function CheckoutProviderInner({ children }: CheckoutProviderInnerProps) {
    const {
        items,
        cartTotal,
        isEmpty,
        loading: cartLoading,
        couponLoading,
        beneficioAplicado,
        descuentoCupon,
        applyCoupon,
        removeCoupon,
        refreshCart,
        showExpiredModal,
    } = useCart();
    const checkout = useCheckoutLogic({
        cartItems: items,
        cartTotal,
        isEmpty,
        refreshCart,
        showExpiredModal,
    });

    const value = useMemo(
        () => ({
            ...checkout,
            cartLoading,
            couponLoading,
            beneficioAplicado,
            descuentoCupon,
            applyCoupon,
            removeCoupon,
            isEmpty,
            showExpiredModal,
        }),
        [
            checkout,
            cartLoading,
            couponLoading,
            beneficioAplicado,
            descuentoCupon,
            applyCoupon,
            removeCoupon,
            isEmpty,
            showExpiredModal,
        ]
    );

    return <CheckoutContext.Provider value={value}>{children}</CheckoutContext.Provider>;
}

type CheckoutProviderProps = {
    children: ReactNode;
};

export function CheckoutProvider({ children }: CheckoutProviderProps) {
    return (
        <EnvioOpcionesProvider>
            <CheckoutProviderInner>{children}</CheckoutProviderInner>
        </EnvioOpcionesProvider>
    );
}
