import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Button } from '@/components/ui/Button';
import { ProductImage } from '@/components/ui/ProductImage';
import { formatCurrency } from '@/utils/format';
import type { PackApi } from '../../types';
import styles from './PackCard.module.css';

export type PackCardProps = {
    pack: PackApi;
    onAddPack?: (pack: PackApi) => void | Promise<void>;
    disabled?: boolean;
    variant?: 'vertical' | 'horizontal';
};

export function PackCard({
    pack,
    onAddPack,
    disabled = false,
    variant = 'vertical',
}: PackCardProps) {
    const [submitting, setSubmitting] = useState(false);

    const isAvailable = pack.disponible && pack.stockDisponiblePack > 0;
    const isHorizontal = variant === 'horizontal';
    const itemCount = pack.items.length;
    const horizontalCols = itemCount <= 1 ? 1 : itemCount === 2 || itemCount === 4 ? 2 : 3;

    const discountLabel =
        pack.tipoDescuento === 'PORCENTAJE'
            ? `−${pack.valorDescuento}%`
            : `Ahorra ${formatCurrency(pack.montoAhorro)}`;

    const handleAddClick = async () => {
        if (!isAvailable || disabled || submitting || !onAddPack) return;
        setSubmitting(true);
        try {
            await onAddPack(pack);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className={styles.cardHost}>
            <article
                className={clsx(styles.card, isHorizontal && styles.cardHorizontal)}
                aria-label={`Pack promocional ${pack.nombre}`}
            >
                <header className={styles.header}>
                    <div className={styles.badges}>
                        <span className={styles.packBadge}>Pack</span>
                        <span className={styles.discountBadge}>{discountLabel}</span>
                    </div>
                    <h3 className={styles.title}>{pack.nombre}</h3>
                    {pack.descripcion && <p className={styles.description}>{pack.descripcion}</p>}
                </header>

                <ul
                    className={styles.itemsList}
                    style={
                        isHorizontal
                            ? ({ '--pack-items-cols': horizontalCols } as CSSProperties)
                            : undefined
                    }
                    aria-label={`Productos incluidos en ${pack.nombre}`}
                >
                    {pack.items.map((item) => (
                        <li key={item.productoId} className={styles.item}>
                            <Link
                                to={`/producto/${item.slug || item.productoId}`}
                                className={styles.itemLink}
                            >
                                <ProductImage
                                    src={item.imagenPrincipalUrl}
                                    alt={item.nombre}
                                    className={styles.itemThumb}
                                />
                                <div className={styles.itemInfo}>
                                    <span className={styles.itemName}>{item.nombre}</span>
                                    <span className={styles.itemMeta}>
                                        {item.cantidadRequerida > 1
                                            ? `×${item.cantidadRequerida} · `
                                            : ''}
                                        {formatCurrency(item.precioUnitarioNormal)}
                                    </span>
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>

                <footer className={styles.footer}>
                    <div className={styles.pricing}>
                        <span className={styles.normalPrice}>
                            <span className={styles.srOnly}>Precio normal:</span>
                            {formatCurrency(pack.precioNormalTotal)}
                        </span>
                        <strong className={styles.finalPrice}>
                            {formatCurrency(pack.precioPackFinal)}
                        </strong>
                        {pack.montoAhorro > 0 && (
                            <span className={styles.savings}>
                                Ahorras {formatCurrency(pack.montoAhorro)}
                            </span>
                        )}
                    </div>

                    {onAddPack && (
                        <Button
                            type="button"
                            variant="primary"
                            fullWidth
                            disabled={!isAvailable || disabled || submitting}
                            onClick={handleAddClick}
                        >
                            {!isAvailable
                                ? 'Sin stock disponible'
                                : submitting
                                  ? 'Agregando pack…'
                                  : 'Agregar pack al carrito'}
                        </Button>
                    )}
                </footer>
            </article>
        </div>
    );
}

export default PackCard;
