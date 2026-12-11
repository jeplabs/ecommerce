import { act, fireEvent, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useProductFilterForm } from './useProductFilterForm';
import type { CatalogFiltros, CatalogFilterOptions } from '../types';

const mockOpciones: CatalogFilterOptions = {
    precioMinLimite: 0,
    precioMaxLimite: 1000,
    specs: [
        {
            key: 'RAM',
            label: 'RAM',
            options: [{ label: '16 GB', matchValue: '16 GB' }],
        },
    ],
};

const baseFiltros: CatalogFiltros = {
    precioMin: 0,
    precioMax: 1000,
    enPromocion: false,
    specs: {},
};

describe('useProductFilterForm', () => {
    it('aplica inmediatamente cambios de specs, precio, enPromocion y limpieza en modo desktop', () => {
        const onFilterChange = vi.fn();
        const { result } = renderHook(() =>
            useProductFilterForm({
                filtros: baseFiltros,
                opciones: mockOpciones,
                onFilterChange,
            })
        );

        act(() => {
            result.current.toggleSpec('RAM', '16 GB');
        });
        expect(onFilterChange).toHaveBeenLastCalledWith({
            ...baseFiltros,
            specs: { RAM: ['16 GB'] },
        });

        act(() => {
            result.current.setPrice('precioMin', '250');
        });
        expect(onFilterChange).toHaveBeenLastCalledWith({
            ...baseFiltros,
            precioMin: 250,
        });

        act(() => {
            result.current.setPrice('precioMax', 'no-num');
        });
        expect(onFilterChange).toHaveBeenLastCalledWith({
            ...baseFiltros,
            precioMax: 0,
        });

        act(() => {
            result.current.toggleEnPromocion();
        });
        expect(onFilterChange).toHaveBeenLastCalledWith({
            ...baseFiltros,
            enPromocion: true,
        });

        act(() => {
            result.current.clearFiltros();
        });
        expect(onFilterChange).toHaveBeenLastCalledWith(
            expect.objectContaining({
                precioMin: 0,
                precioMax: 10000,
                enPromocion: false,
            })
        );
    });

    it('gestiona borrador en drawer móvil, aplica al confirmar y cierra con Escape', () => {
        const onFilterChange = vi.fn();
        const { result } = renderHook(() =>
            useProductFilterForm({
                filtros: baseFiltros,
                opciones: mockOpciones,
                onFilterChange,
            })
        );

        act(() => {
            result.current.openDrawer();
        });
        expect(result.current.isDrawerOpen).toBe(true);

        // Modificaciones en borrador no llaman a onFilterChange todavía
        act(() => {
            result.current.toggleSpec('RAM', '16 GB', { draft: true });
            result.current.setPrice('precioMin', '100', { draft: true });
            result.current.toggleEnPromocion({ draft: true });
        });
        expect(onFilterChange).not.toHaveBeenCalled();
        expect(result.current.draftFiltros.enPromocion).toBe(true);
        expect(result.current.draftFiltros.precioMin).toBe(100);
        expect(result.current.draftFiltros.specs.RAM).toEqual(['16 GB']);

        // Quitar spec del borrador y limpiar borrador
        act(() => {
            result.current.toggleSpec('RAM', '16 GB', { draft: true });
        });
        expect(result.current.draftFiltros.specs.RAM).toEqual([]);

        act(() => {
            result.current.applyDraft();
        });
        expect(onFilterChange).toHaveBeenCalledTimes(1);
        expect(result.current.isDrawerOpen).toBe(false);

        // Reabrir, limpiar borrador y cerrar con Escape
        act(() => {
            result.current.openDrawer();
            result.current.clearFiltros({ draft: true });
        });
        expect(result.current.isDrawerOpen).toBe(true);

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(result.current.isDrawerOpen).toBe(false);
    });
});
