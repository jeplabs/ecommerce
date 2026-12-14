import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePublicBanners } from '../../hooks/usePublicBanners';
import { isExternalBannerLink } from '../../lib/banner-sections';
import styles from './AnnouncementBanner.module.css';

const DISMISSED_STORAGE_KEY = 'jeplabs_dismissed_announcements';

function readDismissedIds(): number[] {
    try {
        const raw = sessionStorage.getItem(DISMISSED_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((id): id is number => typeof id === 'number') : [];
    } catch {
        return [];
    }
}

function saveDismissedIds(ids: number[]): void {
    try {
        sessionStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(ids));
    } catch {
        // Ignorar errores de cuota o modo privado
    }
}

/**
 * Cintillo promocional superior (`ANUNCIO_CINTILLO`), ubicado sobre el Navbar.
 * - Consume `GET /api/banners?seccion=ANUNCIO_CINTILLO` vía TanStack Query.
 * - No renderiza nada si no hay cintillos vigentes o si fueron ocultados en la sesión.
 * - Soporta imagen responsiva (`desktopUrl` / `mobileUrl`), enlaces internos/externos y cierre accesible.
 */
export function AnnouncementBanner() {
    const { banners } = usePublicBanners('ANUNCIO_CINTILLO');
    const [dismissedIds, setDismissedIds] = useState<number[]>(() => readDismissedIds());

    const activeBanner = banners.find((b) => !dismissedIds.includes(b.id)) ?? null;

    const handleDismiss = useCallback((id: number) => {
        setDismissedIds((prev) => {
            if (prev.includes(id)) return prev;
            const next = [...prev, id];
            saveDismissedIds(next);
            return next;
        });
    }, []);

    if (!activeBanner) {
        return null;
    }

    const picture = (
        <picture className={styles.picture}>
            {activeBanner.mobileUrl && (
                <source media="(max-width: 768px)" srcSet={activeBanner.mobileUrl} />
            )}
            <img
                src={activeBanner.desktopUrl}
                alt={activeBanner.titulo}
                className={styles.image}
                decoding="async"
                fetchPriority="high"
            />
        </picture>
    );

    const linkUrl = activeBanner.linkUrl?.trim();

    return (
        <div className={styles.strip} role="region" aria-label="Anuncio promocional">
            {linkUrl ? (
                isExternalBannerLink(linkUrl) ? (
                    <a
                        href={linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.link}
                        aria-label={activeBanner.titulo}
                    >
                        {picture}
                    </a>
                ) : (
                    <Link
                        to={linkUrl}
                        className={styles.link}
                        aria-label={activeBanner.titulo}
                    >
                        {picture}
                    </Link>
                )
            ) : (
                <div className={styles.mediaWrap}>{picture}</div>
            )}

            <button
                type="button"
                className={styles.closeBtn}
                onClick={() => handleDismiss(activeBanner.id)}
                aria-label={`Ocultar anuncio: ${activeBanner.titulo}`}
            >
                <span aria-hidden="true">×</span>
            </button>
        </div>
    );
}

export default AnnouncementBanner;
