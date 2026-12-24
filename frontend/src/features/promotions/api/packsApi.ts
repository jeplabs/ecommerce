import { API_URL } from '@/config';
import { ApiError, getErrorMessage, parseApi } from '@/lib';
import { getAccessToken } from '@/lib/auth-token-store';
import { fetchWithAuth, getAuthHeaders, notifyUnauthorizedIfNeeded } from '@/lib/http-session';
import type { PromotionStatus } from '../types';
import {
    packApiSchema,
    packListSchema,
    type CreatePackRequest,
    type PackApi,
    type UpdatePackRequest,
} from '../types/packs';

const getToken = () =>
    getAccessToken() ?? (typeof window !== 'undefined' ? localStorage.getItem('token') : null);

async function readJson(response: Response): Promise<unknown> {
    return response.json().catch(() => ({}));
}

function throwApiError(response: Response, raw: unknown, fallback: string): never {
    notifyUnauthorizedIfNeeded(response.status);
    throw new ApiError(getErrorMessage(raw, fallback), response.status, raw);
}

/** {@code GET /api/packs} — Público: packs vigentes en la moneda activa. */
export async function listarPacksVigentes(): Promise<PackApi[]> {
    const response = await fetch(`${API_URL}/api/packs`);
    const raw = await readJson(response);
    if (!response.ok) {
        throw new ApiError(getErrorMessage(raw, 'Error al cargar packs promocionales'), response.status, raw);
    }
    return parseApi(packListSchema, raw);
}

/** {@code GET /api/packs/producto/{productoId}} — Público: packs donde participa el producto. */
export async function listarPacksPorProducto(productoId: number): Promise<PackApi[]> {
    const response = await fetch(`${API_URL}/api/packs/producto/${productoId}`);
    const raw = await readJson(response);
    if (!response.ok) {
        throw new ApiError(getErrorMessage(raw, 'Error al cargar packs del producto'), response.status, raw);
    }
    return parseApi(packListSchema, raw);
}

/** {@code GET /api/packs/admin} — Admin: listado completo con filtro opcional de vigencia. */
export async function listarPacksAdmin(estado?: PromotionStatus): Promise<PackApi[]> {
    const query = estado ? `?estado=${encodeURIComponent(estado)}` : '';
    const response = await fetchWithAuth(`${API_URL}/api/packs/admin${query}`, {
        headers: getAuthHeaders(getToken(), false),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'Error al cargar packs');
    }
    return parseApi(packListSchema, raw);
}

/** {@code GET /api/packs/admin/{id}} */
export async function obtenerPackAdmin(id: number): Promise<PackApi> {
    const response = await fetchWithAuth(`${API_URL}/api/packs/admin/${id}`, {
        headers: getAuthHeaders(getToken(), false),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'Pack no encontrado');
    }
    return parseApi(packApiSchema, raw);
}

/** {@code POST /api/packs} */
export async function crearPackAdmin(payload: CreatePackRequest): Promise<PackApi> {
    const response = await fetchWithAuth(`${API_URL}/api/packs`, {
        method: 'POST',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify(payload),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'No se pudo crear el pack');
    }
    return parseApi(packApiSchema, raw);
}

/** {@code PUT /api/packs/{id}} */
export async function actualizarPackAdmin(id: number, payload: UpdatePackRequest): Promise<PackApi> {
    const response = await fetchWithAuth(`${API_URL}/api/packs/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify(payload),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'No se pudo actualizar el pack');
    }
    return parseApi(packApiSchema, raw);
}

/** {@code PATCH /api/packs/{id}/estado} */
export async function toggleEstadoPackAdmin(id: number): Promise<PackApi> {
    const response = await fetchWithAuth(`${API_URL}/api/packs/${id}/estado`, {
        method: 'PATCH',
        headers: getAuthHeaders(getToken()),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'No se pudo cambiar el estado del pack');
    }
    return parseApi(packApiSchema, raw);
}

/** {@code DELETE /api/packs/{id}} */
export async function eliminarPackAdmin(id: number): Promise<void> {
    const response = await fetchWithAuth(`${API_URL}/api/packs/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(getToken(), false),
    });
    if (!response.ok) {
        const raw = await readJson(response);
        throwApiError(response, raw, 'No se pudo eliminar el pack');
    }
}

export const packsApi = {
    listarVigentes: listarPacksVigentes,
    listarPorProducto: listarPacksPorProducto,
    listarAdmin: listarPacksAdmin,
    obtenerAdmin: obtenerPackAdmin,
    crearAdmin: crearPackAdmin,
    actualizarAdmin: actualizarPackAdmin,
    toggleEstadoAdmin: toggleEstadoPackAdmin,
    eliminarAdmin: eliminarPackAdmin,
};
