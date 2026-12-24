import { getAccessToken } from '@/lib/auth-token-store';
import { API_URL } from '@/config';
import { fetchWithAuth, getAuthHeaders, notifyUnauthorizedIfNeeded } from '@/lib/http-session';
import { ApiError, getErrorMessage, parseApi } from '@/lib';
import {
    cartApiSchema,
    checkoutPreviewApiSchema,
    restauracionCartApiSchema,
    type CartApi,
    type CheckoutPreviewApi,
    type RestauracionCartApi,
} from '../types/schemas/api';
import type { AddCartItemRequest, UpdateCartItemQuantityRequest } from '../types/schemas/forms';

const getToken = () => getAccessToken() ?? (typeof window !== 'undefined' ? localStorage.getItem('token') : null);

async function readJson(response: Response): Promise<unknown> {
    return response.json().catch(() => ({}));
}

function throwApiError(response: Response, raw: unknown, fallback: string): never {
    notifyUnauthorizedIfNeeded(response.status);
    throw new ApiError(getErrorMessage(raw, fallback), response.status, raw);
}

async function handleCartJson(response: Response, fallback: string): Promise<CartApi> {
    const raw = await readJson(response);

    if (!response.ok) {
        throwApiError(response, raw, fallback);
    }

    return parseApi(cartApiSchema, raw);
}

/** {@code GET /api/carrito} */
export async function getCart(): Promise<CartApi> {
    const response = await fetchWithAuth(`${API_URL}/api/carrito`, {
        method: 'GET',
        headers: getAuthHeaders(getToken()),
    });
    return handleCartJson(response, 'Error al obtener carrito');
}

/** {@code POST /api/carrito/items} */
export async function addToCart(productId: number, quantity = 1): Promise<CartApi> {
    const body: AddCartItemRequest = { productoId: productId, cantidad: quantity };
    const response = await fetchWithAuth(`${API_URL}/api/carrito/items`, {
        method: 'POST',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify(body),
    });
    return handleCartJson(response, 'Error al agregar');
}

/** Variante tipada con {@code DatosAgregarItem}. */
export async function addCartItem(body: AddCartItemRequest): Promise<CartApi> {
    const response = await fetchWithAuth(`${API_URL}/api/carrito/items`, {
        method: 'POST',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify(body),
    });
    return handleCartJson(response, 'Error al agregar');
}

/** {@code PATCH /api/carrito/items/{itemId}} */
export async function updateItemQuantity(itemId: number, quantity: number): Promise<CartApi> {
    const body: UpdateCartItemQuantityRequest = { cantidad: quantity };
    const response = await fetchWithAuth(`${API_URL}/api/carrito/items/${itemId}`, {
        method: 'PATCH',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify(body),
    });
    return handleCartJson(response, 'Error al actualizar');
}

/** {@code DELETE /api/carrito/items/{itemId}} */
export async function removeItem(itemId: number): Promise<CartApi> {
    const response = await fetchWithAuth(`${API_URL}/api/carrito/items/${itemId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(getToken()),
    });
    return handleCartJson(response, 'Error al eliminar');
}

/** {@code DELETE /api/carrito} */
export async function clearCart(): Promise<CartApi> {
    const response = await fetchWithAuth(`${API_URL}/api/carrito`, {
        method: 'DELETE',
        headers: getAuthHeaders(getToken()),
    });
    return handleCartJson(response, 'Error al limpiar');
}

/** {@code POST /api/carrito/renovar} */
export async function renovarCart(): Promise<CartApi> {
    const response = await fetchWithAuth(`${API_URL}/api/carrito/renovar`, {
        method: 'POST',
        headers: getAuthHeaders(getToken()),
    });
    return handleCartJson(response, 'Error al renovar carrito');
}

/** {@code POST /api/carrito/restaurar} */
export async function restaurarCart(): Promise<RestauracionCartApi> {
    const response = await fetchWithAuth(`${API_URL}/api/carrito/restaurar`, {
        method: 'POST',
        headers: getAuthHeaders(getToken()),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'Error al restaurar productos del carrito');
    }
    return parseApi(restauracionCartApiSchema, raw);
}

/** {@code POST /api/carrito/packs/{packId}} — agrega un pack completo en 1 clic. */
export async function addPackToCart(packId: number, cantidad = 1): Promise<CartApi> {
    const response = await fetchWithAuth(`${API_URL}/api/carrito/packs/${packId}`, {
        method: 'POST',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify({ cantidad }),
    });
    return handleCartJson(response, 'Error al agregar pack al carrito');
}

/** {@code POST /api/carrito/cupon} — aplica un código promocional al carrito. */
export async function applyCoupon(codigo: string): Promise<CartApi> {
    const response = await fetchWithAuth(`${API_URL}/api/carrito/cupon`, {
        method: 'POST',
        headers: getAuthHeaders(getToken()),
        body: JSON.stringify({ codigo: codigo.trim() }),
    });
    return handleCartJson(response, 'No se pudo aplicar el cupón');
}

/** {@code DELETE /api/carrito/cupon} — retira el cupón aplicado al carrito. */
export async function removeCoupon(): Promise<CartApi> {
    const response = await fetchWithAuth(`${API_URL}/api/carrito/cupon`, {
        method: 'DELETE',
        headers: getAuthHeaders(getToken()),
    });
    return handleCartJson(response, 'No se pudo quitar el cupón');
}

export interface PreviewCheckoutParams {
    servicioEnvioId?: number | null;
    formaPagoEnvio?: string | null;
    metodoPagoCodigo?: string | null;
}

/** {@code GET /api/carrito/preview-checkout} — simulación live de totales en checkout. */
export async function previewCheckout(
    params: PreviewCheckoutParams = {}
): Promise<CheckoutPreviewApi> {
    const query = new URLSearchParams();
    if (params.servicioEnvioId != null) {
        query.set('servicioEnvioId', String(params.servicioEnvioId));
    }
    if (params.formaPagoEnvio) {
        query.set('formaPagoEnvio', params.formaPagoEnvio);
    }
    if (params.metodoPagoCodigo) {
        query.set('metodoPagoCodigo', params.metodoPagoCodigo);
    }
    const qs = query.toString();
    const url = qs
        ? `${API_URL}/api/carrito/preview-checkout?${qs}`
        : `${API_URL}/api/carrito/preview-checkout`;

    const response = await fetchWithAuth(url, {
        method: 'GET',
        headers: getAuthHeaders(getToken()),
    });
    const raw = await readJson(response);
    if (!response.ok) {
        throwApiError(response, raw, 'Error al calcular el resumen del checkout');
    }
    return parseApi(checkoutPreviewApiSchema, raw);
}

export const cartApi = {
    getCart,
    addToCart,
    addCartItem,
    addPackToCart,
    applyCoupon,
    removeCoupon,
    previewCheckout,
    updateItemQuantity,
    removeItem,
    clearCart,
    renovarCart,
    restaurarCart,
};