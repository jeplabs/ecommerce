import { useState, useCallback, useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib';
import { shippingApi } from '../api';
import { partitionShippingServices } from '../lib/shippingMappers';
import type { EnvioOpcionesState, UseEnvioOpcionesResult } from '../types';

const EMPTY_OPCIONES: EnvioOpcionesState = {
    envioGratis: false,
    costoEnvio: null,
    montoMinimoGratis: null,
    servicios: [],
    formaPagoEnvio: 'EN_LINEA',
};

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error desconocido';
}

/**
 * Carga opciones de envío desde el API según el subtotal del carrito y la forma de pago del envío,
 * respaldado por TanStack Query para deduplicación, caché y prevención de race conditions.
 */
export function useEnvioOpciones(
    subtotal: number,
    initialFormaPagoEnvio: 'EN_LINEA' | 'CONTRA_ENTREGA' = 'EN_LINEA'
): UseEnvioOpcionesResult {
    const [formaPagoEnvio, setFormaPagoEnvio] = useState<'EN_LINEA' | 'CONTRA_ENTREGA'>(
        initialFormaPagoEnvio
    );

    const query = useQuery<EnvioOpcionesState>({
        queryKey: queryKeys.shipping.options(subtotal, formaPagoEnvio),
        queryFn: async () => {
            const data = await shippingApi.getOpciones(subtotal, formaPagoEnvio);
            return {
                envioGratis: Boolean(data.envioGratis),
                costoEnvio: data.costoEnvio ?? null,
                montoMinimoGratis: data.montoMinimoGratis ?? null,
                servicios: Array.isArray(data.servicios) ? data.servicios : [],
                formaPagoEnvio,
            };
        },
        placeholderData: keepPreviousData,
    });

    const opciones = useMemo<EnvioOpcionesState>(() => {
        if (query.error || !query.data) {
            return { ...EMPTY_OPCIONES, formaPagoEnvio };
        }
        return query.data;
    }, [query.error, query.data, formaPagoEnvio]);

    const { pickup, delivery } = useMemo(
        () => partitionShippingServices(opciones.servicios),
        [opciones.servicios]
    );

    const { refetch: queryRefetch } = query;
    const refetch = useCallback(async () => {
        await queryRefetch();
    }, [queryRefetch]);

    const error = query.error
        ? toErrorMessage(query.error) || 'No se pudieron cargar los servicios de envío'
        : null;

    return useMemo(
        () => ({
            opciones,
            servicios: opciones.servicios,
            pickupServices: pickup,
            deliveryServices: delivery,
            loading: query.isLoading,
            error,
            refetch,
            formaPagoEnvio,
            setFormaPagoEnvio,
        }),
        [opciones, pickup, delivery, query.isLoading, error, refetch, formaPagoEnvio]
    );
}

export default useEnvioOpciones;
