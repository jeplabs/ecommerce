import { fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import CategoriasNav from './CategoriasNav';
import { createAppQueryClient, queryKeys } from '@/lib';
import type { CategoryApi } from '@/features/catalog';

const mockCategoryTree: CategoryApi[] = [
    {
        id: 1,
        nombre: 'Electrónica',
        slug: 'electronica',
        parentId: null,
        subcategorias: [
            {
                id: 2,
                nombre: 'Audio y Sonido',
                slug: 'audio-y-sonido',
                parentId: 1,
                subcategorias: [
                    {
                        id: 3,
                        nombre: 'Auriculares',
                        slug: 'auriculares',
                        parentId: 2,
                        subcategorias: [],
                    },
                ],
            },
        ],
    },
    {
        id: 4,
        nombre: 'Computación',
        slug: 'computacion',
        parentId: null,
        subcategorias: [],
    },
];

function renderWithCategorias(
    categories: CategoryApi[] = mockCategoryTree,
    loading = false
) {
    const queryClient = createAppQueryClient();
    if (!loading) {
        queryClient.setQueryData(queryKeys.categories.tree(), categories);
    }

    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={['/']}>
                <CategoriasNav />
            </MemoryRouter>
        </QueryClientProvider>
    );
}

describe('Accesibilidad — CategoriasNav (Paso 1: Layout Público)', () => {
    it('el componente CategoriasNav cumple con las normas de accesibilidad de axe-core en reposo', async () => {
        const { container } = renderWithCategorias();

        const results = await axe(container);

        expect(results).toHaveNoViolations();
    });

    it('el componente cumple con las normas de accesibilidad cuando se abre el drawer móvil', async () => {
        const { container } = renderWithCategorias();

        const triggerButton = container.querySelector<HTMLButtonElement>(
            'button[aria-label="Abrir menú de categorías"]'
        );
        expect(triggerButton).not.toBeNull();
        fireEvent.click(triggerButton!);

        const results = await axe(container);

        expect(results).toHaveNoViolations();
    });

    it('el componente cumple con las normas de accesibilidad con árbol de 5 niveles (mega-menú de 2 paneles)', async () => {
        const fiveLevelTree: CategoryApi[] = [
            {
                id: 10,
                nombre: 'Tecnología',
                slug: 'tecnologia',
                parentId: null,
                subcategorias: [
                    {
                        id: 20,
                        nombre: 'Computación',
                        slug: 'computacion',
                        parentId: 10,
                        subcategorias: [
                            {
                                id: 30,
                                nombre: 'Notebooks',
                                slug: 'notebooks',
                                parentId: 20,
                                subcategorias: [
                                    {
                                        id: 40,
                                        nombre: 'Gamer',
                                        slug: 'gamer',
                                        parentId: 30,
                                        subcategorias: [
                                            {
                                                id: 50,
                                                nombre: 'RTX Serie 50',
                                                slug: 'rtx-serie-50',
                                                parentId: 40,
                                                subcategorias: [],
                                            },
                                        ],
                                    },
                                ],
                            },
                        ],
                    },
                ],
            },
        ];

        const { container } = renderWithCategorias(fiveLevelTree);

        const results = await axe(container);

        expect(results).toHaveNoViolations();
    });

    it('el estado de carga (skeleton / loading) no introduce violaciones de accesibilidad', async () => {
        const { container } = renderWithCategorias([], true);

        const results = await axe(container);

        expect(results).toHaveNoViolations();
    });
});
