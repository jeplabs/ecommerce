import clsx from 'clsx';
import { ProductImage } from '@/components/ui/ProductImage';
import { PriceDisplay, formatDiscountPercentage } from '@/components/ui/PriceDisplay';
import { SoldOutBadge } from '@/components/ui/SoldOutBadge/SoldOutBadge';
import { FavoriteButton } from '@/features/favorites/components/FavoriteButton/FavoriteButton';
import type { ProductApi } from '../../types';
import { useAuth } from '@/app/providers';
import styles from './ProductCard.module.css';

const MAX_TITLE_LENGTH = 50;

export type ProductCardProps = {
    className?: string;
    product?: ProductApi;
    imageSrc?: string | null;
    altText?: string;
    title: string;
    description?: string | null;
    price?: number | string;
    stock?: number;
    actionLabel?: string;
    onAction?: () => void;
    onAddToCart?: () => void;
    addLabel?: string;
    showFavorite?: boolean;
};

export const ProductCard = ({
    className,
    product,
    imageSrc,
    altText,
    title,
    description,
    price,
    stock,
    actionLabel = 'Ver producto',
    onAction,
    onAddToCart,
    addLabel = 'Agregar',
    showFavorite = true,
}: ProductCardProps) => {
    const displayedTitle =
        title?.length > MAX_TITLE_LENGTH ? `${title.slice(0, MAX_TITLE_LENGTH)}...` : title;
    const outOfStock = typeof stock === 'number' && stock <= 0;
    const { userRol } = useAuth();
    const isAdmin = userRol === 'ROLE_ADMIN';
    const showAddButton = !isAdmin && Boolean(onAddToCart);
    const canShowFavorite = !isAdmin && showFavorite && Boolean(product);
    const hasPromo = Boolean(product?.tienePromocion && product.precioConDescuento != null);
    const hasPromoBadge = Boolean(
        hasPromo && product?.porcentajeDescuento != null && product.porcentajeDescuento > 0
    );
    const normalPriceNum =
        typeof price === 'number'
            ? price
            : typeof price === 'string' && price.trim() !== ''
              ? Number(price)
              : product?.precioVenta;
    const hasValidPrice = normalPriceNum != null && !Number.isNaN(normalPriceNum);

    return (
        <article className={clsx(styles.card, className)}>
            <figure className={styles.preview}>
                <ProductImage
                    src={imageSrc}
                    alt={altText || title}
                    className={styles.image}
                    loading="lazy"
                    onClick={onAction}
                    aria-label={`Ver detalles de ${title}`}
                />
                {hasPromoBadge && (
                    <span
                        className={styles.promoBadge}
                        aria-label={`${Number(product!.porcentajeDescuento!.toFixed(2))}% de descuento`}
                    >
                        {formatDiscountPercentage(product!.porcentajeDescuento!)}
                    </span>
                )}
                {outOfStock && (
                    <SoldOutBadge
                        placement="start"
                        className={clsx(
                            styles.soldOutBadge,
                            hasPromoBadge && styles.soldOutBelowBadge
                        )}
                    />
                )}
                {canShowFavorite && product && (
                    <div className={styles.favContainer}>
                        <FavoriteButton
                            product={product}
                            className={styles.favoriteBtn}
                            activeClassName={styles.favoriteBtnActive}
                        />
                    </div>
                )}
            </figure>

            <div className={styles.body}>
                <h3 className={styles.name}>{displayedTitle}</h3>
                {hasValidPrice && (
                    <div className={styles.priceBlock}>
                        <PriceDisplay
                            precioNormal={normalPriceNum}
                            tienePromocion={hasPromo}
                            precioConDescuento={product?.precioConDescuento}
                            porcentajeDescuento={product?.porcentajeDescuento}
                            montoDescuento={product?.montoDescuento}
                            size="sm"
                            showBadge={false}
                        />
                    </div>
                )}
                <p className={styles.desc}>{description}</p>

                <div className={styles.actions}>
                    <button
                        type="button"
                        className={clsx(styles.actionBtn, styles.actionBtnSecondary)}
                        onClick={onAction}
                        aria-label={`Ver detalles de ${title}`}
                    >
                        {actionLabel}
                    </button>
                    {showAddButton && (
                        <button
                            type="button"
                            className={clsx(styles.actionBtn, styles.actionBtnPrimary)}
                            onClick={onAddToCart}
                            disabled={outOfStock}
                            aria-label={
                                outOfStock
                                    ? `${title} agotado`
                                    : `Agregar ${title} al carrito`
                            }
                        >
                            {outOfStock ? 'Agotado' : addLabel}
                        </button>
                    )}
                </div>
            </div>
        </article>
    );
};
