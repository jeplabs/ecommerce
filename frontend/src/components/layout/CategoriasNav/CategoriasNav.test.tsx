import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import CategoriasNav, { getCategoryTreeDepth } from './CategoriasNav';
import { createAppQueryClient, queryKeys } from '@/lib';
import type { CategoryApi } from '@/features/catalog';

const tree3And5Levels: CategoryApi[] = [
    {
        id: 1,
        nombre: 'Audio',
        slug: 'audio',
        parentId: null,
        subcategorias: [
            {
                id: 2,
                nombre: 'Audífonos',
                slug: 'audifonos',
                parentId: 1,
                subcategorias: [
                    {
                        id: 3,
                        nombre: 'In-Ear',
                        slug: 'in-ear',
                        parentId: 2,
                        subcategorias: [],
                    },
                ],
            },
        ],
    },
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
                    {
                        id: 32,
                        nombre: 'Ultrabooks',
                        slug: 'ultrabooks',
                        parentId: 20,
                        subcategorias: [],
                    },
                ],
            },
            {
                id: 21,
                nombre: 'Periféricos',
                slug: 'perifericos',
                parentId: 10,
                subcategorias: [
                    {
                        id: 31,
                        nombre: 'Teclados',
                        slug: 'teclados',
                        parentId: 21,
                        subcategorias: [],
                    },
                ],
            },
        ],
    },
];

function renderNav(categories: CategoryApi[] = tree3And5Levels) {
    const queryClient = createAppQueryClient();
    queryClient.setQueryData(queryKeys.categories.tree(), categories);

    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={['/']}>
                <CategoriasNav />
            </MemoryRouter>
        </QueryClientProvider>
    );
}

describe('CategoriasNav', () => {
    it('calcula correctamente la profundidad máxima del árbol de categorías', () => {
        expect(getCategoryTreeDepth(tree3And5Levels[0]!)).toBe(3);
        expect(getCategoryTreeDepth(tree3And5Levels[1]!)).toBe(5);
    });

    it('mantiene grid clásico centrado para 3 niveles y activa 2 paneles para 4–5 niveles distinguiendo ramas vs hojas', async () => {
        renderNav();

        const techRootLink = screen.getAllByRole('link', { name: 'Tecnología' })[0]!;
        const desktopCatItem = techRootLink.closest('li')!;

        fireEvent.pointerEnter(desktopCatItem);

        // Espera a que el mega-panel de 2 paneles se abra (delay de 120ms)
        const sidebar = await screen.findByRole('list', { name: 'Subcategorías de Tecnología' });
        expect(within(sidebar).getByRole('link', { name: 'Computación' })).toHaveAttribute(
            'data-active',
            'true'
        );

        // Rama con hijos (Notebooks -> Gamer -> RTX Serie 50): título azul + su hermana Ultrabooks también en azul para consistencia de nivel
        const notebooksLink = screen
            .getAllByRole('link', { name: 'Notebooks' })
            .find((link) => desktopCatItem.contains(link));
        expect(notebooksLink?.className).toMatch(/megaColTitle/);

        const ultrabooksLink = screen
            .getAllByRole('link', { name: 'Ultrabooks' })
            .find((link) => desktopCatItem.contains(link));
        expect(ultrabooksLink?.className).toMatch(/megaColTitle/);

        const desktopLevel5Link = screen
            .getAllByRole('link', { name: 'RTX Serie 50' })
            .find((link) => desktopCatItem.contains(link));
        expect(desktopLevel5Link).toHaveAttribute(
            'href',
            '/categoria/tecnologia/computacion/notebooks/gamer/rtx-serie-50'
        );

        // Cambiar a "Periféricos" (cuya hija "Teclados" es último nivel): se muestra en gris (megaSubLink), no como título azul
        const perifericosLink = within(sidebar).getByRole('link', { name: 'Periféricos' });
        fireEvent.focus(perifericosLink);
        expect(perifericosLink).toHaveAttribute('data-active', 'true');

        const tecladosLink = screen
            .getAllByRole('link', { name: 'Teclados' })
            .find((link) => desktopCatItem.contains(link));
        expect(tecladosLink?.className).toMatch(/megaSubLink/);
        expect(tecladosLink?.className).not.toMatch(/megaColTitle/);

        // Categoría de 3 niveles (Audio) no usa sidebar de 2 paneles
        expect(
            screen.queryByRole('list', { name: 'Subcategorías de Audio' })
        ).not.toBeInTheDocument();
    });

    it('expande los 5 niveles en el drawer móvil/tablet con sangría progresiva --drawer-depth', async () => {
        const user = userEvent.setup();
        const { container } = renderNav();

        const openTrigger = container.querySelector<HTMLButtonElement>(
            'button[aria-label="Abrir menú de categorías"]'
        );
        expect(openTrigger).not.toBeNull();
        fireEvent.click(openTrigger!);
        expect(openTrigger).toHaveAttribute('aria-expanded', 'true');

        await user.click(
            screen.getByRole('button', { name: 'Mostrar subcategorías de Tecnología' })
        );
        await user.click(
            screen.getByRole('button', { name: 'Mostrar subcategorías de Computación' })
        );
        await user.click(
            screen.getByRole('button', { name: 'Mostrar subcategorías de Notebooks' })
        );
        await user.click(screen.getByRole('button', { name: 'Mostrar subcategorías de Gamer' }));

        expect(
            screen.getByRole('button', { name: 'Ocultar subcategorías de Gamer' })
        ).toHaveAttribute('aria-expanded', 'true');

        const drawerLevel5Row = screen
            .getAllByRole('link', { name: 'RTX Serie 50' })
            .map((el) => el.closest('div'))
            .find((div) => div?.style.getPropertyValue('--drawer-depth') === '4');
        expect(drawerLevel5Row).toBeTruthy();

        await user.click(screen.getByRole('button', { name: 'Cerrar menú de categorías' }));
        await waitFor(() => expect(openTrigger).toHaveAttribute('aria-expanded', 'false'));
    });
});
