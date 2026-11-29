import { API_URL } from '@/config';
import { getErrorMessage, parseApi, queryClient, queryKeys } from '@/lib';
import { productPageSchema, type ProductPage } from '../types';

export function invalidateCatalogoCache(): void {
    void queryClient.invalidateQueries({ queryKey: queryKeys.products.all });
}

async function readJson(response: Response): Promise<unknown> {
    return response.json().catch(() => ({}));
}

async function handleProductPageJson(response: Response, fallback: string): Promise<ProductPage> {
    const raw = await readJson(response);
    if (!response.ok) {
        throw new Error(getErrorMessage(raw, fallback));
    }
    return parseApi(productPageSchema, raw);
}

/** {@code GET /api/productos?...} — Retorna la página completa de catálogo con facetas. */
export async function getCatalogo(
    params?: URLSearchParams | string,
    _options?: { forceFresh?: boolean }
): Promise<ProductPage> {
    const query = params ? (typeof params === 'string' ? params : params.toString()) : '';
    const url = `${API_URL}/api/productos${query ? `?${query}` : ''}`;
    const response = await fetch(url);
    return handleProductPageJson(response, 'Error al cargar productos del catálogo');
}

export const catalogApi = {
    getCatalogo,
    invalidateCatalogoCache,
};
