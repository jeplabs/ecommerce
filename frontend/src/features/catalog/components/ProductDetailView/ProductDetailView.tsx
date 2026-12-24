import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth, useCart } from '@/app/providers';
import { useToast } from '@/stores';
import { useCategorias } from '@/features/catalog';
import { PacksSection, useProductPacks, type PackApi } from '@/features/promotions';
import Breadcrumbs from '@/components/ui/Breadcrumbs/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/utils/format';
import type { CategoryBreadcrumbItem } from '../../types';
import { useProductDetail } from '../../hooks/useProductDetail';
import { findCategoryPathInTree } from '../../lib/category-tree';
import { ProductGallery } from '../ProductGallery/ProductGallery';
import { ProductInfo } from '../ProductInfo/ProductInfo';
import { ProductTabs } from '../ProductTabs/ProductTabs';
import styles from './ProductDetailView.module.css';

export type ProductDetailViewProps = {
    slug: string;
    onBackHome: () => void;
};

export function ProductDetailView({ slug, onBackHome }: ProductDetailViewProps) {
    const { isAuthenticated, userRol } = useAuth();
    const { arbolCategorias } = useCategorias();
    const { addToCart, addPackToCart } = useCart();
    const { showSuccess, showError } = useToast();
    const navigate = useNavigate();
    const location = useLocation();
    const { producto, loading } = useProductDetail(slug);
    const { packs: productPacks } = useProductPacks(producto?.id);

    const isAdmin = userRol === 'ROLE_ADMIN';

    const handleAddPack = async (pack: PackApi) => {
        if (!isAuthenticated) {
            navigate('/login', { state: { from: location.pathname } });
            return;
        }
        const result = await addPackToCart(pack.id, 1);
        if (result.success) {
            showSuccess(`${pack.nombre} agregado al carrito`);
        } else {
            showError(result.error || 'No se pudo agregar el pack al carrito');
        }
    };

    if (loading && !producto) {
        return <div className={styles.loadingContainer}>Cargando producto...</div>;
    }

    if (!producto) {
        return (
            <div className={styles.errorContainer}>
                <h2>Producto no encontrado</h2>
                <Button type="button" variant="primary" onClick={onBackHome}>
                    Volver al inicio
                </Button>
            </div>
        );
    }

    const breadcrumbs: CategoryBreadcrumbItem[] = [
        { label: 'Inicio', path: '/' },
        { label: 'Catálogo', path: '/catalogo' },
    ];

    const categoriaProducto =
        producto.categorias && producto.categorias.length > 0
            ? producto.categorias[producto.categorias.length - 1]
            : null;

    if (categoriaProducto && arbolCategorias) {
        const rutaCompleta = findCategoryPathInTree(
            arbolCategorias,
            categoriaProducto.id || categoriaProducto.slug
        );

        if (rutaCompleta) {
            rutaCompleta.forEach((cat, index) => {
                const pathSegmentos = rutaCompleta
                    .slice(0, index + 1)
                    .map((c) => c.slug || c.id);
                breadcrumbs.push({
                    label: cat.nombre,
                    path: `/categoria/${pathSegmentos.join('/')}`,
                });
            });
        } else {
            producto.categorias.forEach((cat) => {
                breadcrumbs.push({
                    label: cat.nombre,
                    path: `/categoria/${cat.slug || cat.id}`,
                });
            });
        }
    }

    breadcrumbs.push({ label: producto.nombre, path: null });

    const precioFormateado = formatCurrency(producto.precioVenta);

    return (
        <div className={styles.container}>
            <Breadcrumbs items={breadcrumbs} />
            <div className={styles.mainGrid}>
                <ProductGallery key={producto.id} producto={producto} />
                <ProductInfo
                    producto={producto}
                    precioFormateado={precioFormateado}
                    onAddToCart={addToCart}
                />
            </div>
            <PacksSection
                title="Ahorra comprando en Pack"
                subtitle="Lleva este producto junto a sus complementos con descuento automático."
                packs={productPacks}
                onAddPack={isAdmin ? undefined : handleAddPack}
                layout="horizontal"
                embedded
            />
            <ProductTabs producto={producto} />
        </div>
    );
}

export default ProductDetailView;
