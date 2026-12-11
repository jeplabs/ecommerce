import clsx from 'clsx';
import { formatCurrency } from '@/utils/format';
import styles from './PriceDisplay.module.css';

export interface PriceDisplayProps {
    precioNormal: number;
    tienePromocion?: boolean;
    precioConDescuento?: number | null;
    porcentajeDescuento?: number | null;
    montoDescuento?: number | null;
    size?: 'sm' | 'md' | 'lg';
    showSavings?: boolean;
    showBadge?: boolean;
    className?: string;
}

export function formatDiscountPercentage(value: number): string {
    const normalized = Number(value.toFixed(2));
    return `-${normalized}%`;
}

/**
 * Componente reutilizable del Design System para renderizar precios normales o promocionales
 * con soporte multipaís (`formatCurrency`) y accesibilidad WCAG 2.1 AA (`<del>`, `<ins>`, `sr-only`).
 */
export function PriceDisplay({
    precioNormal,
    tienePromocion = false,
    precioConDescuento = null,
    porcentajeDescuento = null,
    montoDescuento = null,
    size = 'md',
    showSavings = true,
    showBadge = true,
    className,
}: PriceDisplayProps) {
    const isPromoActive = Boolean(tienePromocion && precioConDescuento != null);

    if (!isPromoActive) {
        return (
            <div className={clsx(styles.root, styles[size], className)}>
                <span className={styles.normalPrice}>{formatCurrency(precioNormal)}</span>
            </div>
        );
    }

    const hasPercentage = porcentajeDescuento != null && porcentajeDescuento > 0;
    const hasSavings = showSavings && montoDescuento != null && montoDescuento > 0;

    return (
        <div className={clsx(styles.root, styles[size], className)}>
            <div className={styles.priceRow}>
                <ins className={styles.promoPrice}>
                    <span className={styles.srOnly}>Precio con descuento: </span>
                    {formatCurrency(precioConDescuento!)}
                </ins>

                {showBadge && hasPercentage && (
                    <span className={styles.discountBadge} aria-label={`${Number(porcentajeDescuento!.toFixed(2))}% de descuento`}>
                        {formatDiscountPercentage(porcentajeDescuento!)}
                    </span>
                )}
            </div>

            <div className={styles.metaRow}>
                <del className={styles.originalPrice}>
                    <span className={styles.srOnly}>Precio anterior: </span>
                    {formatCurrency(precioNormal)}
                </del>

                {hasSavings && (
                    <span className={styles.savings}>
                        Ahorras {formatCurrency(montoDescuento!)}
                    </span>
                )}
            </div>
        </div>
    );
}
