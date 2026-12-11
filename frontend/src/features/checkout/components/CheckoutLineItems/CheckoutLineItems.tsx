import type { CartItemUiView } from '@/features/cart';
import { ProductImage } from '@/components/ui/ProductImage';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { formatCurrency } from '@/utils/format';
import styles from './CheckoutLineItems.module.css';

type CheckoutLineItemsProps = {
    items: CartItemUiView[];
};

/** Lista de ítems del carrito para revisión en el paso 1 del checkout. */
export default function CheckoutLineItems({ items }: CheckoutLineItemsProps) {
    return (
        <section className={styles.root} aria-labelledby="checkout-line-items-title">
            <h2 id="checkout-line-items-title" className={styles.title}>
                Tu pedido
            </h2>
            <p className={styles.subtitle}>
                Revisa los productos antes de elegir entrega y pago.
            </p>
            <ul className={styles.list}>
                {items.map((item) => (
                    <li key={item.id} className={styles.item}>
                        <ProductImage
                            src={item.imageUrl}
                            alt={item.name || ''}
                            className={styles.thumb}
                        />
                        <div className={styles.info}>
                            <span className={styles.name}>{item.name || 'Producto'}</span>
                            <span className={styles.meta}>
                                Cant. {item.quantity}
                                {item.sku ? ` · SKU ${item.sku}` : ''}
                            </span>
                            {item.tienePromocion && item.precioOriginal != null && (
                                <PriceDisplay
                                    precioNormal={item.precioOriginal}
                                    tienePromocion={true}
                                    precioConDescuento={item.price}
                                    porcentajeDescuento={item.porcentajeDescuento}
                                    montoDescuento={item.montoDescuentoUnitario}
                                    size="sm"
                                />
                            )}
                        </div>
                        <span className={styles.price}>
                            {formatCurrency(item.subtotal ?? item.price * item.quantity)}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
