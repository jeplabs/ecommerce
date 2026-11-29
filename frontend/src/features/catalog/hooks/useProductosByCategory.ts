import { useState, useEffect, useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryClient, queryKeys } from '@/lib';
import { getCatalogo } from '../api/catalogApi';
import type { ProductApi, SpecFacetOption } from '../types';import { useCategorias } from './useCategorias';
import { findCategoryByPath } from '../lib/category-path';
import { toCatalogApiSearchParams } from '../lib/catalog-query-params';

const EMPTY_PRODUCTS: ProductApi[] = [];

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error desconocido';
}

export function useProductosByCategory(categoriaSlugPath: string, searchParams?: URLSearchParams) {
    const [paginaActual, setPaginaActual] = useState(1);
    const { arbolCategorias } = useCategorias();

    const searchParamsString = searchParams?.toString() ?? '';

    const { categoria, queryParams, parsedPage } = useMemo(() => {
        if (!categoriaSlugPath || !arbolCategorias?.length) {
            return { categoria: null, queryParams: new URLSearchParams(), parsedPage: 1 };
        }
        const segmentos = categoriaSlugPath.split('/').filter(Boolean);
        const found = findCategoryByPath(arbolCategorias, segmentos);
        const searchParamsObj = new URLSearchParams(searchParamsString);
        const rawPage = searchParamsObj.get('page');
        const pageNum = rawPage ? Math.max(1, Number(rawPage)) : 1;
        const apiParams = toCatalogApiSearchParams(searchParamsObj);
        if (found) {
            apiParams.set('categoriaId', String(found.id));
        }
        return { categoria: found, queryParams: apiParams, parsedPage: pageNum };
    }, [categoriaSlugPath, arbolCategorias, searchParamsString]);

    useEffect(() => {
        setPaginaActual(parsedPage);
    }, [parsedPage]);

    const hasCategoriesLoaded = Boolean(arbolCategorias?.length);
    const isCategoryMissing = Boolean(categoriaSlugPath && hasCategoriesLoaded && !categoria);

    const { data, isLoading, error: queryError } = useQuery(
        {
            queryKey: queryKeys.products.publicList(queryParams.toString()),
            queryFn: () => getCatalogo(queryParams),
            enabled: Boolean(categoriaSlugPath && hasCategoriesLoaded && categoria),
            placeholderData: keepPreviousData,
        },
        queryClient
    );

    if (!categoriaSlugPath) {
        return {
            productos: EMPTY_PRODUCTS,
            facets: undefined,
            loading: false,
            error: null,
            paginaActual,
            setPaginaActual,
            totalPaginas: 1,
            totalElementos: 0,
        };
    }

    if (!hasCategoriesLoaded) {
        return {
            productos: EMPTY_PRODUCTS,
            facets: undefined,
            loading: true,
            error: null,
            paginaActual,
            setPaginaActual,
            totalPaginas: 1,
            totalElementos: 0,
        };
    }

    if (isCategoryMissing) {
        return {
            productos: EMPTY_PRODUCTS,
            facets: undefined,
            loading: false,
            error: 'Categoría no encontrada',
            paginaActual,
            setPaginaActual,
            totalPaginas: 1,
            totalElementos: 0,
        };
    }

    const productos = Array.isArray(data?.content)
        ? data.content
        : Array.isArray(data)
          ? (data as ProductApi[])
          : EMPTY_PRODUCTS;

    const facets = data?.facets as Record<string, SpecFacetOption[]> | undefined;
    const totalPaginas = data?.totalPages ?? 1;
    const totalElementos = data?.totalElements ?? productos.length;
    const error = queryError ? toErrorMessage(queryError) : null;

    return {
        productos,
        facets,
        loading: isLoading,
        error,
        paginaActual,
        setPaginaActual,
        totalPaginas,
        totalElementos,
    };
}
