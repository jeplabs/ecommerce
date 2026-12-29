import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { PackApi } from '../../types';
import { PackCard } from './PackCard';
import { PacksSection } from '../PacksSection/PacksSection';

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
    it('renderiza la tarjeta visual-first con mosaico, resumen compacto y cumple WCAG 2.1 AA', async () => {
        const { container } = render(
            <MemoryRouter>
                <PackCard pack={samplePack} onAddPack={vi.fn()} />
            </MemoryRouter>
        );

        expect(screen.getByText('Pack Pro Gamer')).toBeInTheDocument();
        expect(screen.getByText('−15%')).toBeInTheDocument();
        expect(screen.getByText('2 productos')).toBeInTheDocument();
        expect(screen.getByText(/Teclado Mecánico · Auriculares Alpha/i)).toBeInTheDocument();

        const results = await axe(container);
        expect(results.violations).toHaveLength(0);
    });

    it('renderiza la variante horizontal con enlaces a productos y cumple WCAG 2.1 AA', async () => {
        const { container } = render(
            <MemoryRouter>
                <PackCard pack={samplePack} variant="horizontal" onAddPack={vi.fn()} />
            </MemoryRouter>
        );

        expect(screen.getByText('Pack Pro Gamer')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Teclado Mecánico/i })).toHaveAttribute(
            'href',
            '/producto/teclado-mecanico'
        );
        expect(screen.getByRole('link', { name: /Auriculares Alpha/i })).toHaveAttribute(
            'href',
            '/producto/auriculares-alpha'
        );

        const results = await axe(container);
        expect(results.violations).toHaveLength(0);
    });

    it('invoca onAddPack al hacer clic en Agregar pack', async () => {
        const user = userEvent.setup();
        const onAddPack = vi.fn().mockResolvedValue(undefined);

        render(
            <MemoryRouter>
                <PackCard pack={samplePack} onAddPack={onAddPack} />
            </MemoryRouter>
        );

        await user.click(screen.getByRole('button', { name: 'Agregar pack' }));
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
        expect(screen.getByRole('button', { name: 'Agregar pack' })).toBeDisabled();
    });

    it('abre el drawer de detalle del pack desde PacksSection, permite agregarlo y cumple WCAG 2.1 AA', async () => {
        const user = userEvent.setup();
        const onAddPack = vi.fn().mockResolvedValue(undefined);

        const secondPack: PackApi = { ...samplePack, id: 2, nombre: 'Pack Creador Pro' };

        const { container } = render(
            <MemoryRouter>
                <PacksSection
                    title="Packs y Combos"
                    packs={[samplePack, secondPack]}
                    onAddPack={onAddPack}
                    enableDetailModal
                    viewAllHref="/categoria/ofertas-y-mas/ofertas/packs-y-kits"
                />
            </MemoryRouter>
        );

        expect(screen.getByRole('link', { name: 'Ver todos los packs' })).toHaveAttribute(
            'href',
            '/categoria/ofertas-y-mas/ofertas/packs-y-kits'
        );

        await user.click(screen.getByRole('button', { name: 'Ver detalle de Pack Pro Gamer' }));

        const dialog = screen.getByRole('dialog');
        expect(dialog).toBeInTheDocument();
        expect(screen.getByText(/Incluye 2 productos/i)).toBeInTheDocument();
        expect(screen.getByText(/Últimas 5 unidades disponibles/i)).toBeInTheDocument();

        const results = await axe(container);
        expect(results.violations).toHaveLength(0);

        await user.click(screen.getByRole('button', { name: /Agregar pack ·/i }));
        await waitFor(() => expect(onAddPack).toHaveBeenCalledWith(samplePack));
    });
});
