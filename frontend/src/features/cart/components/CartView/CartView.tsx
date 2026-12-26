import { useCart } from '@/app/providers';
import { useToast } from '@/stores';
import { Button } from '@/components/ui/Button';
import buttonStyles from '@/components/ui/Button/Button.module.css';
import { ProductImage } from '@/components/ui/ProductImage';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import clsx from 'clsx';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import styles from './CartView.module.css';

import CartExpirationBanner from '../CartExpirationBanner/CartExpirationBanner';
import FreeShippingProgress from '../FreeShippingProgress/FreeShippingProgress';
import CartCouponSection from '../CartCouponSection/CartCouponSection';
import { formatCurrency } from '@/utils/format';

type CartViewProps = {
    onProceedToCheckout: () => void;
};

export default function CartView({ onProceedToCheckout }: CartViewProps) {
    const {
        items,
        cartTotal,
        subtotalSinDescuentos = cartTotal,
        descuentoCatalogo = 0,
        descuentoPacks = 0,
        packsAplicados = [],
        beneficioAplicado = null,
        descuentoCupon = 0,
        tieneEnvioGratisPromocional = false,
        motivoEnvioGratis = null,
        montoFaltanteEnvioGratis = null,
        loading,
        couponLoading = false,
        updateQuantity,
        removeFromCart,
        clearCart,
        applyCoupon,
        removeCoupon,
        isEmpty,
    } = useCart();
    const { showSuccess, showError } = useToast();

    const handleQuantityChange = async (itemId: number, quantity: number) => {
        const result = await updateQuantity(itemId, quantity);
        if (result.success) {
            showSuccess('Cantidad actualizada');
        } else {
            showError(result.error || 'Error al actualizar cantidad');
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

    const handleClear = async () => {
        const result = await clearCart();
        if (result.success) {
            showSuccess('Carrito limpiado');
        } else {
            showError(result.error || 'Error al limpiar el carrito');
        }
    };

    const totalDisplay = useMemo(() => {
        return formatCurrency(cartTotal);
    }, [cartTotal]);

    const hasSavingsBreakdown =
        descuentoCatalogo > 0 ||
        descuentoPacks > 0 ||
        descuentoCupon > 0 ||
        packsAplicados.length > 0 ||
        tieneEnvioGratisPromocional;

    return (
        <section className={styles.content}>
            <h1>Mi Carrito</h1>
            <CartExpirationBanner />

            {isEmpty ? (
                <div className={styles.empty}>
                    <p>Tu carrito está vacío.</p>
                    <Link
                        to="/catalogo"
                        className={clsx(
                            buttonStyles.button,
                            buttonStyles.primary,
                            styles.emptyLink
                        )}
                    >
                        Ver productos
                    </Link>
                </div>
            ) : (
                <div className={styles.cartLayout}>
                    <div className={styles.itemsCol}>
                        <FreeShippingProgress
                            cartTotal={cartTotal}
                            tieneEnvioGratisPromocional={tieneEnvioGratisPromocional}
                            motivoEnvioGratis={motivoEnvioGratis}
                            montoFaltanteEnvioGratis={montoFaltanteEnvioGratis}
                        />
                        <div className={styles.table} role="table" aria-label="Productos en el carrito">
                        <div className={styles.tableHeader} role="row">
                            <span role="columnheader">Producto</span>
                            <span role="columnheader">Cantidad</span>
                            <span role="columnheader">Subtotal</span>
                            <span role="columnheader">Acción</span>
                        </div>
                        {items.map((item) => {
                            const subtotalFormatted = formatCurrency(item.price * item.quantity);
                            // const subtotalFormatted = (item.price * item.quantity).toLocaleString(
                            //     'es-ES',
                            //     { minimumFractionDigits: 2 }
                            // );
                            return (
                                <div key={item.id} className={styles.tableRow} role="row">
                                    <div className={styles.itemInfo} role="cell">
                                        <Link to={`/producto/${item.slug}`} className={styles.itemLink}>
                                            <ProductImage
                                                src={item.imageUrl}
                                                alt={item.altText || item.name}
                                                className={styles.itemThumb}
                                            />
                                        </Link>
                                        <div className={styles.itemMeta}>
                                            <Link to={`/producto/${item.slug}`} className={styles.itemLink}>
                                                <p className={styles.itemName}>{item.name}</p>
                                            </Link>
                                            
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
                                                <p className={styles.itemPrice}>
                                                    {formatCurrency(item.price)}{' '}
                                                    <span className={styles.itemPriceUnit}>c/u</span>
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <div
                                        className={styles.itemQty}
                                        role="cell"
                                        data-label="Cantidad"
                                    >
                                        <button
                                            type="button"
                                            className={styles.qtyBtn}
                                            aria-label={`Disminuir cantidad de ${item.name}`}
                                            onClick={() =>
                                                handleQuantityChange(item.id, item.quantity - 1)
                                            }
                                            disabled={loading || item.quantity <= 1}
                                        >
                                            −
                                        </button>
                                        <span className={styles.itemQtyValue} aria-live="polite">
                                            {item.quantity}
                                        </span>
                                        <button
                                            type="button"
                                            className={styles.qtyBtn}
                                            aria-label={`Aumentar cantidad de ${item.name}`}
                                            onClick={() =>
                                                handleQuantityChange(item.id, item.quantity + 1)
                                            }
                                            disabled={loading}
                                        >
                                            +
                                        </button>
                                    </div>
                                    <div
                                        className={styles.itemSubtotal}
                                        role="cell"
                                        data-label="Subtotal"
                                    >
                                        {subtotalFormatted}
                                    </div>
                                    <div
                                        className={styles.itemActions}
                                        role="cell"
                                        data-label="Acción"
                                    >
                                        <Button
                                            type="button"
                                            variant="outlineDanger"
                                            className={styles.removeItem}
                                            onClick={() => handleRemove(item.id)}
                                            disabled={loading}
                                            aria-label={`Eliminar ${item.name} del carrito`}
                                        >
                                            Eliminar
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                        </div>
                    </div>

                    <aside className={styles.summaryCol} aria-label="Resumen del carrito">
                        <div className={styles.summary}>
                            <h2 className={styles.summaryTitle}>Resumen de compra</h2>
                            <div className={styles.summaryLeft}>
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

                                {hasSavingsBreakdown && (
                                    <dl className={styles.breakdown}>
                                        <div className={styles.breakdownRow}>
                                            <dt>Subtotal</dt>
                                            <dd>{formatCurrency(subtotalSinDescuentos)}</dd>
                                        </div>
                                        {descuentoCatalogo > 0 && (
                                            <div className={clsx(styles.breakdownRow, styles.savingRow)}>
                                                <dt>Descuento catálogo</dt>
                                                <dd>−{formatCurrency(descuentoCatalogo)}</dd>
                                            </div>
                                        )}
                                        {descuentoPacks > 0 && (
                                            <div className={clsx(styles.breakdownRow, styles.savingRow)}>
                                                <dt>
                                                    Ahorro en packs
                                                    {packsAplicados.length > 0 && (
                                                        <span className={styles.packNames}>
                                                            {' '}
                                                            ({packsAplicados.map((p) => p.nombre).join(', ')})
                                                        </span>
                                                    )}
                                                </dt>
                                                <dd>−{formatCurrency(descuentoPacks)}</dd>
                                            </div>
                                        )}
                                        {descuentoCupon > 0 && (
                                            <div className={clsx(styles.breakdownRow, styles.savingRow)}>
                                                <dt>
                                                    {beneficioAplicado?.codigo
                                                        ? `Cupón (${beneficioAplicado.codigo})`
                                                        : beneficioAplicado?.nombre || 'Descuento adicional'}
                                                </dt>
                                                <dd>−{formatCurrency(descuentoCupon)}</dd>
                                            </div>
                                        )}
                                        {tieneEnvioGratisPromocional && (
                                            <div className={clsx(styles.breakdownRow, styles.savingRow)}>
                                                <dt>
                                                    Envío promocional
                                                    {motivoEnvioGratis ? ` (${motivoEnvioGratis})` : ''}
                                                </dt>
                                                <dd>Gratis</dd>
                                            </div>
                                        )}
                                    </dl>
                                )}

                                <div className={styles.summaryTotal}>
                                    <span>Total</span>
                                    <strong>{totalDisplay}</strong>
                                </div>
                            </div>
                            <div className={styles.summaryActions}>
                                <Button
                                    type="button"
                                    variant="primary"
                                    fullWidth
                                    disabled={loading}
                                    onClick={onProceedToCheckout}
                                >
                                    Proceder al pago
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    fullWidth
                                    onClick={handleClear}
                                    disabled={loading}
                                >
                                    Vaciar carrito
                                </Button>
                            </div>
                        </div>
                    </aside>
                </div>
            )}
        </section>
    );
}
