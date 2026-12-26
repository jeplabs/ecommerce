import { useAuth, useCart } from '@/app/providers';
import { useToast } from '@/stores';
import { Button } from '@/components/ui/Button';
import buttonStyles from '@/components/ui/Button/Button.module.css';
import { ProductImage } from '@/components/ui/ProductImage';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import clsx from 'clsx';
import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import styles from './CartDrawer.module.css';

import CartExpirationBanner from '../CartExpirationBanner/CartExpirationBanner';
import FreeShippingProgress from '../FreeShippingProgress/FreeShippingProgress';
import CartCouponSection from '../CartCouponSection/CartCouponSection';
import { formatCurrency } from '@/utils/format';

type CartDrawerProps = {
    isOpen: boolean;
    onClose: () => void;
};

export default function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
    const { isAuthenticated } = useAuth();
    const { showSuccess, showError } = useToast();
    const navigate = useNavigate();

    const {
        items,
        cartTotal,
        descuentoCatalogo = 0,
        descuentoPacks = 0,
        descuentoCupon = 0,
        beneficioAplicado = null,
        tieneEnvioGratisPromocional = false,
        motivoEnvioGratis = null,
        montoFaltanteEnvioGratis = null,
        isEmpty,
        loading,
        couponLoading = false,
        updateQuantity,
        removeFromCart,
        applyCoupon,
        removeCoupon,
    } = useCart();

    const totalAhorro = descuentoCatalogo + descuentoPacks + descuentoCupon;

    const [shouldRender, setShouldRender] = useState(isOpen);
    const [isVisible, setIsVisible] = useState(isOpen);

    useEffect(() => {
        if (isOpen) {
            setShouldRender(true);

            const timer = setTimeout(() => {
                setIsVisible(true);
            }, 20);

            return () => clearTimeout(timer);
        }

        setIsVisible(false);

        const timer = setTimeout(() => {
            setShouldRender(false);
            onClose();
        }, 300);

        return () => clearTimeout(timer);
    }, [isOpen, onClose]);

    const handleClose = () => {
        onClose();
    };

    const handleCheckout = () => {
        handleClose();
        if (!isAuthenticated) {
            navigate('/login', { state: { from: '/checkout' } });
        } else {
            navigate('/checkout');
        }
    };

    const handleRemove = async (itemId: number) => {
        const result = await removeFromCart(itemId);
        if (result.success) {
            showError('Producto eliminado del carrito');
        } else {
            showError(result.error || 'Error al eliminar producto');
        }
    };

    const handleUpdateQuantity = async (itemId: number, quantity: number) => {
        const result = await updateQuantity(itemId, quantity);
        if (!result.success) {
            showError(result.error || 'Error al actualizar cantidad');
        }
    };

    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isOpen) onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen]);

    if (!shouldRender) return null;

    return (
        <div className={styles.shell}>
            <div
                className={clsx(styles.overlay, isVisible && styles.overlayActive)}
                onClick={handleClose}
            />

            <div
                className={clsx(styles.drawer, isVisible && styles.drawerActive)}
                role="dialog"
                aria-modal="true"
                aria-labelledby="cart-drawer-title"
            >
                <div className={styles.header}>
                    <h2 id="cart-drawer-title">Tu Carrito</h2>
                    <button
                        type="button"
                        className={styles.closeBtn}
                        onClick={handleClose}
                        aria-label="Cerrar carrito"
                    >
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </div>

                <div className={styles.body}>
                    <CartExpirationBanner />
                    {!isEmpty && (
                        <FreeShippingProgress
                            cartTotal={cartTotal}
                            tieneEnvioGratisPromocional={tieneEnvioGratisPromocional}
                            motivoEnvioGratis={motivoEnvioGratis}
                            montoFaltanteEnvioGratis={montoFaltanteEnvioGratis}
                            compact
                        />
                    )}
                    {isEmpty ? (
                        <div className={styles.emptyState}>
                            <span className={clsx('material-symbols-outlined', styles.emptyIcon)}>
                                shopping_cart
                            </span>
                            <p>Tu carrito está vacío</p>
                            <Link
                                to="/catalogo"
                                className={clsx(
                                    buttonStyles.button,
                                    buttonStyles.outlinePrimary,
                                    styles.browseLink
                                )}
                                onClick={handleClose}
                            >
                                Ver productos
                            </Link>
                        </div>
                    ) : (
                        <ul className={styles.itemsList}>
                            {items.map((item) => (
                                <li key={item.id} className={styles.item}>
                                    <div className={styles.itemThumbContainer}>
                                        <Link to={`/producto/${item.slug}`} className={styles.itemLink} onClick={handleClose}>
                                            <ProductImage
                                                src={item.imageUrl}
                                                alt={item.altText || item.name}
                                                className={styles.itemThumb}
                                            />
                                        </Link>
                                        <Link to={`/producto/${item.slug}`} className={styles.itemLink} onClick={handleClose}>
                                            <h3 className={styles.itemName}>{item.name}</h3>
                                        </Link>
                                    </div>
                                    <div className={styles.itemControls}>
                                        <div className={styles.itemActions}>
                                            <button
                                                type="button"
                                                className={styles.qtyBtn}
                                                onClick={() =>
                                                    handleUpdateQuantity(item.id, item.quantity - 1)
                                                }
                                                disabled={loading}
                                                aria-label={`Disminuir cantidad de ${item.name}`}
                                            >
                                                −
                                            </button>
                                            <span className={styles.qty}>{item.quantity}</span>
                                            <button
                                                type="button"
                                                className={styles.qtyBtn}
                                                onClick={() =>
                                                    handleUpdateQuantity(item.id, item.quantity + 1)
                                                }
                                                disabled={loading}
                                                aria-label={`Aumentar cantidad de ${item.name}`}
                                            >
                                                +
                                            </button>
                                        </div>
                                        <button
                                            type="button"
                                            className={styles.removeBtn}
                                            onClick={() => handleRemove(item.id)}
                                            disabled={loading}
                                            title={`Eliminar ${item.name} del carrito`}
                                            aria-label={`Eliminar ${item.name} del carrito`}
                                        >
                                            <span className="material-symbols-outlined">delete</span>
                                        </button>
                                    </div>
                                    <div className={styles.itemQuantityAndPrice}>
                                        {item.tienePromocion && item.precioOriginal != null ? (
                                            <PriceDisplay
                                                precioNormal={item.precioOriginal}
                                                tienePromocion={true}
                                                precioConDescuento={item.price}
                                                porcentajeDescuento={item.porcentajeDescuento}
                                                montoDescuento={item.montoDescuentoUnitario}
                                                size="sm"
                                            />
                                        ) : (
                                            <p className={styles.itemMeta}>
                                                {item.quantity} x {formatCurrency(item.price)}
                                            </p>
                                        )}
                                        <p className={styles.itemSubtotal}>
                                            Subtotal: {formatCurrency(item.price * item.quantity)}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {!isEmpty && (
                    <div className={styles.footer}>
                        {applyCoupon && removeCoupon && (
                            <CartCouponSection
                                beneficioAplicado={beneficioAplicado}
                                descuentoCupon={descuentoCupon}
                                loading={loading || couponLoading}
                                onApplyCoupon={applyCoupon}
                                onRemoveCoupon={removeCoupon}
                                onSuccessMessage={showSuccess}
                                onErrorMessage={showError}
                                compact
                            />
                        )}
                        {totalAhorro > 0 && (
                            <div className={styles.savingsRow}>
                                <span className={styles.savingsValue}>
                                    Ahorras {formatCurrency(totalAhorro)}
                                </span>
                            </div>
                        )}
                        <div className={styles.total}>
                            <span>Total</span>
                            <span className={styles.totalAmount}>
                                {formatCurrency(cartTotal)}
                            </span>
                        </div>

                        <div className={styles.actions}>
                            <Link
                                to="/cart"
                                className={clsx(buttonStyles.button, buttonStyles.secondary)}
                                onClick={handleClose}
                            >
                                Ver carrito completo
                            </Link>
                            <Button
                                variant="primary"
                                fullWidth
                                onClick={handleCheckout}
                                disabled={loading}
                            >
                                {isAuthenticated
                                    ? 'Proceder al Pago'
                                    : 'Iniciar Sesión para Comprar'}
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
