import { createContext } from 'react';
import type { CartContextValue } from './cart-context';
import type { useCheckoutLogic } from '@/features/checkout/hooks/useCheckoutLogic';

export type CheckoutContextValue = ReturnType<typeof useCheckoutLogic> & {
    cartLoading: boolean;
    couponLoading?: boolean;
    beneficioAplicado?: CartContextValue['beneficioAplicado'];
    descuentoCupon?: number;
    applyCoupon?: CartContextValue['applyCoupon'];
    removeCoupon?: CartContextValue['removeCoupon'];
    isEmpty: boolean;
    showExpiredModal: boolean;
};

export const CheckoutContext = createContext<CheckoutContextValue | null>(null);
