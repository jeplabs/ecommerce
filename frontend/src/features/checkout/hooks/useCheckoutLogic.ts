import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { addressApi, type AddressApi } from '@/features/profile';
import { useConfig } from '@/app/providers';
import { branchApi, type BranchApi } from '@/features/branches';
import { cartApi, type CartItemUiView } from '@/features/cart';
import { paymentPromotionsApi } from '@/features/promotions';
import { orderApi } from '../api';
import { FORMA_PAGO_ENVIO } from '../lib';
import type { OrderApi } from '../types';
import { 
    paymentApi, 
    PAYMENT_METHODS, 
    consultarEstadoWebpay, 
    consultarEstadoQPayPro,
    iniciarWebpay, 
    iniciarQPayPro 
} from '../api';
import type { PaymentMethod, PaymentSuccessResult, StripeCardFormValues } from '../types';
import { isBankTransferPaymentMethod } from '../types';
import { markOrderAsBankTransfer } from '../lib/transfer-order-storage';
import {
    guardarOrdenWebpayPendiente,
    limpiarOrdenWebpayPendiente,
    obtenerOrdenWebpayPendiente,
    
} from '../lib/webpay-pending-order';
import {
    guardarOrdenQPayProPendiente,
    limpiarOrdenQPayProPendiente, 
    obtenerOrdenQPayProPendiente,

} from '../lib/qpaypro-pending-order';
import { redirectUnauthorized } from '@/lib/http-session';
import { ApiError, queryKeys } from '@/lib';
import {
    isPickupService,
    isExpressService,
    resolveShippingCost,
    resolveShippingCostInTotal,
    getServicioCostos,
} from '../lib';
import { useEnvioOpcionesContext } from '@/app/providers/useEnvioOpcionesContext';
import {
    CHECKOUT_STEPS,
    CHECKOUT_FLOW_LAST_INDEX,
} from '../lib/checkoutSteps';

function mapPaymentMethodToCode(paymentMethod: PaymentMethod):
    | 'TRANSFERENCIA'
    | 'CONTRA_ENTREGA'
    | 'WEBPAY'
    | 'QPAYPRO'
    | 'MERCADO_PAGO'
    | 'STRIPE' {
    switch (paymentMethod) {
        case PAYMENT_METHODS.BANK_TRANSFER:
            return 'TRANSFERENCIA';
        case PAYMENT_METHODS.CONTRA_ENTREGA:
            return 'CONTRA_ENTREGA';
        case PAYMENT_METHODS.WEBPAY:
            return 'WEBPAY';
        case PAYMENT_METHODS.QPAYPRO:
            return 'QPAYPRO';
        case PAYMENT_METHODS.MERCADOPAGO:
            return 'MERCADO_PAGO';
        default:
            return 'STRIPE';
    }
}

export const WEBPAY_POLL_BACKOFF_MS = [2000, 5000, 15000, 30000];
export const WEBPAY_POLL_TIMEOUT_MS = 5 * 60 * 1000;

export type { CheckoutStep } from '../types/checkout';

export type CheckoutLogicParams = {
    cartItems: CartItemUiView[];
    cartTotal: number;
    isEmpty: boolean;
    refreshCart: () => Promise<void>;
    showExpiredModal?: boolean;
};

export type CheckoutCompleteResult =
     | {
          success: true;
          needsRedirect: true;
          urlRedireccion: string;
          token: string;
          orden: OrderApi;
      }
    | {
          success: true;
          needsRedirect: false;
          orden: OrderApi;
          payment: PaymentSuccessResult | null;
          isBankTransfer: boolean;
      }
    | { success: false; error?: string };

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error desconocido';
}

function toErrorStatus(error: unknown): number | undefined {
    return error instanceof ApiError ? error.status : undefined;
}

export function useCheckoutLogic({
    cartItems,
    cartTotal,
    isEmpty,
    refreshCart,
    showExpiredModal = false,
}: CheckoutLogicParams) {
    const navigate = useNavigate();
    const checkoutCompletedRef = useRef(false);
    const {
        opciones: envioOpciones,
        servicios,
        loading: loadingEnvioOpciones,
        error: envioOpcionesError,
        refetch: refetchEnvioOpciones,
        pickupServices,
        deliveryServices,
        setFormaPagoEnvio: setContextFormaPagoEnvio,
    } = useEnvioOpcionesContext();

    const { isChile } = useConfig();
    const [step, setStep] = useState(0);
    const [direcciones, setDirecciones] = useState<AddressApi[]>([]);
    const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
    const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
    const [sucursales, setSucursales] = useState<BranchApi[]>([]);
    const [selectedServicioEnvioId, setSelectedServicioEnvioId] = useState<number | null>(null);
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
        isChile ? PAYMENT_METHODS.WEBPAY : PAYMENT_METHODS.QPAYPRO
    );
    const [pendingOrder, setPendingOrder] = useState<OrderApi | null>(null);
//     const [loadingPendingOrder, setLoadingPendingOrder] = useState(() => {
//     return Boolean(obtenerOrdenWebpayPendiente() ?? obtenerOrdenQPayProPendiente());
// });
    const currentStep = CHECKOUT_STEPS[step];
    const isPaymentStep = currentStep === 'pago';
    const formaPagoEnvio = useMemo(
        () =>
            isPaymentStep && paymentMethod === PAYMENT_METHODS.CONTRA_ENTREGA
                ? FORMA_PAGO_ENVIO.CONTRA_ENTREGA
                : FORMA_PAGO_ENVIO.EN_LINEA,
        [isPaymentStep, paymentMethod]
    );

    // Recuperar orden pendiente si el usuario viene de vuelta de QPayPro o Webpay
    // useEffect(() => {
    //     const pendingId = obtenerOrdenWebpayPendiente() ?? obtenerOrdenQPayProPendiente();
    //     if (!pendingId) return;
    //     let mounted = true;
    //     orderApi.obtenerOrden(pendingId)
    //         .then((orden) => {
    //             if (mounted && orden.estado === 'PENDIENTE') {
    //                 setPendingOrder(orden);
    //                 setStep(CHECKOUT_STEPS.indexOf('pago')); // Lo posiciona directo en el paso de pago
    //             }
    //         })
    //         .catch(() => {
    //             // Si la orden ya no existe, no hacemos nada
    //         })
    //         .finally(() => {
    //             if (mounted) setLoadingPendingOrder(false);
    //         });
    //     return () => {
    //         mounted = false;
    //     };
    // }, []);

    useEffect(() => {
        setContextFormaPagoEnvio(formaPagoEnvio);
    }, [formaPagoEnvio, setContextFormaPagoEnvio]);
    const [cardData, setCardData] = useState<StripeCardFormValues>({
        cardholder: '',
        cardNumber: '',
        expiry: '',
        cvc: '',
    });
    const [notas, setNotas] = useState('');

    const [loadingAddresses, setLoadingAddresses] = useState(true);
    const [loadingBranches, setLoadingBranches] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [checkoutCompleted, setCheckoutCompleted] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [paymentResult, setPaymentResult] = useState<PaymentSuccessResult | null>(null);
    const [redirectInfo, setRedirectInfo] = useState<{ urlRedireccion: string; token: string } | null>(null);
    const webpayOrdenIdRef = useRef<number | null>(null);
    const webpayPollEpochRef = useRef(0);
    const refreshCartRef = useRef(refreshCart);
    useEffect(() => {
        refreshCartRef.current = refreshCart;
    });
    const navigateRef = useRef(navigate);
    useEffect(() => {
        navigateRef.current = navigate;
    });

    const handleAuthError = useCallback(
        (status: number | undefined) =>
            redirectUnauthorized(status, navigate, {
                state: { from: '/checkout' },
            }),
        [navigate]
    );

    const fetchDirecciones = useCallback(async () => {
        setLoadingAddresses(true);
        setError(null);
        try {
            const data = await addressApi.listar();
            const activas = (Array.isArray(data) ? data : []).filter(
                (d) => d.activo !== false
            );
            setDirecciones(activas);
        } catch (err) {
            if (handleAuthError(toErrorStatus(err))) return;
            setError(toErrorMessage(err));
        } finally {
            setLoadingAddresses(false);
        }
    }, [handleAuthError]);

    useEffect(() => {
        if (!isEmpty) {
            void fetchDirecciones();
        }
    }, [isEmpty, fetchDirecciones]);

    const fetchSucursales = useCallback(async () => {
        setLoadingBranches(true);
        try {
            const data = await branchApi.listar();
            const activas = (Array.isArray(data) ? data : []).filter(
                (b) => b.activo !== false
            );
            setSucursales(activas);
        } catch (err) {
            console.error('Error al cargar sucursales:', err);
        } finally {
            setLoadingBranches(false);
        }
    }, []);

    useEffect(() => {
        if (!isEmpty) {
            void fetchSucursales();
        }
    }, [isEmpty, fetchSucursales]);

    useEffect(() => {
        if (processing || checkoutCompletedRef.current || showExpiredModal) return;
        if (isEmpty) {
            navigate('/cart', { replace: true });
        }
    }, [isEmpty, navigate, processing, showExpiredModal]);

    // useEffect(() => {
    //     if (loadingEnvioOpciones || servicios.length === 0) return;

    //     const stillValid = servicios.some((s) => s.id === selectedServicioEnvioId);
    //     if (stillValid) return;

    //     const checkoutOptions = getCheckoutShippingOptions(servicios);
    //     const preferNormal = checkoutOptions.find(
    //         (s) => !isPickupService(s) && !isExpressService(s)
    //     );
    //     const defaultId =
    //         preferNormal?.id ??
    //         checkoutOptions[0]?.id ??
    //         servicios[0]?.id ??
    //         null;
    //     setSelectedServicioEnvioId(defaultId);
    // }, [
    //     loadingEnvioOpciones,
    //     servicios,
    //     pickupServices,
    //     deliveryServices,
    //     selectedServicioEnvioId,
    // ]);

    const selectedAddress =
        direcciones.find((d) => d.id === selectedAddressId) ?? null;

    const selectedBranch = useMemo(
        () => sucursales.find((b) => b.id === selectedBranchId) ?? null,
        [sucursales, selectedBranchId]
    );

    const selectedServicio = useMemo(
        () => servicios.find((s) => s.id === selectedServicioEnvioId) ?? null,
        [servicios, selectedServicioEnvioId]
    );

    useEffect(() => {
        if (
            selectedServicio &&
            (isExpressService(selectedServicio) || isPickupService(selectedServicio))
        ) {
            setPaymentMethod((prev) => {
                if (prev === PAYMENT_METHODS.CONTRA_ENTREGA) {
                    return isChile ? PAYMENT_METHODS.WEBPAY : PAYMENT_METHODS.QPAYPRO;
                }
                return prev;
            });
        }
    }, [selectedServicio, isChile]);

    const isPickupSelected = useMemo(
        () => isPickupService(selectedServicio),
        [selectedServicio]
    );

    const selectedServicioCostos = useMemo(
        () => getServicioCostos(selectedServicio),
        [selectedServicio]
    );

    const shippingCostDisplay = useMemo(
        () =>
            resolveShippingCost(
                envioOpciones ?? { envioGratis: false },
                selectedServicio,
                formaPagoEnvio
            ),
        [envioOpciones, selectedServicio, formaPagoEnvio]
    );

    const activeMetodoPagoCodigo = isPaymentStep
        ? mapPaymentMethodToCode(paymentMethod)
        : undefined;

    const previewParams = useMemo(
        () => ({
            metodoPagoCodigo: activeMetodoPagoCodigo,
            servicioEnvioId: selectedServicioEnvioId,
            formaPagoEnvio,
        }),
        [activeMetodoPagoCodigo, selectedServicioEnvioId, formaPagoEnvio]
    );

    const checkoutPreviewQuery = useQuery({
        queryKey: queryKeys.cart.checkoutPreview(previewParams),
        queryFn: () => cartApi.previewCheckout(previewParams),
        enabled: !isEmpty && !pendingOrder && !checkoutCompleted && !showExpiredModal,
        placeholderData: keepPreviousData,
    });

    const paymentPromotionsQuery = useQuery({
        queryKey: queryKeys.paymentPromotions.public(),
        queryFn: () => paymentPromotionsApi.listarVigentes(),
        staleTime: 5 * 60_000,
    });

    const checkoutPreview = checkoutPreviewQuery.data ?? null;
    const checkoutPreviewLoading = checkoutPreviewQuery.isFetching;
    const paymentPromotions = paymentPromotionsQuery.data ?? [];

    const shippingCostInTotal = useMemo(() => {
        if (formaPagoEnvio === FORMA_PAGO_ENVIO.CONTRA_ENTREGA) {
            return 0;
        }
        if (checkoutPreview?.envioGratisPromocional || checkoutPreview?.envioGratisAplicado) {
            return 0;
        }
        if (checkoutPreview && selectedServicioEnvioId != null) {
            return checkoutPreview.costoEnvio;
        }
        return resolveShippingCostInTotal(
            envioOpciones ?? { envioGratis: false },
            selectedServicio,
            formaPagoEnvio
        );
    }, [checkoutPreview, selectedServicioEnvioId, envioOpciones, selectedServicio, formaPagoEnvio]);

    const orderTotal = useMemo(() => {
        if (pendingOrder) {
            return pendingOrder.total;
        }
        if (checkoutPreview) {
            return checkoutPreview.totalPagar;
        }
        return cartTotal + shippingCostInTotal;
    }, [pendingOrder, checkoutPreview, cartTotal, shippingCostInTotal]);

    const canContinueShipping =
        !isEmpty &&
        !showExpiredModal &&
        Boolean(selectedServicioEnvioId) &&
        (isPickupSelected
            ? !loadingBranches && Boolean(selectedBranchId)
            : !loadingAddresses && Boolean(selectedAddressId)) &&
        !loadingEnvioOpciones &&
        !envioOpcionesError &&
        servicios.length > 0;

    const canContinuePayment =
        !isEmpty &&
        !showExpiredModal &&
        (isBankTransferPaymentMethod(paymentMethod) ||
            paymentMethod === PAYMENT_METHODS.CONTRA_ENTREGA ||
            paymentMethod === PAYMENT_METHODS.WEBPAY ||
            paymentMethod === PAYMENT_METHODS.QPAYPRO ||
            paymentMethod === PAYMENT_METHODS.MERCADOPAGO ||
            (paymentMethod === PAYMENT_METHODS.STRIPE &&
                Boolean(cardData.cardholder) &&
                Boolean(cardData.cardNumber) &&
                Boolean(cardData.expiry) &&
                Boolean(cardData.cvc)));

    const goNext = useCallback(() => {
        setError(null);
        if (step < CHECKOUT_FLOW_LAST_INDEX) {
            setStep((s) => s + 1);
        }
    }, [step]);

    const goBack = useCallback(() => {
        setError(null);
        if (step > 0) {
            setRedirectInfo(null);
            setStep((s) => s - 1);
        }
    }, [step]);

    const updateCardField = useCallback(
        (name: keyof StripeCardFormValues, value: string) => {
            setCardData((prev) => ({ ...prev, [name]: value }));
        },
        []
    );

    const changePaymentMethod = useCallback((method: PaymentMethod) => {
        setRedirectInfo(null);
        setPaymentMethod(method);
    }, []);

    const completeCheckout = useCallback(async (): Promise<CheckoutCompleteResult> => {
        const hasValidLocation = isPickupSelected
            ? Boolean(selectedBranchId)
            : Boolean(selectedAddressId);

        if (!hasValidLocation || !selectedServicioEnvioId || isEmpty) {
            setError(isPickupSelected ? 'Selecciona la sucursal de retiro' : 'Completa la dirección de entrega');
            return { success: false };
        }

        setProcessing(true);
        setError(null);

        const orderReference = `CHK-${Date.now()}`;
        const isBankTransfer = isBankTransferPaymentMethod(paymentMethod);
        const isContraEntrega = paymentMethod === PAYMENT_METHODS.CONTRA_ENTREGA;
        const isWebpay = paymentMethod === PAYMENT_METHODS.WEBPAY;
        const isQPayPro = paymentMethod === PAYMENT_METHODS.QPAYPRO;
        const needsGatewaySimulation =
            !isBankTransfer && !isContraEntrega && !isWebpay && !isQPayPro;

        try {
            let payment: PaymentSuccessResult | null = null;

            if (needsGatewaySimulation) {
                const paymentResult = await paymentApi.processPayment({
                    method: paymentMethod,
                    amount: orderTotal,
                    orderReference,
                    cardData:
                        paymentMethod === PAYMENT_METHODS.STRIPE ? cardData : undefined,
                });

                if (!paymentResult.success) {
                    setError(paymentResult.error);
                    return { success: false, error: paymentResult.error };
                }

                payment = paymentResult;
                setPaymentResult(paymentResult);
            } else {
                setPaymentResult(null);
            }

            const metodoPagoCodigo = mapPaymentMethodToCode(paymentMethod);

            let orden: OrderApi;

            if (pendingOrder) {
                // Reintento: si cambió el método de pago, actualizamos en el backend
                if (pendingOrder.metodoPago !== metodoPagoCodigo) {
                    orden = await orderApi.actualizarMetodoPago(pendingOrder.id, {
                        metodoPagoCodigo,
                        formaPagoEnvio,
                    });
                    setPendingOrder(orden);
                } else {
                    orden = pendingOrder;
                }
            } else {
                orden = await orderApi.crearOrden({
                    direccionId: isPickupSelected ? null : selectedAddressId,
                    sucursalId: isPickupSelected ? selectedBranchId : null,
                    servicioEnvioId: selectedServicioEnvioId,
                    formaPagoEnvio: formaPagoEnvio,
                    metodoPagoCodigo,
                    notas: notas.trim() || null,
                });
                setPendingOrder(orden);
            }
            // const orden = await orderApi.crearOrden({
            //     direccionId: isPickupSelected ? null : selectedAddressId,
            //     sucursalId: isPickupSelected ? selectedBranchId : null,
            //     servicioEnvioId: selectedServicioEnvioId,
            //     formaPagoEnvio: formaPagoEnvio,
            //     metodoPagoCodigo,
            //     notas: notas.trim() || null,
            // });

            // Invalida cualquier polling reanudado de una orden previa
            // (p.ej. la recuperación del Caso 5 al volver a /checkout).
            webpayPollEpochRef.current += 1;

            if (isWebpay) {
                const init = await iniciarWebpay({ ordenId: orden.id });
                guardarOrdenWebpayPendiente(orden.id);
                webpayOrdenIdRef.current = orden.id;

                checkoutCompletedRef.current = true;
                setCheckoutCompleted(true);
                await refreshCart();

                const redirect = { urlRedireccion: init.url, token: init.token };
                setRedirectInfo(redirect);

                return { success: true, needsRedirect: true, ...redirect, orden };
            }

            if (isQPayPro) {
                const init = await iniciarQPayPro({ ordenId: orden.id });
                guardarOrdenQPayProPendiente(orden.id);

                checkoutCompletedRef.current = true;
                setCheckoutCompleted(true);
                await refreshCart();

                const redirect = { urlRedireccion: init.redirectUrl, token: '' };
                setRedirectInfo(redirect);

                return { success: true, needsRedirect: true, ...redirect, orden };
            }

            if (isBankTransfer) {
                markOrderAsBankTransfer(orden.id);
            }

            checkoutCompletedRef.current = true;
            setCheckoutCompleted(true);
            await refreshCart();

            return {
                success: true,
                needsRedirect: false,
                orden,
                payment,
                isBankTransfer,
            };
        } catch (err) {
            if (handleAuthError(toErrorStatus(err))) {
                return { success: false, error: 'Sesión expirada' };
            }
            if (toErrorStatus(err) === 410) {
                await refreshCart();
                const expiredMessage = 'Tu reserva ha expirado. Puedes restaurar tus productos para continuar.';
                setError(expiredMessage);
                return { success: false, error: expiredMessage };
            }
            const message = toErrorMessage(err) || 'Error al procesar el pedido';
            setError(message);
            return { success: false, error: message };
        } finally {
            setProcessing(false);
        }
    }, [
        selectedAddressId,
        selectedBranchId,
        isPickupSelected,
        selectedServicioEnvioId,
        isEmpty,
        paymentMethod,
        orderTotal,
        cardData,
        formaPagoEnvio,
        notas,
        handleAuthError,
        refreshCart,
    ]);

    useEffect(() => {
        const webpayId = webpayOrdenIdRef.current ?? obtenerOrdenWebpayPendiente();
        const qpayproId = obtenerOrdenQPayProPendiente();
        const ordenId = webpayId ?? qpayproId;
        // const ordenId = webpayOrdenIdRef.current ?? obtenerOrdenWebpayPendiente();
        if (!ordenId) return;

        const isQPayProPoll = !webpayId && !!qpayproId;
        let activo = true;
        let detenido = false;
        let paso = 0;
        let timerBackoff: ReturnType<typeof setTimeout> | undefined;
        const epoch = webpayPollEpochRef.current;

        const detener = () => {
            detenido = true;
        };

        const esVigente = () =>
            activo && !detenido && webpayPollEpochRef.current === epoch;

        const tick = async () => {
            if (!esVigente() || document.hidden) return;

            try {
                if (isQPayProPoll) {
                    const estado = await consultarEstadoQPayPro(ordenId);
                    if (!esVigente() || document.hidden) return;
                    if (estado.estado === 'APROBADA') {
                        detener();
                        limpiarOrdenQPayProPendiente();
                        setRedirectInfo(null);
                        const orden = await orderApi.obtenerOrden(ordenId);
                        await refreshCartRef.current();
                        navigateRef.current('/checkout/success', {
                            replace: true,
                            state: { orden, payment: null, isBankTransfer: false },
                        });
                        return;
                    }
                    if (estado.estado === 'DENEGADA' || estado.estado === 'ANULADA') {
                        detener();
                        limpiarOrdenQPayProPendiente();
                    }
                } else {
                    const estado = await consultarEstadoWebpay(ordenId);
                    if (!esVigente() || document.hidden) return;

                    if (estado.estado === 'APROBADA') {
                        detener();
                        webpayOrdenIdRef.current = null;
                        limpiarOrdenWebpayPendiente();
                        setRedirectInfo(null);

                        const orden = await orderApi.obtenerOrden(ordenId);
                        await refreshCartRef.current();
                        navigateRef.current('/checkout/success', {
                            replace: true,
                            state: { orden, payment: null, isBankTransfer: false },
                        });
                        return;
                    }

                    if (
                        estado.estado === 'RECHAZADA' ||
                        estado.estado === 'ABORTADA' ||
                        estado.estado === 'TIMEOUT'
                    ) {
                        detener();
                        webpayOrdenIdRef.current = null;
                    }
                }
            } catch {
                // Error de red: el polling continúa (best-effort) hasta el deadline.
            }
        };

        const programar = () => {
            if (!esVigente() || document.hidden) return;
            timerBackoff = setTimeout(async () => {
                paso = Math.min(paso + 1, WEBPAY_POLL_BACKOFF_MS.length - 1);
                await tick();
                if (esVigente()) programar();
            }, WEBPAY_POLL_BACKOFF_MS[paso]);
        };

        const alCambiarVisibilidad = () => {
            if (document.hidden) return;
            paso = 0;
            void tick();
            programar();
        };

        document.addEventListener('visibilitychange', alCambiarVisibilidad);
        void tick();
        programar();
        const timerDeadline = setTimeout(detener, WEBPAY_POLL_TIMEOUT_MS);

        return () => {
            activo = false;
            document.removeEventListener('visibilitychange', alCambiarVisibilidad);
            if (timerBackoff) clearTimeout(timerBackoff);
            clearTimeout(timerDeadline);
        };
    }, [redirectInfo]);

    return {
        steps: CHECKOUT_STEPS,
        step,
        currentStep,
        direcciones,
        selectedAddressId,
        setSelectedAddressId,
        selectedAddress,
        sucursales,
        loadingBranches,
        fetchSucursales,
        selectedBranch,
        selectedBranchId,
        setSelectedBranchId,
        selectedServicioEnvioId,
        setSelectedServicioEnvioId,
        selectedServicio,
        selectedServicioCostos,
        isPickupSelected,
        envioOpciones,
        loadingEnvioOpciones,
        envioOpcionesError,
        refetchEnvioOpciones,
        pickupServices,
        deliveryServices,
        shippingCostDisplay,
        shippingCostInTotal,
        orderTotal,
        checkoutPreview,
        checkoutPreviewLoading,
        paymentPromotions,
        formaPagoEnvio,
        FORMA_PAGO_ENVIO,
        paymentMethod,
        setPaymentMethod: changePaymentMethod,
        cardData,
        updateCardField,
        notas,
        setNotas,
        loadingAddresses,
        processing,
        checkoutCompleted,
        error,
        setError,
        paymentResult,
        canContinueShipping,
        canContinuePayment,
        goNext,
        goBack,
        completeCheckout,
        fetchDirecciones,
        cartItems,
        cartTotal,
        PAYMENT_METHODS,
        redirectInfo,
        pendingOrder,
    };
}

export type UseCheckoutLogicResult = ReturnType<typeof useCheckoutLogic>;
export default useCheckoutLogic;
