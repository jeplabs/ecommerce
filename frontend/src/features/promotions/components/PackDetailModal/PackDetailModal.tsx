import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { ProductImage } from '@/components/ui/ProductImage';
import { useEscapeKey } from '@/hooks';
import { formatCurrency } from '@/utils/format';
import type { PackApi } from '../../types';
import styles from './PackDetailModal.module.css';

export type PackDetailModalProps = {
    pack: PackApi | null;
    onClose: () => void;
    onAddPack?: (pack: PackApi) => void | Promise<void>;
    disabled?: boolean;
};

const LOW_STOCK_THRESHOLD = 5;

export function PackDetailModal({
    pack,
    onClose,
    onAddPack,
    disabled = false,
}: PackDetailModalProps) {
    const [submitting, setSubmitting] = useState(false);

    useEscapeKey(() => {
        if (pack && !submitting) {
            onClose();
        }
    });

    if (!pack) return null;

    const isAvailable = pack.disponible && pack.stockDisponiblePack > 0;
    const isLowStock = isAvailable && pack.stockDisponiblePack <= LOW_STOCK_THRESHOLD;
    const discountLabel =
        pack.tipoDescuento === 'PORCENTAJE' ? `−${pack.valorDescuento}%` : null;

    const handleAdd = async () => {
        if (!isAvailable || disabled || submitting || !onAddPack) return;
        setSubmitting(true);
        try {
            await onAddPack(pack);
            onClose();
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div
            className={styles.overlay}
            role="presentation"
            onClick={() => !submitting && onClose()}
        >
            <div
                className={styles.drawer}
                role="dialog"
                aria-modal="true"
                aria-labelledby="pack-detail-drawer-title"
                onClick={(e) => e.stopPropagation()}
            >
                <header className={styles.header}>
                    <div className={styles.headerMain}>
                        <h2 id="pack-detail-drawer-title" className={styles.title}>
                            {pack.nombre}
                        </h2>
                        {pack.descripcion && (
                            <p className={styles.description}>{pack.descripcion}</p>
                        )}
                    </div>
                    <button
                        type="button"
                        className={styles.closeBtn}
                        onClick={onClose}
                        disabled={submitting}
                        aria-label="Cerrar detalle del pack"
                    >
                        ×
                    </button>
                </header>

                <div className={styles.body}>
                    <h3 className={styles.sectionHeading}>
                        Incluye {pack.items.length}{' '}
                        {pack.items.length === 1 ? 'producto' : 'productos'}
                    </h3>
                    <ul className={styles.itemsList}>
                        {pack.items.map((item) => (
                            <li key={item.productoId} className={styles.item}>
                                <Link
                                    to={`/producto/${item.slug || item.productoId}`}
                                    className={styles.itemLink}
                                    onClick={onClose}
                                >
                                    <ProductImage
                                        src={item.imagenPrincipalUrl}
                                        alt={item.nombre}
                                        className={styles.itemThumb}
                                    />
                                    <div className={styles.itemInfo}>
                                        <span className={styles.itemName}>{item.nombre}</span>
                                        <div className={styles.itemSubRow}>
                                            {item.cantidadRequerida > 1 && (
                                                <span className={styles.qtyChip}>
                                                    ×{item.cantidadRequerida}
                                                </span>
                                            )}
                                            <span className={styles.itemPrice}>
                                                {formatCurrency(
                                                    item.precioUnitarioNormal *
                                                        item.cantidadRequerida
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                    <span className={styles.chevron} aria-hidden="true">
                                        →
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>

                <footer className={styles.footer}>
                    <div className={styles.summary}>
                        <div className={styles.priceLine}>
                            <strong className={styles.finalPrice}>
                                {formatCurrency(pack.precioPackFinal)}
                            </strong>
                            <span className={styles.normalPrice}>
                                {formatCurrency(pack.precioNormalTotal)}
                            </span>
                            {pack.montoAhorro > 0 && (
                                <span className={styles.savingsPill}>
                                    Ahorras {formatCurrency(pack.montoAhorro)}
                                    {discountLabel ? ` (${discountLabel})` : ''}
                                </span>
                            )}
                        </div>

                        {(!isAvailable || isLowStock) && (
                            <p
                                className={
                                    isAvailable ? styles.lowStockNote : styles.outOfStockNote
                                }
                            >
                                {isAvailable
                                    ? `Últimas ${pack.stockDisponiblePack} unidades disponibles`
                                    : 'Sin stock disponible'}
                            </p>
                        )}
                    </div>

                    {onAddPack && (
                        <Button
                            type="button"
                            variant="primary"
                            fullWidth
                            disabled={!isAvailable || disabled || submitting}
                            onClick={handleAdd}
                        >
                            {!isAvailable
                                ? 'Sin stock'
                                : submitting
                                  ? 'Agregando…'
                                  : `Agregar pack · ${formatCurrency(pack.precioPackFinal)}`}
                        </Button>
                    )}
                </footer>
            </div>
        </div>
    );
}

export default PackDetailModal;
