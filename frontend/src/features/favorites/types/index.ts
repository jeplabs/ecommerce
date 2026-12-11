import type { SpringPage } from '@/lib';

export type FavoriteProduct = {
    productId: number;
    slug: string;
    nombre: string;
    precioVenta: number;
    tienePromocion?: boolean;
    porcentajeDescuento?: number | null;
    precioConDescuento?: number | null;
    montoDescuento?: number | null;
    moneda?: string | null;
    imagenUrl?: string | null;
    guardadoAt?: string | null;
};

export type FavoritePage = SpringPage<FavoriteProduct>;

export type ToggleFavoriteResult =
    | { success: true; added: boolean }
    | { success: false; requiresAuth: true }
    | { success: false; error: string };
