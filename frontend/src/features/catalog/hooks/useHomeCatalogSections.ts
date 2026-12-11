import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib';
import { categoriesApi } from '../api/categoriesApi';
import { getCatalogo } from '../api/catalogApi';
import { productsApi } from '../api/productsApi';
import {
    collectSubtreeIdsAndSlugs,
    DESTACADOS_ROOT_SLUG,
    DESTACADOS_SLUGS,
    findCategoryBySlug,
    matchesCategoryBranch,
    OFERTAS_ROOT_SLUG,
    OFERTAS_SLUGS,
} from '../lib/home-catalog-sections';
import type { CategoryApi, ProductApi } from '../types';

const DEFAULT_HOME_SECTION_SIZE = 24;
const EMPTY_TREE: CategoryApi[] = [];

export type UseHomeCatalogSectionsResult = {
    productosDestacados: ProductApi[];
    productosOfertas: ProductApi[];
    loadingSections: boolean;
};

/**
 * Hook de dominio respaldado por TanStack Query que resuelve los productos de las secciones
 * "Productos destacados" y "Ofertas" del Home combinando la consulta directa por rama de categoría
 * al backend con el filtrado reactivo en memoria.
 */
export function useHomeCatalogSections(
    productosEnMemoria: ProductApi[] = [],
    sectionSize = DEFAULT_HOME_SECTION_SIZE
): UseHomeCatalogSectionsResult {
    const { data: treeCategories = EMPTY_TREE, isLoading: loadingTree } = useQuery({
        queryKey: queryKeys.categories.tree(),
        queryFn: () => categoriesApi.getAll(),
    });

    const destacadosCat = useMemo(
        () => findCategoryBySlug(treeCategories, DESTACADOS_ROOT_SLUG),
        [treeCategories]
    );
    const ofertasCat = useMemo(
        () => findCategoryBySlug(treeCategories, OFERTAS_ROOT_SLUG),
        [treeCategories]
    );

    const { data: destacadosPage, isLoading: loadingDestacados } = useQuery({
        queryKey: queryKeys.products.byCategory(destacadosCat?.id ?? 0, sectionSize),
        queryFn: () => productsApi.getByCategory(destacadosCat!.id, 0, sectionSize),
        enabled: Boolean(destacadosCat?.id),
    });

    const promoParams = `enPromocion=true&page=0&size=${sectionSize}`;
    const { data: promosPage, isLoading: loadingPromos } = useQuery({
        queryKey: queryKeys.products.publicList(promoParams),
        queryFn: () => getCatalogo(promoParams),
    });

    const { data: ofertasPage, isLoading: loadingOfertas } = useQuery({
        queryKey: queryKeys.products.byCategory(ofertasCat?.id ?? 0, sectionSize),
        queryFn: () => productsApi.getByCategory(ofertasCat!.id, 0, sectionSize),
        enabled: Boolean(ofertasCat?.id),
    });

    const destacadosBranch = useMemo(
        () => collectSubtreeIdsAndSlugs(destacadosCat, DESTACADOS_SLUGS),
        [destacadosCat]
    );

    const ofertasBranch = useMemo(
        () => collectSubtreeIdsAndSlugs(ofertasCat, OFERTAS_SLUGS),
        [ofertasCat]
    );

    const productosDestacados = useMemo<ProductApi[]>(() => {
        const remote = destacadosPage?.content;
        if (remote && remote.length > 0) {
            return remote;
        }
        return (productosEnMemoria || []).filter((p) =>
            matchesCategoryBranch(p, destacadosBranch)
        );
    }, [productosEnMemoria, destacadosBranch, destacadosPage]);

    const productosOfertas = useMemo<ProductApi[]>(() => {
        const activePromos = promosPage?.content;
        if (activePromos && activePromos.length > 0) {
            return activePromos;
        }
        const remote = ofertasPage?.content;
        if (remote && remote.length > 0) {
            return remote;
        }
        return (productosEnMemoria || []).filter((p) =>
            matchesCategoryBranch(p, ofertasBranch)
        );
    }, [productosEnMemoria, ofertasBranch, ofertasPage, promosPage]);

    return {
        productosDestacados,
        productosOfertas,
        loadingSections: loadingTree || loadingDestacados || loadingOfertas || loadingPromos,
    };
}
