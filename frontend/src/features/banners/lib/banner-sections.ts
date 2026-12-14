import type { BannerSection } from '../types';

export interface BannerSectionMeta {
    id: BannerSection;
    slug: 'carrusel' | 'grilla' | 'cintillos';
    label: string;
    shortLabel: string;
    description: string;
    createTitle: string;
    desktopHint: string;
    mobileHint: string;
}

export const BANNER_SECTIONS: BannerSectionMeta[] = [
    {
        id: 'HERO_CAROUSEL',
        slug: 'carrusel',
        label: 'Carrusel Principal',
        shortLabel: 'Carrusel Home',
        description: 'Slides panorámicos del carrusel superior en la página de inicio.',
        createTitle: 'Nuevo banner para Home',
        desktopHint: 'Recomendado: 1920×600 px (panorámico). Formatos: WebP, PNG, JPG hasta 10MB.',
        mobileHint: 'Recomendado: 800×800 px (cuadrado). Se mostrará en pantallas ≤ 768px.',
    },
    {
        id: 'GRID_PROMO',
        slug: 'grilla',
        label: 'Grilla Promocional',
        shortLabel: 'Grilla Promo',
        description: 'Tarjetas promocionales destacadas dentro de la página de inicio.',
        createTitle: 'Nuevo banner para Grilla Promocional',
        desktopHint: 'Recomendado: 800×450 px (16:9). Formatos: WebP, PNG, JPG hasta 10MB.',
        mobileHint: 'Recomendado: 600×400 px (opcional). Se mostrará en pantallas ≤ 768px.',
    },
    {
        id: 'ANUNCIO_CINTILLO',
        slug: 'cintillos',
        label: 'Cintillos de Anuncio',
        shortLabel: 'Cintillo superior',
        description: 'Franja promocional superior visible sobre el menú de navegación en toda la tienda.',
        createTitle: 'Nuevo cintillo de anuncio',
        desktopHint: 'Recomendado: 1920×90 px (franja horizontal). Formatos: WebP, PNG, JPG hasta 10MB.',
        mobileHint: 'Recomendado: 768×120 px (opcional). Se mostrará en pantallas ≤ 768px.',
    },
];

export const BANNER_SECTION_META: Record<BannerSection, BannerSectionMeta> = {
    HERO_CAROUSEL: BANNER_SECTIONS[0]!,
    GRID_PROMO: BANNER_SECTIONS[1]!,
    ANUNCIO_CINTILLO: BANNER_SECTIONS[2]!,
};

const SLUG_TO_SECTION: Record<string, BannerSection> = {
    carrusel: 'HERO_CAROUSEL',
    grilla: 'GRID_PROMO',
    cintillos: 'ANUNCIO_CINTILLO',
};

export function adminBannerSectionPath(section: BannerSection): string {
    return `/admin/banners/${BANNER_SECTION_META[section].slug}`;
}

export function bannerSectionFromPathname(pathname: string): BannerSection {
    const match = pathname.match(/^\/admin\/banners\/([^/?#]+)/i);
    const slug = match?.[1]?.toLowerCase();
    return (slug && SLUG_TO_SECTION[slug]) || 'HERO_CAROUSEL';
}

/**
 * Determina si una URL de destino es externa (http:// o https://)
 * para usar `<a target="_blank" rel="noopener noreferrer">` en lugar de React Router `<Link>`.
 */
export function isExternalBannerLink(url: string): boolean {
    return /^https?:\/\//i.test(url.trim());
}
