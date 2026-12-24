import clsx from 'clsx';
import { Link } from 'react-router-dom';
import { OrderShippingSummary } from '@/components/ui/OrderShippingSummary';
//import { isBankTransferOrder } from '@/features/checkout/lib/transfer-order-storage';
import { formatCurrency, formatDateTime, formatEstadoOrden } from '@/utils/format';
import {
    OrderBankTransferSection,
    type OrderApi,
    type OrderStatus,
} from '@/features/checkout';
import { Button } from '@/components/ui/Button';
import styles from './OrderDetail.module.css';

const ESTADO_CLASS: Partial<Record<OrderStatus, string>> = {
    PENDIENTE: styles.statusPending,
    CONFIRMADA: styles.statusConfirmed,
    EN_PROCESO: styles.statusProcessing,
    ENVIADA: styles.statusShipped,
    ENTREGADA: styles.statusDelivered,
    CANCELADA: styles.statusCancelled,
};

type OrderDetailProps = {
    orden: OrderApi;
    onClose: () => void;
    onCancel?: (ordenId: number) => void;
    cancelling?: boolean;
    titleId?: string;
    className?: string;
};

export default function OrderDetail({ orden, onClose, onCancel, cancelling, titleId, className }: OrderDetailProps) {
    if (!orden) return null;

    const canCancel = orden.estado === 'PENDIENTE' || orden.estado === 'EN_PROCESO';
    const costoEnvio = Number(orden.costoEnvio ?? 0);
    const showBankTransfer =
        orden.metodoPago === 'TRANSFERENCIA' ||
        orden.metodoPago === 'TRANSFERENCIA_BANCARIA';

    return (
        <div className={clsx(styles.root, className)}>
            <div className={styles.header}>
                <div>
                    <h3 id={titleId}>Pedido #{orden.id}</h3>
                    <p className={styles.date}>{formatDateTime(orden.creadoAt)}</p>
                </div>
                <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar detalle">
                    ✕
                </button>
            </div>

            <span className={clsx(styles.status, ESTADO_CLASS[orden.estado])}>
                {formatEstadoOrden(orden.estado)}
            </span>

            <OrderShippingSummary orden={orden} />

            <div className={styles.section}>
                <h4>Método de pago</h4>
                <p>{orden.metodoPagoNombre ?? orden.metodoPago}</p>
            </div>

            {showBankTransfer && <OrderBankTransferSection orden={orden} />}

            <div className={styles.section}>
                <h4>Productos</h4>
                <ul className={styles.items}>
                    {orden.items?.map((item) => (
                        <li key={item.id} className={styles.item}>
                            <div>
                                <Link
                                    to={`/producto/${item.productoId}`}
                                    className={styles.itemName}
                                >
                                    {item.nombreProducto}
                                </Link>
                                <span className={styles.itemSku}>SKU: {item.sku}</span>
                                {item.etiquetaPromocion && (
                                    <span className={styles.promoTag}>
                                        {item.etiquetaPromocion}
                                    </span>
                                )}
                            </div>
                            <div className={styles.itemQty}>
                                <span>×{item.cantidad}</span>
                                {item.precioOriginal != null &&
                                    item.precioOriginal > item.precioUnitario && (
                                        <span className={styles.struckPrice}>
                                            {formatCurrency(item.precioOriginal * item.cantidad)}
                                        </span>
                                    )}
                                <span>{formatCurrency(item.subtotal)}</span>
                            </div>
                        </li>
                    ))}
                </ul>
            </div>

            <div className={styles.totals}>
                <h4 className={styles.totalsHeading}>Resumen</h4>
                <div className={styles.totalRow}>
                    <span>Subtotal productos</span>
                    <span>{formatCurrency(orden.subtotal)}</span>
                </div>
                {orden.descuentoCarrito != null && orden.descuentoCarrito > 0 && (
                    <div className={clsx(styles.totalRow, styles.totalRowDiscount)}>
                        <span>
                            {orden.cuponCodigo
                                ? `Descuento (Cupón ${orden.cuponCodigo})`
                                : 'Descuento promocional'}
                        </span>
                        <span>−{formatCurrency(orden.descuentoCarrito)}</span>
                    </div>
                )}
                {orden.descuentoMedioPago != null && orden.descuentoMedioPago > 0 && (
                    <div className={clsx(styles.totalRow, styles.totalRowDiscount)}>
                        <span>
                            {orden.promocionPagoNombre || 'Descuento medio de pago'}
                        </span>
                        <span>−{formatCurrency(orden.descuentoMedioPago)}</span>
                    </div>
                )}
                {orden.servicioEnvio != null && (
                    <div className={styles.totalRow}>
                        <span>Envío ({orden.servicioEnvio})</span>
                        <span>
                            {orden.formaPagoEnvio === 'CONTRA_ENTREGA' && orden.servicioEnvio
                                ? `Contra entrega por ${orden.servicioEnvio}`
                                : costoEnvio === 0
                                  ? orden.envioGratisPromocional
                                      ? 'Gratis (promocional)'
                                      : 'Gratis'
                                  : formatCurrency(costoEnvio)}
                        </span>
                    </div>
                )}
                <div className={styles.totalRow}>
                    <span>IVA</span>
                    <span>{formatCurrency(orden.iva)}</span>
                </div>
                <div className={clsx(styles.totalRow, styles.totalRowGrand)}>
                    <span>Total</span>
                    <span>{formatCurrency(orden.total)}</span>
                </div>
            </div>

            {orden.notas && (
                <div className={styles.section}>
                    <h4>Notas</h4>
                    <p>{orden.notas}</p>
                </div>
            )}

            {canCancel && onCancel && (
                <Button
                    type="button"
                    variant="ghost"
                    className={styles.cancel}
                    fullWidth
                    onClick={() => onCancel(orden.id)}
                    disabled={cancelling}
                >
                    {cancelling ? 'Cancelando…' : 'Cancelar pedido'}
                </Button>
            )}
        </div>
    );
}
