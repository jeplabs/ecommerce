import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCategorias } from '@/features/catalog';
import Breadcrumbs from '@/components/ui/Breadcrumbs/Breadcrumbs';
import { ProductCatalog } from '../ProductCatalog/ProductCatalog';
import { useProductosByCategory } from '../../hooks/useProductosByCategory';
import { buildCategoryBreadcrumbs } from '../../lib/category-tree';
import { PacksCategoryShowcase } from './PacksCategoryShowcase';
import styles from './CategoryProductsView.module.css';

const PACKS_CATEGORY_SLUG = 'packs-y-kits';

type PacksViewTab = 'packs' | 'kits';

export type CategoryProductsViewProps = {
    slugPath: string;
    segmentos: string[];
};

export function CategoryProductsView({ slugPath, segmentos }: CategoryProductsViewProps) {
    const [searchParams] = useSearchParams();
    const {
        productos,
        facets,
        loading,
        error,
        paginaActual,
        totalPaginas,
        totalElementos,
    } = useProductosByCategory(slugPath, searchParams);
    const { arbolCategorias } = useCategorias();

    const lastSegment = segmentos[segmentos.length - 1]?.toLowerCase();
    const isPacksCategory = lastSegment === PACKS_CATEGORY_SLUG;

    const [activeTab, setActiveTab] = useState<PacksViewTab>('packs');
    const [packsCount, setPacksCount] = useState<number | null>(null);

    useEffect(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }, [paginaActual]);

    const { breadcrumbs, categoriaActual } = buildCategoryBreadcrumbs(
        arbolCategorias,
        segmentos
    );
    const nombreCategoria = categoriaActual
        ? categoriaActual.nombre
        : segmentos.length === 0
          ? 'Categorías'
          : 'Categoría';

    const hasFactoryKits = !error && (loading || productos.length > 0);
    const kitsCount = totalElementos || productos.length;

    if (error && !isPacksCategory) {
        return (
            <div className={styles.container}>
                <p>Error al cargar los productos: {error}</p>
            </div>
        );
    }

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h1>{nombreCategoria || 'Categoría'}</h1>
                <Breadcrumbs items={breadcrumbs} className={styles.breadcrumbsSlot} />

                {isPacksCategory && hasFactoryKits && (
                    <div
                        className={styles.segmentedControl}
                        role="tablist"
                        aria-label="Tipo de combos"
                    >
                        <button
                            type="button"
                            role="tab"
                            id="tab-packs-promocionales"
                            aria-selected={activeTab === 'packs'}
                            aria-controls="panel-packs-promocionales"
                            className={`${styles.segmentBtn} ${activeTab === 'packs' ? styles.segmentBtnActive : ''}`}
                            onClick={() => setActiveTab('packs')}
                        >
                            <span>Packs promocionales</span>
                            {packsCount !== null && (
                                <span className={styles.segmentCount}>{packsCount}</span>
                            )}
                        </button>
                        <button
                            type="button"
                            role="tab"
                            id="tab-kits-fabrica"
                            aria-selected={activeTab === 'kits'}
                            aria-controls="panel-kits-fabrica"
                            className={`${styles.segmentBtn} ${activeTab === 'kits' ? styles.segmentBtnActive : ''}`}
                            onClick={() => setActiveTab('kits')}
                        >
                            <span>Kits de fábrica</span>
                            {!loading && kitsCount > 0 && (
                                <span className={styles.segmentCount}>{kitsCount}</span>
                            )}
                        </button>
                    </div>
                )}
            </div>

            {isPacksCategory ? (
                activeTab === 'packs' || !hasFactoryKits ? (
                    <div
                        id="panel-packs-promocionales"
                        role="tabpanel"
                        aria-labelledby={hasFactoryKits ? 'tab-packs-promocionales' : undefined}
                    >
                        <PacksCategoryShowcase onTotalPacksChange={setPacksCount} />
                    </div>
                ) : (
                    <div
                        id="panel-kits-fabrica"
                        role="tabpanel"
                        aria-labelledby="tab-kits-fabrica"
                    >
                        <ProductCatalog
                            productosExternos={productos}
                            facetsExternas={facets}
                            loadingExterno={loading}
                            totalPaginasExterno={totalPaginas}
                            totalElementosExterno={totalElementos}
                        />
                    </div>
                )
            ) : (
                <ProductCatalog
                    productosExternos={productos}
                    facetsExternas={facets}
                    loadingExterno={loading}
                    totalPaginasExterno={totalPaginas}
                    totalElementosExterno={totalElementos}
                />
            )}
        </div>
    );
}

export default CategoryProductsView;
