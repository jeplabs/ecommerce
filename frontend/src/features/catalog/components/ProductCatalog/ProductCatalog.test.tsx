import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { createQueryWrapper } from '@/test/utils/createQueryWrapper';
import { ProductCatalog } from './ProductCatalog';
import * as catalogApi from '../../api/catalogApi';
import { mockProduct } from '@/test/msw/fixtures/products';

vi.mock('@/app/providers', () => ({
    useAuth: () => ({ isAuthenticated: true, userRol: 'ROLE_CUSTOMER' }),
    useCart: () => ({ addToCart: vi.fn().mockResolvedValue({ success: true }) }),
}));

vi.mock('@/app/providers/useAuth', () => ({
    useAuth: () => ({ isAuthenticated: true, userRol: 'ROLE_CUSTOMER' }),
}));

vi.mock('../../api/catalogApi', () => ({
    getCatalogo: vi.fn(),
    invalidateCatalogoCache: vi.fn(),
}));

describe('ProductCatalog (BPR)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renderiza productos cargados desde el servidor', async () => {
        vi.mocked(catalogApi.getCatalogo).mockResolvedValueOnce({
            content: [mockProduct],
            totalPages: 1,
            totalElements: 1,
            size: 12,
            number: 0,
        });

        render(
            <MemoryRouter>
                <ProductCatalog />
            </MemoryRouter>,
            { wrapper: createQueryWrapper() }
        );

        expect(screen.getByText('Cargando productos...')).toBeInTheDocument();

        await waitFor(() => {
            expect(screen.getByText(mockProduct.nombre)).toBeInTheDocument();
        });

        expect(screen.getByText(/Productos \(1\)/i)).toBeInTheDocument();
    });

    it('renderiza productos externos si se proporcionan por props', () => {
        render(
            <MemoryRouter>
                <ProductCatalog
                    productosExternos={[mockProduct]}
                    totalElementosExterno={1}
                    totalPaginasExterno={1}
                />
            </MemoryRouter>,
            { wrapper: createQueryWrapper() }
        );

        expect(screen.getByText(mockProduct.nombre)).toBeInTheDocument();
        expect(catalogApi.getCatalogo).not.toHaveBeenCalled();
    });

    it('envía los parámetros de ordenamiento traducidos al backend (server-side sort)', async () => {
        vi.mocked(catalogApi.getCatalogo).mockResolvedValueOnce({
            content: [mockProduct],
            totalPages: 1,
            totalElements: 1,
            size: 12,
            number: 1,
        });

        render(
            <MemoryRouter initialEntries={['/catalogo?sort=price-desc&page=2']}>
                <ProductCatalog />
            </MemoryRouter>,
            { wrapper: createQueryWrapper() }
        );

        await waitFor(() => {
            expect(catalogApi.getCatalogo).toHaveBeenCalledTimes(1);
        });

        const calledParams = vi.mocked(catalogApi.getCatalogo).mock.calls[0]![0] as URLSearchParams;
        expect(calledParams.get('sort')).toBe('precioVenta,desc');
        expect(calledParams.get('page')).toBe('1'); // Base 0 (page 2 - 1)
        expect(calledParams.get('size')).toBe('12');
    });

    it('renderiza productos en el orden provisto por el servidor sin reordenar en memoria', async () => {
        const prodA = { ...mockProduct, id: 1, nombre: 'Producto A', precioVenta: 100 };
        const prodB = { ...mockProduct, id: 2, nombre: 'Producto B', precioVenta: 10 };

        // El backend devuelve prodA antes de prodB a pesar de que el precio de B es menor
        vi.mocked(catalogApi.getCatalogo).mockResolvedValueOnce({
            content: [prodA, prodB],
            totalPages: 1,
            totalElements: 2,
            size: 12,
            number: 0,
        });

        render(
            <MemoryRouter initialEntries={['/catalogo?sort=price-asc']}>
                <ProductCatalog />
            </MemoryRouter>,
            { wrapper: createQueryWrapper() }
        );

        await waitFor(() => {
            expect(screen.getByText('Producto A')).toBeInTheDocument();
        });

        const titulos = screen
            .getAllByRole('heading', { level: 3 })
            .map((h) => h.textContent)
            .filter((t) => t !== 'Filtros');
        expect(titulos).toEqual(['Producto A', 'Producto B']);
    });

    it('permite activar el filtro Solo en oferta, cambiar ordenamiento y muestra estado vacío cuando no hay resultados', async () => {
        const user = userEvent.setup();
        vi.mocked(catalogApi.getCatalogo)
            .mockResolvedValueOnce({
                content: [mockProduct],
                totalPages: 2,
                totalElements: 15,
                size: 12,
                number: 0,
            })
            .mockResolvedValue({
                content: [],
                totalPages: 0,
                totalElements: 0,
                size: 12,
                number: 0,
            });

        render(
            <MemoryRouter initialEntries={['/catalogo']}>
                <ProductCatalog />
            </MemoryRouter>,
            { wrapper: createQueryWrapper() }
        );

        await waitFor(() => {
            expect(screen.getByText(mockProduct.nombre)).toBeInTheDocument();
        });

        // Activar filtro Solo en oferta (panel desktop)
        const promoCheckbox = screen.getAllByLabelText(/Solo en oferta/i)[0]!;
        await user.click(promoCheckbox);

        await waitFor(() => {
            expect(catalogApi.getCatalogo).toHaveBeenCalledTimes(2);
        });

        const secondParams = vi.mocked(catalogApi.getCatalogo).mock.calls[1]![0] as URLSearchParams;
        expect(secondParams.get('enPromocion')).toBe('true');

        await waitFor(() => {
            expect(
                screen.getByText(/No hay productos disponibles que coincidan con los filtros/i)
            ).toBeInTheDocument();
        });
    });

    it('muestra estado vacío seguro cuando falla getCatalogo', async () => {
        vi.mocked(catalogApi.getCatalogo).mockRejectedValueOnce(new Error('Fallo de red'));

        render(
            <MemoryRouter initialEntries={['/catalogo']}>
                <ProductCatalog />
            </MemoryRouter>,
            { wrapper: createQueryWrapper() }
        );

        await waitFor(() => {
            expect(
                screen.getByText(/No hay productos disponibles que coincidan con los filtros/i)
            ).toBeInTheDocument();
        });
    });
});
