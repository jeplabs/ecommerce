import { API_URL } from '@/config';
import { ApiError, getErrorMessage, parseApi } from '@/lib';
import { getAccessToken } from '@/lib/auth-token-store';
import { fetchWithAuth, getAuthHeaders, notifyUnauthorizedIfNeeded } from '@/lib/http-session';
import type { PromotionStatus } from '../types';
import {
    paymentPromotionApiSchema,
    paymentPromotionListSchema,
    type CreatePaymentPromotionRequest,
    type PaymentPromotionApi,
    type UpdatePaymentPromotionRequest,
} from '../types/paymentPromotions';

const getToken = () =>
    getAccessToken() ?? (typeof window !== 'undefined' ? localStorage.getItem('token') : null);

async function readJson(response: Response): Promise<unknown> {
    return response.json().catch(() => ({}));
}

function throwApiError(response: Response, raw: unknown, fallback: string): never {
    notifyUnauthorizedIfNeeded(response.status);
    throw new ApiError(getErrorMessage(raw, fallback), response.status, raw);
}

/** {@code GET /api/pagos/promociones} — Público: promociones por medio de pago vigentes. */
export async function listarPromosMedioPagoVigentes(): Promise<PaymentPromotionApi[]> {
    const response = await fetch(`${API_URL}/api/pagos/promociones`);
    const raw = await readJson(response);
    if (!response.ok) {
        throw new ApiError(
            getErrorMessage(raw, 'Error al cargar promociones de medios de pago'),
            response.status,
            raw
        );
    }
    return parseApi(paymentPromotionListSchema, raw);
}

/** {@code GET /api/pagos/promociones/admin} */
export async function listarPromosMedioPagoAdmin(
    estado?: PromotionStatus
): Promise<PaymentPromotionApi[]> {
    const query = estado ? `?estado=${encodeURIComponent(estado)}` : '';
    const response = await fetchWithAuth(`${API_URL}/api/pagos/promociones/admin${query}`, {
        headers: getAuthHeaders(getToken(), false),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'Error al cargar promociones de medios de pago');
    }
    return parseApi(paymentPromotionListSchema, raw);
}

/** {@code GET /api/pagos/promociones/admin/{id}} */
export async function obtenerPromoMedioPagoAdmin(id: number): Promise<PaymentPromotionApi> {
    const response = await fetchWithAuth(`${API_URL}/api/pagos/promociones/admin/${id}`, {
        headers: getAuthHeaders(getToken(), false),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'Promoción de medio de pago no encontrada');
    }
    return parseApi(paymentPromotionApiSchema, raw);
}

/** {@code POST /api/pagos/promociones} */
export async function crearPromoMedioPagoAdmin(
    payload: CreatePaymentPromotionRequest
): Promise<PaymentPromotionApi> {
    const response = await fetchWithAuth(`${API_URL}/api/pagos/promociones`, {
        method: 'POST',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify(payload),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'No se pudo crear la promoción de medio de pago');
    }
    return parseApi(paymentPromotionApiSchema, raw);
}

/** {@code PUT /api/pagos/promociones/{id}} */
export async function actualizarPromoMedioPagoAdmin(
    id: number,
    payload: UpdatePaymentPromotionRequest
): Promise<PaymentPromotionApi> {
    const response = await fetchWithAuth(`${API_URL}/api/pagos/promociones/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify(payload),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'No se pudo actualizar la promoción de medio de pago');
    }
    return parseApi(paymentPromotionApiSchema, raw);
}

/** {@code PATCH /api/pagos/promociones/{id}/estado} */
export async function toggleEstadoPromoMedioPagoAdmin(id: number): Promise<PaymentPromotionApi> {
    const response = await fetchWithAuth(`${API_URL}/api/pagos/promociones/${id}/estado`, {
        method: 'PATCH',
        headers: getAuthHeaders(getToken()),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'No se pudo cambiar el estado de la promoción');
    }
    return parseApi(paymentPromotionApiSchema, raw);
}

/** {@code DELETE /api/pagos/promociones/{id}} */
export async function eliminarPromoMedioPagoAdmin(id: number): Promise<void> {
    const response = await fetchWithAuth(`${API_URL}/api/pagos/promociones/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(getToken(), false),
    });
    if (!response.ok) {
        const raw = await readJson(response);
        throwApiError(response, raw, 'No se pudo eliminar la promoción de medio de pago');
    }
}

export const paymentPromotionsApi = {
    listarVigentes: listarPromosMedioPagoVigentes,
    listarAdmin: listarPromosMedioPagoAdmin,
    obtenerAdmin: obtenerPromoMedioPagoAdmin,
    crearAdmin: crearPromoMedioPagoAdmin,
    actualizarAdmin: actualizarPromoMedioPagoAdmin,
    toggleEstadoAdmin: toggleEstadoPromoMedioPagoAdmin,
    eliminarAdmin: eliminarPromoMedioPagoAdmin,
};
