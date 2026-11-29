import { describe, expect, it } from 'vitest';
import { mockProduct } from '@/test/msw/fixtures/products';
import type { CartApi } from '../types';
import {
    isCartEmpty,
    mapCartApiToSummary,
    mapCartApiToUiItems,
    mapCartItemApiToLineView,
} from './mappers';

const sampleCart: CartApi = {
    id: 10,
    estado: 'ACTIVO',
    expiraAt: '2026-12-31T23:59:59',
    total: mockProduct.precioVenta * 2,
    totalItems: 2,
    items: [
        {
            id: 101,
            productoId: mockProduct.id,
            nombreProducto: mockProduct.nombre,
            skuProducto: mockProduct.sku,
            cantidad: 2,
            precioUnitario: mockProduct.precioVenta,
            subtotal: mockProduct.precioVenta * 2,
        },
    ],
};

describe('cart mappers', () => {
    it('mapea un ítem de API a CartLineView con y sin imagen', () => {
        const withImg = mapCartItemApiToLineView(sampleCart.items[0]!, 'https://img.test/a.webp');
        expect(withImg.imageUrl).toBe('https://img.test/a.webp');
        expect(withImg.nombre).toBe(mockProduct.nombre);

        const withoutImg = mapCartItemApiToLineView(sampleCart.items[0]!);
        expect(withoutImg.imageUrl).toBeNull();
    });

    it('mapea CartApi a CartSummaryView y evalúa isCartEmpty', () => {
        const summary = mapCartApiToSummary(sampleCart);
        expect(summary.id).toBe(10);
        expect(summary.items).toHaveLength(1);
        expect(isCartEmpty(sampleCart)).toBe(false);

        const emptyCart: CartApi = {
            ...sampleCart,
            items: [],
            total: 0,
            totalItems: 0,
            expiraAt: undefined,
        };
        expect(mapCartApiToSummary(emptyCart).expiraAt).toBeNull();
        expect(isCartEmpty(emptyCart)).toBe(true);
    });

    it('mapea CartApi a CartItemUiView cruzando con el catálogo de productos', () => {
        expect(mapCartApiToUiItems(null)).toEqual([]);

        const uiWithCatalog = mapCartApiToUiItems(sampleCart, [mockProduct]);
        expect(uiWithCatalog).toHaveLength(1);
        expect(uiWithCatalog[0]!.slug).toBe(mockProduct.slug);
        expect(uiWithCatalog[0]!.quantity).toBe(2);

        const uiWithoutCatalog = mapCartApiToUiItems(sampleCart, []);
        expect(uiWithoutCatalog[0]!.slug).toBe(String(mockProduct.id));
        expect(uiWithoutCatalog[0]!.imageUrl).toBe('');
    });
});
