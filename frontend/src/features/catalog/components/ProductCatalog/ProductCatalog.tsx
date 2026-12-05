import { useMemo, useCallback, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryClient, queryKeys } from '@/lib';import { useAuth, useCart } from '@/app/providers';
import { useToast } from '@/stores';
import { Button, Pagination } from '@/components/ui';
import { SortSelector } from '@/components/ui/SortSelector/SortSelector';
import { ProductCard } from '../ProductCard/ProductCard';
import { ProductFilters } from '../ProductFilters/ProductFilters';
import { getCatalogo } from '../../api/catalogApi';
import { getMainProductImageUrl } from '../../lib/product-images';
import {
    extractFilterFacets,
    createDefaultFiltros,
    mergeFiltrosWithFacets,
} from '../../lib/filter-facets';
import {
    getPersistedSortParam,
    parseFiltrosFromParams,
    buildCatalogSearchParams,
    isFiltrosDefault,
    getPageParam,
    toCatalogApiSearchParams,
} from '../../lib/catalog-query-params';
import type {
    CatalogFiltros,
    CatalogProduct,
    CatalogSortOrder,
    SpecFacetOption,
} from '../../types';
import styles from './ProductCatalog.module.css';

export type ProductCatalogProps = {
    productosExternos?: CatalogProduct[] | null;
    facetsExternas?: Record<string, SpecFacetOption[]> | null;
    loadingExterno?: boolean;
    totalPaginasExterno?: number;
    totalElementosExterno?: number;
};

export const ProductCatalog = ({
    productosExternos = null,
    facetsExternas = null,
    loadingExterno = false,
    totalPaginasExterno,
    totalElementosExterno,
}: ProductCatalogProps) => {
    const { isAuthenticated, userRol } = useAuth();
    const isAdmin = userRol === 'ROLE_ADMIN';
    const { addToCart } = useCart();
    const { showSuccess, showError } = useToast();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const isExternal = productosExternos !== null;
    const apiQueryParams = useMemo(
        () => toCatalogApiSearchParams(searchParams),
        [searchParams]
    );

    const {
        data: serverData,
        isLoading: isInitialLoading,
        isFetching: isFetchingServer,
    } = useQuery(
        {
            queryKey: queryKeys.products.publicList(apiQueryParams.toString()),
            queryFn: () => getCatalogo(apiQueryParams),
            enabled: !isExternal,
            placeholderData: keepPreviousData,
        },
        queryClient
    );

    const sortSelectValue = useMemo(
        () => getPersistedSortParam(searchParams) ?? '',
        [searchParams]
    );
    const searchTerm = searchParams.get('search') || '';

    const productosAUsar = isExternal
        ? productosExternos
        : ((serverData?.content || []) as CatalogProduct[]);
    const serverFacets = isExternal
        ? (facetsExternas || undefined)
        : (serverData?.facets as Record<string, SpecFacetOption[]> | undefined);
    const initialLoadingAUsar = isExternal ? loadingExterno : isInitialLoading;
    const isFetchingAUsar = isExternal ? loadingExterno : isFetchingServer;

    const opciones = useMemo(
        () => extractFilterFacets(productosAUsar || [], serverFacets),
        [productosAUsar, serverFacets]
    );

    const defaultFiltros = useMemo(() => createDefaultFiltros(opciones), [opciones]);

    const filtrosActivos = useMemo(
        () => parseFiltrosFromParams(searchParams, opciones),
        [searchParams, opciones]
    );

    const filtrosParaUi = useMemo(
        () => mergeFiltrosWithFacets(filtrosActivos ?? defaultFiltros, opciones),
        [filtrosActivos, defaultFiltros, opciones]
    );

    const rawPage = useMemo(() => getPageParam(searchParams), [searchParams]);

    const handleFilterChange = useCallback(
        (nextFiltros: CatalogFiltros) => {
            const merged = mergeFiltrosWithFacets(nextFiltros, opciones);
            const forUrl = isFiltrosDefault(merged, opciones) ? null : merged;
            const params = buildCatalogSearchParams(searchParams, {
                filtros: forUrl,
                sort: getPersistedSortParam(searchParams),
                page: 1,
                opciones,
            });
            setSearchParams(params, { replace: false });
        },
        [searchParams, setSearchParams, opciones]
    );

    const handleSortChange = useCallback(
        (sort: CatalogSortOrder | '') => {
            const sortForUrl = sort === '' ? null : sort;
            const params = buildCatalogSearchParams(searchParams, {
                filtros: filtrosActivos,
                sort: sortForUrl,
                page: 1,
                opciones,
            });
            setSearchParams(params, { replace: false });
        },
        [searchParams, setSearchParams, filtrosActivos, opciones]
    );

    const handlePageChange = useCallback(
        (page: number) => {
            const params = buildCatalogSearchParams(searchParams, {
                filtros: filtrosActivos,
                sort: getPersistedSortParam(searchParams),
                page,
                opciones,
            });
            setSearchParams(params, { replace: false });
        },
        [searchParams, setSearchParams, filtrosActivos, opciones]
    );

    const handleAddProductToCart = async (productoId: number, nombre: string) => {
        if (!isAuthenticated) {
            navigate('/login');
            return;
        }

        const result = await addToCart(productoId, 1);
        if (result.success) {
            showSuccess(`${nombre} agregado al carrito`);
        } else {
            showError(result.error || 'No se pudo agregar el producto');
        }
    };

    const totalPaginas = isExternal
        ? (totalPaginasExterno ?? 1)
        : (serverData?.totalPages ?? 1);

    const totalConteo = isExternal
        ? (totalElementosExterno ?? productosAUsar.length)
        : (serverData?.totalElements ?? productosAUsar.length);

    const paginaActual = useMemo(
        () => Math.min(Math.max(1, rawPage), Math.max(1, totalPaginas)),
        [rawPage, totalPaginas]
    );

    useEffect(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }, [paginaActual]);

    if (initialLoadingAUsar) {
        return <p className="center-message">Cargando productos...</p>;
    }

    return (
        <section className={styles.catalog} aria-label="Catálogo de productos">
            <div className={styles.container}>
                <div className={styles.sidebar}>
                    <ProductFilters
                        productos={productosAUsar}
                        filtros={filtrosParaUi}
                        onFilterChange={handleFilterChange}
                    />
                </div>

                <div
                    className={styles.content}
                    style={{
                        opacity: isFetchingAUsar ? 0.6 : 1,
                        transition: 'opacity 0.2s ease',
                    }}
                >
                    <header className={styles.toolbar}>
                        <h2 className={styles.title}>
                            Productos ({totalConteo})
                            {isFetchingAUsar && (
                                <span style={{ fontSize: '0.85rem', color: '#888', marginLeft: '8px' }}>
                                    (Actualizando...)
                                </span>
                            )}
                        </h2>
                        <SortSelector sortOption={sortSelectValue} onChange={handleSortChange} />
                    </header>

                    {searchTerm.trim() && (
                        <div className={styles.searchHintRow}>
                            <p className={styles.searchHint}>
                                Resultados para: <strong>&ldquo;{searchTerm.trim()}&rdquo;</strong>
                            </p>
                            <Button
                                type="button"
                                variant='secondary'
                                onClick={() => {
                                    const nextParams = new URLSearchParams(searchParams);
                                    nextParams.delete('search');
                                    nextParams.delete('page');
                                    setSearchParams(nextParams);
                                }}
                                aria-label="Limpiar búsqueda"
                            >
                                Limpiar búsqueda
                            </Button>
                        </div>
                    )}

                    {productosAUsar.length === 0 ? (
                        <p className="center-message">No hay productos disponibles que coincidan con los filtros.</p>
                    ) : (
                        <>
                            <ul className={styles.productGrid}>
                                {productosAUsar.map((producto) => (
                                    <li key={producto.id} className={styles.productGridItem}>
                                        <ProductCard
                                            product={producto}
                                            imageSrc={getMainProductImageUrl(producto)}
                                            altText={producto.nombre}
                                            title={producto.nombre}
                                            description={producto.descripcion}
                                            price={producto.precioVenta}
                                            stock={producto.stock}
                                            actionLabel="Ver producto"
                                            onAction={() =>
                                                navigate(`/producto/${producto.slug || producto.id}`)
                                            }
                                            onAddToCart={
                                                isAdmin
                                                    ? undefined
                                                    : () =>
                                                handleAddProductToCart(producto.id, producto.nombre)
                                            }
                                            addLabel="Agregar"
                                        />
                                    </li>
                                ))}
                            </ul>

                            {totalPaginas > 1 && (
                                <Pagination
                                    currentPage={paginaActual}
                                    totalPages={totalPaginas}
                                    onPageChange={handlePageChange}
                                />
                            )}
                        </>
                    )}
                </div>
            </div>
        </section>
    );
};
