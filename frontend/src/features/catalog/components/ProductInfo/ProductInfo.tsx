import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';import { useAuth } from '@/app/providers';
import { useToast } from '@/stores';
import type { ProductApi } from '../../types';
import type { CartActionResult } from '@/features/cart';
import { Button } from '@/components/ui/Button';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { FavoriteButton } from '@/features/favorites/components/FavoriteButton/FavoriteButton';
import styles from './ProductInfo.module.css';

export type ProductInfoProps = {
    producto: ProductApi;
    precioFormateado: string;
    onAddToCart: (productId: number, quantity?: number) => Promise<CartActionResult>;
};

export function ProductInfo({ producto, precioFormateado, onAddToCart }: ProductInfoProps) {
    const disponible = producto.stock > 0;
    const [cantidad, setCantidad] = useState(1);
    const [agregando, setAgregando] = useState(false);
    const { isAuthenticated, userRol } = useAuth();
    const isAdmin = userRol === 'ROLE_ADMIN';
    const { showSuccess, showError } = useToast();
    const navigate = useNavigate();

    useEffect(() => {
        setCantidad((prev) => {
            if (producto.stock <= 0) return 1;
            return Math.min(prev, producto.stock);
        });
    }, [producto.stock]);

    const handleAddToCart = async () => {
        if (!isAuthenticated) {
            navigate('/login');
            return;
        }

        setAgregando(true);
        try {
            const resultado = await onAddToCart(producto.id, cantidad);
            if (resultado?.success) {
                showSuccess(`${producto.nombre} agregado al carrito`);
                setCantidad(1);
            } else {
                showError(resultado?.error || 'No se pudo agregar el producto');
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Error al agregar al carrito';
            showError(message);
        } finally {
            setAgregando(false);
        }
    };

    return (
        <div className={styles.info}>
            <h1 className={styles.title}>{producto.nombre}</h1>

            <div className={styles.meta}>
                <div className={styles.metaBadges}>
                    <span className={clsx(styles.metaBadge, styles.skuBadge)}>SKU: {producto.sku}</span>
                    <span className={clsx(styles.metaBadge, disponible ? styles.stockIn : styles.stockOut)}>
                        {disponible
                            ? `✓ Disponible · ${producto.stock} en stock`
                            : '✕ Sin stock'}
                    </span>
                </div>
            </div>

            {producto.tienePromocion && producto.precioConDescuento != null ? (
                <div className={styles.price}>
                    {producto.promocionNombre && (
                        <span className={styles.metaBadge} style={{ marginBottom: '0.4rem', display: 'inline-block' }}>
                            {producto.promocionNombre}
                        </span>
                    )}
                    <PriceDisplay
                        precioNormal={producto.precioVenta}
                        tienePromocion={true}
                        precioConDescuento={producto.precioConDescuento}
                        porcentajeDescuento={producto.porcentajeDescuento}
                        montoDescuento={producto.montoDescuento}
                        size="lg"
                    />
                </div>
            ) : (
                <div className={styles.price}>{precioFormateado}</div>
            )}

            <div className={styles.shortDesc}>
                <h2 className={styles.specsTitle}>Características Técnicas: </h2>
                {producto.specs && (
                    <ul className={styles.specsList}>
                        {Object.entries(producto.specs).map(([key, value]) => (
                            <li key={key}>
                                <span>- {key}: </span>
                                <span>{String(value)}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {isAdmin ? (
                <div className={styles.actions}>
                    <Button
                        type="button"
                        variant="primary"
                        className={styles.addBtn}
                        onClick={() => navigate(`/admin/products/edit/${producto.id}`)}
                    >
                        Editar producto en panel Admin
                    </Button>
                </div>
            ) : (
                <div className={styles.actions}>
                    <div className={styles.quantitySelector}>
                        <button
                            type="button"
                            className={styles.qtyBtn}
                            onClick={() => setCantidad(Math.max(1, cantidad - 1))}
                            disabled={!disponible || agregando}
                            aria-label="Disminuir cantidad"
                        >
                            −
                        </button>
                        <span className={styles.qtyDisplay}>{cantidad}</span>
                        <button
                            type="button"
                            className={styles.qtyBtn}
                            onClick={() => setCantidad(Math.min(producto.stock, cantidad + 1))}
                            disabled={!disponible || agregando || cantidad >= producto.stock}
                            aria-label="Aumentar cantidad"
                        >
                            +
                        </button>
                    </div>

                    <Button
                        type="button"
                        variant="primary"
                        className={styles.addBtn}
                        disabled={!disponible || agregando}
                        onClick={handleAddToCart}
                    >
                        {agregando ? 'Agregando...' : disponible ? 'Añadir al Carrito' : 'Sin Stock'}
                    </Button>
                    <FavoriteButton
                        product={producto}
                        className={styles.favBtn}
                        activeClassName={styles.favBtnActive}
                    />
                </div>
            )}

            <div className={styles.trust}>
                <div className={styles.trustItem}>
                    <span className="material-symbols-outlined">local_shipping</span>
                    <span>Envío Seguro</span>
                </div>
                <div className={styles.trustItem}>
                    <span className="material-symbols-outlined">security</span>
                    <span>Compra Protegida</span>
                </div>
            </div>
        </div>
    );
}

export default ProductInfo;
