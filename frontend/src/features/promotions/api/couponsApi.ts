import { API_URL } from '@/config';
import { ApiError, getErrorMessage, parseApi } from '@/lib';
import { getAccessToken } from '@/lib/auth-token-store';
import { fetchWithAuth, getAuthHeaders, notifyUnauthorizedIfNeeded } from '@/lib/http-session';
import type { PromotionStatus } from '../types';
import {
    couponApiSchema,
    couponListSchema,
    type CouponApi,
    type CreateCouponRequest,
    type UpdateCouponRequest,
} from '../types/coupons';

const getToken = () =>
    getAccessToken() ?? (typeof window !== 'undefined' ? localStorage.getItem('token') : null);

async function readJson(response: Response): Promise<unknown> {
    return response.json().catch(() => ({}));
}

function throwApiError(response: Response, raw: unknown, fallback: string): never {
    notifyUnauthorizedIfNeeded(response.status);
    throw new ApiError(getErrorMessage(raw, fallback), response.status, raw);
}

/** {@code GET /api/cupones/admin} */
export async function listarCuponesAdmin(estado?: PromotionStatus): Promise<CouponApi[]> {
    const query = estado ? `?estado=${encodeURIComponent(estado)}` : '';
    const response = await fetchWithAuth(`${API_URL}/api/cupones/admin${query}`, {
        headers: getAuthHeaders(getToken(), false),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'Error al cargar cupones');
    }
    return parseApi(couponListSchema, raw);
}

/** {@code GET /api/cupones/admin/{id}} */
export async function obtenerCuponAdmin(id: number): Promise<CouponApi> {
    const response = await fetchWithAuth(`${API_URL}/api/cupones/admin/${id}`, {
        headers: getAuthHeaders(getToken(), false),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'Cupón no encontrado');
    }
    return parseApi(couponApiSchema, raw);
}

/** {@code POST /api/cupones} */
export async function crearCuponAdmin(payload: CreateCouponRequest): Promise<CouponApi> {
    const response = await fetchWithAuth(`${API_URL}/api/cupones`, {
        method: 'POST',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify(payload),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'No se pudo crear el cupón');
    }
    return parseApi(couponApiSchema, raw);
}

/** {@code PUT /api/cupones/{id}} */
export async function actualizarCuponAdmin(
    id: number,
    payload: UpdateCouponRequest
): Promise<CouponApi> {
    const response = await fetchWithAuth(`${API_URL}/api/cupones/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify(payload),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'No se pudo actualizar el cupón');
    }
    return parseApi(couponApiSchema, raw);
}

/** {@code PATCH /api/cupones/{id}/estado} */
export async function toggleEstadoCuponAdmin(id: number): Promise<CouponApi> {
    const response = await fetchWithAuth(`${API_URL}/api/cupones/${id}/estado`, {
        method: 'PATCH',
        headers: getAuthHeaders(getToken()),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'No se pudo cambiar el estado del cupón');
    }
    return parseApi(couponApiSchema, raw);
}

/** {@code DELETE /api/cupones/{id}} */
export async function eliminarCuponAdmin(id: number): Promise<void> {
    const response = await fetchWithAuth(`${API_URL}/api/cupones/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(getToken(), false),
    });
    if (!response.ok) {
        const raw = await readJson(response);
        throwApiError(response, raw, 'No se pudo eliminar el cupón');
    }
}

export const couponsApi = {
    listarAdmin: listarCuponesAdmin,
    obtenerAdmin: obtenerCuponAdmin,
    crearAdmin: crearCuponAdmin,
    actualizarAdmin: actualizarCuponAdmin,
    toggleEstadoAdmin: toggleEstadoCuponAdmin,
    eliminarAdmin: eliminarCuponAdmin,
};
