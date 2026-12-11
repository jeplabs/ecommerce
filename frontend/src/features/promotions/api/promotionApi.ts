import { API_URL } from '@/config';
import { ApiError, getErrorMessage, parseApi } from '@/lib';
import { getAccessToken } from '@/lib/auth-token-store';
import { fetchWithAuth, getAuthHeaders, notifyUnauthorizedIfNeeded } from '@/lib/http-session';
import {
    promotionApiSchema,
    promotionListSchema,
    type CreatePromotionRequest,
    type PromotionApi,
    type PromotionStatus,
    type UpdatePromotionRequest,
} from '../types';

const getToken = () =>
    getAccessToken() ?? (typeof window !== 'undefined' ? localStorage.getItem('token') : null);

async function readJson(response: Response): Promise<unknown> {
    return response.json().catch(() => ({}));
}

function throwApiError(response: Response, raw: unknown, fallback: string): never {
    notifyUnauthorizedIfNeeded(response.status);
    throw new ApiError(getErrorMessage(raw, fallback), response.status, raw);
}

/** {@code GET /api/promociones} — Público: lista campañas vigentes. */
export async function listarVigentes(): Promise<PromotionApi[]> {
    const response = await fetch(`${API_URL}/api/promociones`, { method: 'GET' });
    const raw = await readJson(response);
    if (!response.ok) {
        throw new ApiError(
            getErrorMessage(raw, 'Error al cargar promociones vigentes'),
            response.status,
            raw
        );
    }
    return parseApi(promotionListSchema, raw);
}

/** {@code GET /api/promociones/admin} — Admin: lista campañas con filtro opcional de vigencia. */
export async function listarAdmin(estado?: PromotionStatus): Promise<PromotionApi[]> {
    const params = estado ? `?estado=${encodeURIComponent(estado)}` : '';
    const response = await fetchWithAuth(`${API_URL}/api/promociones/admin${params}`, {
        method: 'GET',
        headers: getAuthHeaders(getToken()),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'Error al cargar promociones');
    }
    return parseApi(promotionListSchema, raw);
}

/** {@code GET /api/promociones/admin/{id}} — Admin: obtiene una campaña por ID. */
export async function obtenerAdmin(id: number): Promise<PromotionApi> {
    const response = await fetchWithAuth(`${API_URL}/api/promociones/admin/${id}`, {
        method: 'GET',
        headers: getAuthHeaders(getToken()),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'Error al cargar la promoción');
    }
    return parseApi(promotionApiSchema, raw);
}

/** {@code POST /api/promociones} — Admin: crea una campaña promocional. */
export async function crearAdmin(datos: CreatePromotionRequest): Promise<PromotionApi> {
    const response = await fetchWithAuth(`${API_URL}/api/promociones`, {
        method: 'POST',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify(datos),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'No se pudo crear la promoción');
    }
    return parseApi(promotionApiSchema, raw);
}

/** {@code PUT /api/promociones/{id}} — Admin: actualiza una campaña promocional. */
export async function actualizarAdmin(
    id: number,
    datos: UpdatePromotionRequest
): Promise<PromotionApi> {
    const response = await fetchWithAuth(`${API_URL}/api/promociones/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify(datos),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'No se pudo actualizar la promoción');
    }
    return parseApi(promotionApiSchema, raw);
}

/** {@code PATCH /api/promociones/{id}/estado} — Admin: pausa o reactiva una campaña. */
export async function toggleEstadoAdmin(id: number): Promise<PromotionApi> {
    const response = await fetchWithAuth(`${API_URL}/api/promociones/${id}/estado`, {
        method: 'PATCH',
        headers: getAuthHeaders(getToken()),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'No se pudo cambiar el estado de la promoción');
    }
    return parseApi(promotionApiSchema, raw);
}

/** {@code DELETE /api/promociones/{id}} — Admin: elimina una campaña. */
export async function eliminarAdmin(id: number): Promise<void> {
    const response = await fetchWithAuth(`${API_URL}/api/promociones/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(getToken(), false),
    });
    if (!response.ok) {
        const raw = await readJson(response);
        throwApiError(response, raw, 'No se pudo eliminar la promoción');
    }
}

export const promotionApi = {
    listarVigentes,
    listarAdmin,
    obtenerAdmin,
    crearAdmin,
    actualizarAdmin,
    toggleEstadoAdmin,
    eliminarAdmin,
};
