import { Link } from 'react-router-dom';
import { usePublicBanners } from '../../hooks/usePublicBanners';
import { isExternalBannerLink } from '../../lib/banner-sections';
import styles from './PromoBannersGrid.module.css';

/**
 * Grilla responsiva de banners promocionales (`GRID_PROMO`) para la página de inicio.
 * - Carga lazy (`loading="lazy"`) para no competir con el LCP del carrusel principal.
 * - Usa `aspect-ratio: 16 / 9` para evitar Cumulative Layout Shift (CLS = 0).
 */
export function PromoBannersGrid() {
    const { banners } = usePublicBanners('GRID_PROMO');

    if (!banners || banners.length === 0) {
        return null;
    }

    return (
        <section className={styles.section} aria-label="Campañas promocionales">
            <ul className={styles.grid}>
                {banners.map((banner) => {
                    const picture = (
                        <picture className={styles.picture}>
                            {banner.mobileUrl && (
                                <source media="(max-width: 768px)" srcSet={banner.mobileUrl} />
                            )}
                            <img
                                src={banner.desktopUrl}
                                alt={banner.titulo}
                                className={styles.image}
                                loading="lazy"
                                decoding="async"
                            />
                        </picture>
                    );

                    const linkUrl = banner.linkUrl?.trim();

                    return (
                        <li key={banner.id} className={styles.item}>
                            {linkUrl ? (
                                isExternalBannerLink(linkUrl) ? (
                                    <a
                                        href={linkUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.cardLink}
                                        aria-label={banner.titulo}
                                    >
                                        {picture}
                                    </a>
                                ) : (
                                    <Link
                                        to={linkUrl}
                                        className={styles.cardLink}
                                        aria-label={banner.titulo}
                                    >
                                        {picture}
                                    </Link>
                                )
                            ) : (
                                <div className={styles.cardStatic}>{picture}</div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export default PromoBannersGrid;
