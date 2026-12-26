import clsx from 'clsx';
import type { ReactNode } from 'react';
import { formatCurrency } from '@/utils/format';
import { ProductImage } from '@/components/ui/ProductImage';
import type { CartItemUiView, CheckoutPreviewApi } from '@/features/cart';
import type { ShippingServiceCosts } from '../../types/shipping';
import CheckoutReservationBanner from '../CheckoutReservationBanner/CheckoutReservationBanner';
import styles from './OrderSummary.module.css';

type OrderSummaryProps = {
    items: CartItemUiView[];
    subtotal: number;
    shippingCostInTotal?: number;
    total?: number;
    servicioCostos?: ShippingServiceCosts | null;
    checkoutPreview?: CheckoutPreviewApi | null;
    couponSlot?: ReactNode;
    compact?: boolean;
    /** Oculta la lista de ítems (p. ej. paso 1 con revisión en la columna principal). */
    totalsOnly?: boolean;
    /** Si es true, muestra el mensaje de contra entrega en vez de precio de envío. */
    isContraEntrega?: boolean;
};

export default function OrderSummary({
    items,
    subtotal,
    shippingCostInTotal = 0,
    total,
    servicioCostos = null,
    checkoutPreview = null,
    couponSlot = null,
    compact = false,
    totalsOnly = false,
    isContraEntrega = false,
}: OrderSummaryProps) {
    const displayTotal = total ?? checkoutPreview?.totalPagar ?? subtotal + shippingCostInTotal;
    const { enLinea = 0 } = servicioCostos || {};
    const shippingIsFree =
        !isContraEntrega &&
        (shippingCostInTotal === 0 ||
            Boolean(checkoutPreview?.envioGratisPromocional) ||
            Boolean(checkoutPreview?.envioGratisAplicado));
    const showStruckListPrice = shippingIsFree && enLinea > 0;

    const descuentoCatalogo = checkoutPreview?.descuentoCatalogo ?? 0;
    const descuentoPacks = checkoutPreview?.descuentoPacks ?? 0;
    const descuentoCupon = checkoutPreview?.descuentoCupon ?? 0;
    const descuentoMedioPago = checkoutPreview?.descuentoMedioPago ?? 0;
    const hasDiscounts =
        descuentoCatalogo > 0 ||
        descuentoPacks > 0 ||
        descuentoCupon > 0 ||
        descuentoMedioPago > 0;

    const subtotalDisplay =
        hasDiscounts && checkoutPreview
            ? checkoutPreview.subtotalSinDescuentos
            : subtotal;

    return (
        <aside className={clsx(styles.root, compact && styles.compact)}>
            <CheckoutReservationBanner />
            <h2 className={styles.title}>Resumen del pedido</h2>

            {!totalsOnly && (
                <ul className={styles.items}>
                    {items.map((item) => (
                        <li key={item.id} className={styles.item}>
                            <ProductImage
                                src={item.imageUrl}
                                alt={item.name || ''}
                                className={styles.thumb}
                            />
                            <div className={styles.itemInfo}>
                                <span className={styles.name}>{item.name.slice(0, 40) + "..." || 'Producto'}</span>
                                <span className={styles.qty}>
                                    ×{item.quantity}
                                    {item.sku ? ` · ${item.sku}` : ''}
                                </span>
                            </div>
                            <span className={styles.price}>
                                {formatCurrency(item.price * item.quantity)}
                            </span>
                        </li>
                    ))}
                </ul>
            )}

            {couponSlot && <div className={styles.couponSlot}>{couponSlot}</div>}

            <dl className={styles.breakdown}>
                <div className={styles.row}>
                    <dt>Subtotal productos</dt>
                    <dd>{formatCurrency(subtotalDisplay)}</dd>
                </div>

                {descuentoCatalogo > 0 && (
                    <div className={clsx(styles.row, styles.rowDiscount)}>
                        <dt>Descuento catálogo</dt>
                        <dd>−{formatCurrency(descuentoCatalogo)}</dd>
                    </div>
                )}

                {descuentoPacks > 0 && (
                    <div className={clsx(styles.row, styles.rowDiscount)}>
                        <dt>Ahorro en packs</dt>
                        <dd>−{formatCurrency(descuentoPacks)}</dd>
                    </div>
                )}

                {descuentoCupon > 0 && (
                    <div className={clsx(styles.row, styles.rowDiscount)}>
                        <dt>
                            {checkoutPreview?.beneficioCarrito?.codigo
                                ? `Cupón (${checkoutPreview.beneficioCarrito.codigo})`
                                : checkoutPreview?.beneficioCarrito?.nombre || 'Descuento adicional'}
                        </dt>
                        <dd>−{formatCurrency(descuentoCupon)}</dd>
                    </div>
                )}

                {descuentoMedioPago > 0 && (
                    <div className={clsx(styles.row, styles.rowDiscount)}>
                        <dt>
                            {checkoutPreview?.promocionPagoNombre
                                ? checkoutPreview.promocionPagoNombre
                                : 'Descuento medio de pago'}
                            {checkoutPreview?.porcentajeDescuentoPago != null &&
                                ` (−${checkoutPreview.porcentajeDescuentoPago}%)`}
                        </dt>
                        <dd>−{formatCurrency(descuentoMedioPago)}</dd>
                    </div>
                )}

                <div className={clsx(styles.row, styles.rowEnvio)}>
                    <dt>
                        Envío
                        {checkoutPreview?.envioGratisPromocional &&
                            checkoutPreview.motivoEnvioGratis &&
                            !isContraEntrega && (
                                <span className={styles.envioMode}>
                                    {checkoutPreview.motivoEnvioGratis}
                                </span>
                            )}
                    </dt>
                    <dd>
                        {isContraEntrega ? (
                            <span className={styles.contraEntregaNote}>
                                Se paga al recibir
                            </span>
                        ) : shippingIsFree ? (
                            <span className={styles.freeWrap}>
                                {showStruckListPrice && (
                                    <span className={styles.struck}>
                                        {formatCurrency(enLinea)}
                                    </span>
                                )}
                                <span className={styles.free}>Gratis</span>
                            </span>
                        ) : (
                            formatCurrency(shippingCostInTotal)
                        )}
                    </dd>
                </div>
            </dl>

            <div className={styles.total}>
                <span>Total a pagar</span>
                <strong>{formatCurrency(displayTotal)}</strong>
            </div>

            <p className={styles.note}>Precios con IVA incluido</p>
        </aside>
    );
}
