import { useNavigate, Link } from 'react-router-dom';
import { useProducts } from '@/features/catalog';
import { useFavorites } from '@/features/favorites';
import { useToast } from '@/stores';
import { Button } from '@/components/ui/Button';
import { Pagination, PriceDisplay } from '@/components/ui';
import { ProductImage } from '@/components/ui/ProductImage';
import { getMainProductImageUrl } from '@/features/catalog';
import styles from './FavoritesList.module.css';

export function FavoritesList() {
    const navigate = useNavigate();
    const {
        favorites,
        removeFavorite,
        page,
        setPage,
        totalPages,
        totalElements,
    } = useFavorites();
    const { productos } = useProducts();
    const { showError } = useToast();

    const handleRemove = async (productId: number, nombre: string) => {
        try {
            await removeFavorite(productId);
            showError(`${nombre} eliminado de favoritos`);
        } catch (error) {
            const message =
                error instanceof Error ? error.message : 'No se pudo eliminar el favorito';
            showError(message);
        }
    };

    return (
        <section className={styles.root} aria-label="Productos favoritos">
            <div className={styles.header}>
                <h2>Mis favoritos</h2>
                <p>
                    Productos que guardaste para revisar más tarde
                    {totalElements > 0 && ` (${totalElements})`}
                </p>
            </div>

            {favorites.length === 0 ? (
                <div className={styles.empty}>
                    <p>Aún no tienes favoritos.</p>
                    <p>Usa el corazón en la ficha de un producto para guardarlo aquí.</p>
                </div>
            ) : (
                <>
                    <ul className={styles.list}>
                        {favorites.map((item) => {
                            const liveProduct = productos.find((p) => p.id === item.productId);
                            const imageSrc = liveProduct ? getMainProductImageUrl(liveProduct) : item.imagenUrl;

                            return (
                                <li key={item.productId} className={styles.item}>
                                    <div className={styles.thumbWrap}>
                                        <Link to={`/producto/${item.slug}`} className={styles.itemLink}>
                                            <ProductImage
                                                src={imageSrc ?? undefined}
                                                alt={item.nombre}
                                                className={styles.thumb}
                                                loading="lazy"
                                            />
                                        </Link>
                                    </div>

                                    <div className={styles.info}>
                                        <Link to={`/producto/${item.slug}`} className={styles.itemLink}>
                                            <h3 className={styles.name}>{item.nombre}</h3>
                                        </Link>
                                        <PriceDisplay
                                            precioNormal={item.precioVenta}
                                            tienePromocion={item.tienePromocion}
                                            precioConDescuento={item.precioConDescuento}
                                            porcentajeDescuento={item.porcentajeDescuento}
                                            montoDescuento={item.montoDescuento}
                                            size="sm"
                                            className={styles.price}
                                        />
                                    </div>

                                    <div className={styles.actions}>
                                        <Button
                                            type="button"
                                            variant="primary"
                                            className={styles.viewBtn}
                                            onClick={() =>
                                                navigate(`/producto/${item.slug || item.productId}`)
                                            }
                                        >
                                            Ver producto
                                        </Button>
                                        <button
                                            type="button"
                                            className={styles.removeBtn}
                                            onClick={() => handleRemove(item.productId, item.nombre)}
                                        >
                                            Quitar
                                        </button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                    {totalPages > 1 && (
                        <div className={styles.pagination}>
                            <Pagination
                                currentPage={page}
                                totalPages={totalPages}
                                onPageChange={setPage}
                            />
                        </div>
                    )}
                </>
            )}
        </section>
    );
}

export default FavoritesList;

