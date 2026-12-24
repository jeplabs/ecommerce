import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { PackApi } from '../../types';
import { PackCard } from './PackCard';

const samplePack: PackApi = {
    id: 1,
    nombre: 'Pack Pro Gamer',
    descripcion: 'Combo con 15% de descuento',
    imagenUrl: null,
    tipoDescuento: 'PORCENTAJE',
    valorDescuento: 15,
    moneda: null,
    maxPacksPorOrden: 2,
    fechaInicio: '2026-01-01T00:00:00',
    fechaFin: '2026-12-31T23:59:59',
    activo: true,
    estadoVigencia: 'VIGENTE',
    disponible: true,
    stockDisponiblePack: 5,
    precioNormalTotal: 250,
    precioPackFinal: 212.5,
    montoAhorro: 37.5,
    items: [
        {
            productoId: 1,
            sku: 'TEST-001',
            nombre: 'Teclado Mecánico',
            slug: 'teclado-mecanico',
            imagenPrincipalUrl: 'https://cdn.example.com/teclado.webp',
            cantidadRequerida: 1,
            precioUnitarioNormal: 100,
            stockIndividual: 10,
        },
        {
            productoId: 3,
            sku: 'ALPHA-001',
            nombre: 'Auriculares Alpha',
            slug: 'auriculares-alpha',
            imagenPrincipalUrl: 'https://cdn.example.com/alpha.webp',
            cantidadRequerida: 2,
            precioUnitarioNormal: 75,
            stockIndividual: 8,
        },
    ],
    createdAt: '2026-01-01T00:00:00',
    updatedAt: '2026-01-01T00:00:00',
};

describe('PackCard', () => {
    it('renderiza ítems, ahorro y cumple WCAG 2.1 AA', async () => {
        const { container } = render(
            <MemoryRouter>
                <PackCard pack={samplePack} onAddPack={vi.fn()} />
            </MemoryRouter>
        );

        expect(screen.getByText('Pack Pro Gamer')).toBeInTheDocument();
        expect(screen.getByText('−15%')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Teclado Mecánico/i })).toHaveAttribute(
            'href',
            '/producto/teclado-mecanico'
        );
        expect(screen.getByRole('link', { name: /Auriculares Alpha/i })).toHaveAttribute(
            'href',
            '/producto/auriculares-alpha'
        );
        expect(screen.getByText(/Ahorras/i)).toBeInTheDocument();

        const results = await axe(container);
        expect(results.violations).toHaveLength(0);
    });

    it('renderiza la variante horizontal y cumple WCAG 2.1 AA', async () => {
        const { container } = render(
            <MemoryRouter>
                <PackCard pack={samplePack} variant="horizontal" onAddPack={vi.fn()} />
            </MemoryRouter>
        );

        expect(screen.getByText('Pack Pro Gamer')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Teclado Mecánico/i })).toBeInTheDocument();

        const results = await axe(container);
        expect(results.violations).toHaveLength(0);
    });

    it('invoca onAddPack al hacer clic en Agregar pack al carrito', async () => {
        const user = userEvent.setup();
        const onAddPack = vi.fn().mockResolvedValue(undefined);

        render(
            <MemoryRouter>
                <PackCard pack={samplePack} onAddPack={onAddPack} />
            </MemoryRouter>
        );

        await user.click(screen.getByRole('button', { name: 'Agregar pack al carrito' }));
        await waitFor(() => expect(onAddPack).toHaveBeenCalledWith(samplePack));
    });

    it('deshabilita el botón cuando no hay stock disponible o está deshabilitado', () => {
        const { rerender } = render(
            <MemoryRouter>
                <PackCard
                    pack={{ ...samplePack, disponible: false, stockDisponiblePack: 0 }}
                    onAddPack={vi.fn()}
                />
            </MemoryRouter>
        );
        expect(screen.getByRole('button', { name: 'Sin stock disponible' })).toBeDisabled();

        rerender(
            <MemoryRouter>
                <PackCard pack={samplePack} onAddPack={vi.fn()} disabled />
            </MemoryRouter>
        );
        expect(screen.getByRole('button', { name: 'Agregar pack al carrito' })).toBeDisabled();
    });
});
