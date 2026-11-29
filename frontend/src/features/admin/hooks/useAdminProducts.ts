import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { productsAdminApi, type ProductMutationResult } from '@/features/catalog';
import { ApiError, getAccessToken, queryClient, queryKeys, redirectUnauthorized } from '@/lib';
import type { AdminProductSort, AdminProductStatusFilter, UseAdminProductsResult } from '../types';

const DEFAULT_PAGE_SIZE = 24;
const DEFAULT_SORT = 'nombre,asc';
const SEARCH_DEBOUNCE_MS = 250;

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error al cargar productos';
}

function parseCategoriaIdParam(raw: string | null): number | '' {
    if (!raw) return '';
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : '';
}

const hasToken = () => Boolean(getAccessToken());

/**
 * Listado paginado de productos en servidor (/api/productos/admin) gestionado con TanStack Query,
 * con filtros por búsqueda (nombre/SKU), categoría y estado.
 */
export function useAdminProducts(initialPageSize = DEFAULT_PAGE_SIZE): UseAdminProductsResult {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const urlCategoriaParam = searchParams.get('categoriaId');
    const tokenPresent = hasToken();

    const [page, setPageState] = useState(1);
    const [pageSize, setPageSizeState] = useState(initialPageSize);

    const [searchQuery, setSearchQueryState] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [categoriaId, setCategoriaIdState] = useState<number | ''>(() =>
        parseCategoriaIdParam(urlCategoriaParam)
    );
    const [estadoFiltro, setEstadoFiltroState] = useState<AdminProductStatusFilter>('');
    const [sort, setSortState] = useState<AdminProductSort | string>(DEFAULT_SORT);

    useEffect(() => {
        if (!tokenPresent) navigate('/login', { replace: true });
    }, [tokenPresent, navigate]);

    useEffect(() => {
        const parsed = parseCategoriaIdParam(urlCategoriaParam);
        if (parsed !== '') {
            setCategoriaIdState(parsed);
            setPageState(1);
        }
    }, [urlCategoriaParam]);

    useEffect(() => {
        const trimmed = searchQuery.trim();
        if (!trimmed) {
            setDebouncedSearch('');
            return;
        }
        const timer = window.setTimeout(() => setDebouncedSearch(trimmed), SEARCH_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [searchQuery]);

    const params = {
        nombre: debouncedSearch || undefined,
        categoriaId: categoriaId === '' ? undefined : categoriaId,
        estado: estadoFiltro || undefined,
        page: Math.max(0, page - 1),
        size: pageSize,
        sort: sort || undefined,
    };

    const query = useQuery(
        {
            queryKey: queryKeys.products.adminList(params),
            queryFn: async () => {
                try {
                    return await productsAdminApi.getAdminPage(params);
                } catch (err) {
                    if (err instanceof ApiError) redirectUnauthorized(err.status, navigate);
                    console.error('Error al cargar productos admin:', err);
                    throw err;
                }
            },
            enabled: tokenPresent,
            placeholderData: keepPreviousData,
        },
        queryClient
    );

    const deleteMutation = useMutation(
        {
            mutationFn: (id: number) => productsAdminApi.deleteProduct(id),
            onSuccess: async () => {
                await queryClient.invalidateQueries({ queryKey: queryKeys.products.all });
            },
        },
        queryClient
    );

    const productos = query.error ? [] : (query.data?.content ?? []);
    const totalElements = query.error ? 0 : (query.data?.totalElements ?? 0);
    const totalPages = query.error ? 1 : Math.max(1, query.data?.totalPages ?? 1);

    useEffect(() => {
        if (query.data && page > totalPages) setPageState(totalPages);
    }, [query.data, page, totalPages]);

    const setSearchQuery = useCallback((value: string) => {
        setSearchQueryState(value);
        setPageState(1);
    }, []);

    const setCategoriaId = useCallback((value: number | '') => {
        setCategoriaIdState(value);
        setPageState(1);
    }, []);

    const setEstadoFiltro = useCallback((value: AdminProductStatusFilter) => {
        setEstadoFiltroState(value);
        setPageState(1);
    }, []);

    const setSort = useCallback((value: AdminProductSort | string) => {
        setSortState(value);
        setPageState(1);
    }, []);

    const setPageSize = useCallback((size: number) => {
        setPageSizeState(size);
        setPageState(1);
    }, []);

    const setPage = useCallback(
        (nextPage: number) => {
            setPageState(Math.min(Math.max(1, nextPage), Math.max(1, totalPages)));
        },
        [totalPages]
    );

    const hasActiveFilters =
        searchQuery.trim() !== '' ||
        categoriaId !== '' ||
        estadoFiltro !== '' ||
        sort !== DEFAULT_SORT;

    const clearFilters = useCallback(() => {
        setSearchQueryState('');
        setDebouncedSearch('');
        setCategoriaIdState('');
        setEstadoFiltroState('');
        setSortState(DEFAULT_SORT);
        setPageState(1);
    }, []);

    const { refetch: queryRefetch } = query;
    const refetch = useCallback(async () => {
        await queryRefetch();
    }, [queryRefetch]);

    const deleteProduct = useCallback(
        async (id: number): Promise<ProductMutationResult> => {
            try {
                await deleteMutation.mutateAsync(id);
                return { success: true };
            } catch (err) {
                return { success: false, message: toErrorMessage(err) };
            }
        },
        [deleteMutation]
    );

    return {
        productos,
        loading:
            query.isFetching && (query.isPlaceholderData || !query.data)
                ? true
                : query.isLoading,
        error: query.error ? toErrorMessage(query.error) : null,
        page,
        pageSize,
        totalPages,
        totalElements,
        sort,
        setSort,
        searchQuery,
        setSearchQuery,
        categoriaId,
        setCategoriaId,
        estadoFiltro,
        setEstadoFiltro,
        setPage,
        setPageSize,
        hasActiveFilters,
        clearFilters,
        refetch,
        deleteProduct,
    };
}
