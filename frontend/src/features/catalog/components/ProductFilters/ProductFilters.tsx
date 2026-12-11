import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import {
    extractFilterFacets,
    countActiveFilters,
    mergeFiltrosWithFacets,
} from '../../lib/filter-facets';
import { useProductFilterForm } from '../../hooks/useProductFilterForm';
import type { CatalogFilterOpciones, CatalogFiltros, CatalogProduct } from '../../types';
import ProductFiltersPanel from './ProductFiltersPanel';
import styles from './ProductFilters.module.css';

function buildFacetSections(opciones: CatalogFilterOpciones) {
    return (opciones.facetKeys || []).map((key) => ({
        key,
        options: opciones.specFacets[key] || [],
    }));
}

export type ProductFiltersProps = {
    productos: CatalogProduct[];
    filtros: CatalogFiltros;
    onFilterChange: (next: CatalogFiltros) => void;
};

/**
 * Filtros de catálogo / categoría: facetas dinámicas desde specs de los productos visibles.
 */
export function ProductFilters({ productos, filtros, onFilterChange }: ProductFiltersProps) {
    const opciones = useMemo(() => extractFilterFacets(productos), [productos]);
    const facetSections = useMemo(() => buildFacetSections(opciones), [opciones]);

    const filtrosMerged = useMemo(
        () => mergeFiltrosWithFacets(filtros, opciones),
        [filtros, opciones]
    );

    const {
        isDrawerOpen,
        openDrawer,
        closeDrawer,
        draftFiltros,
        toggleSpec,
        setPrice,
        toggleEnPromocion,
        clearFiltros,
        applyDraft,
    } = useProductFilterForm({ filtros: filtrosMerged, opciones, onFilterChange });

    const activeCount = countActiveFilters(filtrosMerged, opciones);

    const desktopHandlers = {
        onSpecToggle: (key: string, value: string) => toggleSpec(key, value, { draft: false }),
        onPriceChange: (name: 'precioMin' | 'precioMax', value: string) =>
            setPrice(name, value, { draft: false }),
        onTogglePromocion: () => toggleEnPromocion({ draft: false }),
        onClear: () => clearFiltros({ draft: false }),
    };

    const mobileHandlers = {
        onSpecToggle: (key: string, value: string) => toggleSpec(key, value, { draft: true }),
        onPriceChange: (name: 'precioMin' | 'precioMax', value: string) =>
            setPrice(name, value, { draft: true }),
        onTogglePromocion: () => toggleEnPromocion({ draft: true }),
        onClear: () => clearFiltros({ draft: true }),
    };

    const panelProps = {
        facetSections,
        precioMinBound: opciones.precioMin,
        precioMaxBound: opciones.precioMax,
    };

    return (
        <>
            {/* Panel lateral desktop (oculto en móvil vía CSS) */}
            <aside className={styles.filters} aria-label="Filtros de productos">
                <ProductFiltersPanel
                    {...panelProps}
                    filtros={filtrosMerged}
                    {...desktopHandlers}
                    idPrefix="filter-desktop"
                />
            </aside>

            {/* Portal móvil montado en document.body para evitar que display:none del sidebar oculte el botón o modal */}
            {typeof document !== 'undefined' &&
                createPortal(
                    <>
                        <button
                            type="button"
                            className={styles.fab}
                            onClick={openDrawer}
                            aria-expanded={isDrawerOpen}
                            aria-controls="product-filters-drawer"
                            aria-label="Abrir panel de filtros"
                        >
                            <svg className={styles.fabIcon} viewBox="0 0 24 24" aria-hidden="true">
                                <line x1="4" y1="21" x2="4" y2="14" />
                                <line x1="4" y1="10" x2="4" y2="3" />
                                <line x1="12" y1="21" x2="12" y2="12" />
                                <line x1="12" y1="8" x2="12" y2="3" />
                                <line x1="20" y1="21" x2="20" y2="16" />
                                <line x1="20" y1="12" x2="20" y2="3" />
                                <line x1="1" y1="14" x2="7" y2="14" />
                                <line x1="9" y1="8" x2="15" y2="8" />
                                <line x1="17" y1="16" x2="23" y2="16" />
                            </svg>
                            Filtros
                            {activeCount > 0 && (
                                <span
                                    className={styles.fabBadge}
                                    aria-label={`${activeCount} filtros activos`}
                                >
                                    {activeCount}
                                </span>
                            )}
                        </button>

                        <button
                            type="button"
                            className={clsx(styles.overlay, isDrawerOpen && styles.overlayOpen)}
                            aria-label="Cerrar filtros"
                            onClick={closeDrawer}
                            tabIndex={isDrawerOpen ? 0 : -1}
                        />

                        <div
                            id="product-filters-drawer"
                            className={clsx(styles.drawer, isDrawerOpen && styles.drawerOpen)}
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="product-filters-drawer-title"
                            aria-hidden={!isDrawerOpen}
                        >
                            <header className={styles.drawerHeader}>
                                <h2 id="product-filters-drawer-title">Filtrar productos</h2>
                                <button
                                    type="button"
                                    className={styles.drawerClose}
                                    onClick={closeDrawer}
                                    aria-label="Cerrar panel de filtros"
                                >
                                    ×
                                </button>
                            </header>

                            <div className={styles.drawerBody}>
                                <ProductFiltersPanel
                                    {...panelProps}
                                    filtros={draftFiltros}
                                    {...mobileHandlers}
                                    showClear={false}
                                    idPrefix="filter-mobile"
                                />
                            </div>

                            <footer className={styles.drawerFooter}>
                                <button type="button" className={styles.apply} onClick={applyDraft}>
                                    Ver resultados
                                </button>
                                <button
                                    type="button"
                                    className={styles.clearFull}
                                    onClick={() => clearFiltros({ draft: true })}
                                >
                                    Limpiar filtros
                                </button>
                            </footer>
                        </div>
                    </>,
                    document.body
                )}
        </>
    );
}

export { default as ProductFiltersPanel } from './ProductFiltersPanel';
