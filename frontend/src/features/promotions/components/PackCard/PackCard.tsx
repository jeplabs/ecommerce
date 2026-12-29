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
    onViewDetail?: (pack: PackApi) => void;
    disabled?: boolean;
    variant?: 'vertical' | 'horizontal';
};

function buildCompactSummary(items: PackApi['items']): string {
    if (items.length === 0) return '';
    const preview = items.slice(0, 2).map((item) => item.nombre);
    const remaining = items.length - preview.length;
    return remaining > 0 ? `${preview.join(' · ')} · +${remaining} más` : preview.join(' · ');
}

export function PackCard({
    pack,
    onAddPack,
    onViewDetail,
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
            : `−${formatCurrency(pack.montoAhorro)}`;

    const handleAddClick = async () => {
        if (!isAvailable || disabled || submitting || !onAddPack) return;
        setSubmitting(true);
        try {
            await onAddPack(pack);
        } finally {
            setSubmitting(false);
        }
    };

    const heroItem = pack.items[0];
    const stripItems = pack.items.slice(0, 5);
    const extraCount = Math.max(0, itemCount - stripItems.length);
    const compactSummary = buildCompactSummary(pack.items);

    if (!isHorizontal) {
        const visualContent = (
            <>
                <div className={styles.visualStage}>
                    <span className={styles.discountBadge}>{discountLabel}</span>
                    <span className={styles.countPill}>
                        {itemCount} {itemCount === 1 ? 'producto' : 'productos'}
                    </span>

                    {heroItem && (
                        <ProductImage
                            src={pack.imagenUrl || heroItem.imagenPrincipalUrl}
                            alt={pack.nombre}
                            className={styles.heroImg}
                        />
                    )}
                </div>

                <div className={styles.body}>
                    <div className={styles.thumbStrip} aria-hidden="true">
                        {stripItems.map((item) => (
                            <span key={item.productoId} className={styles.miniThumbWrap}>
                                <ProductImage
                                    src={item.imagenPrincipalUrl}
                                    alt=""
                                    className={styles.miniThumb}
                                />
                                {item.cantidadRequerida > 1 && (
                                    <span className={styles.miniQty}>
                                        ×{item.cantidadRequerida}
                                    </span>
                                )}
                            </span>
                        ))}
                        {extraCount > 0 && (
                            <span className={styles.miniExtra}>+{extraCount}</span>
                        )}
                    </div>

                    <h3 className={styles.title}>{pack.nombre}</h3>
                    {compactSummary && <p className={styles.summary}>{compactSummary}</p>}
                </div>
            </>
        );

        return (
            <div className={styles.cardHost}>
                <article
                    className={styles.card}
                    aria-label={`Pack promocional ${pack.nombre}`}
                >
                    {onViewDetail ? (
                        <button
                            type="button"
                            className={styles.previewTrigger}
                            onClick={() => onViewDetail(pack)}
                            aria-label={`Ver detalle de ${pack.nombre}`}
                        >
                            {visualContent}
                        </button>
                    ) : (
                        <div className={styles.previewStatic}>{visualContent}</div>
                    )}

                    <footer className={styles.footer}>
                        <div className={styles.pricing}>
                            <strong className={styles.finalPrice}>
                                {formatCurrency(pack.precioPackFinal)}
                            </strong>
                            <span className={styles.normalPrice}>
                                <span className={styles.srOnly}>Precio normal:</span>
                                {formatCurrency(pack.precioNormalTotal)}
                            </span>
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
                                      ? 'Agregando…'
                                      : 'Agregar pack'}
                            </Button>
                        )}
                    </footer>
                </article>
            </div>
        );
    }

    return (
        <div className={styles.cardHost}>
            <article
                className={clsx(styles.card, styles.cardHorizontal)}
                aria-label={`Pack promocional ${pack.nombre}`}
            >
                <header className={styles.header}>
                    <div className={styles.badges}>
                        <span className={styles.discountBadge}>{discountLabel}</span>
                        <span className={styles.countPillInline}>
                            {itemCount} {itemCount === 1 ? 'producto' : 'productos'}
                        </span>
                    </div>
                    <h3 className={styles.title}>{pack.nombre}</h3>
                    {onViewDetail && (
                        <button
                            type="button"
                            className={styles.detailLinkBtn}
                            onClick={() => onViewDetail(pack)}
                        >
                            Ver desglose →
                        </button>
                    )}
                </header>

                <ul
                    className={styles.itemsList}
                    style={{ '--pack-items-cols': horizontalCols } as CSSProperties}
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
                        <strong className={styles.finalPrice}>
                            {formatCurrency(pack.precioPackFinal)}
                        </strong>
                        <span className={styles.normalPrice}>
                            <span className={styles.srOnly}>Precio normal:</span>
                            {formatCurrency(pack.precioNormalTotal)}
                        </span>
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
                                  ? 'Agregando…'
                                  : 'Agregar pack'}
                        </Button>
                    )}
                </footer>
            </article>
        </div>
    );
}

export default PackCard;
