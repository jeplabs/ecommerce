import { useMemo } from 'react';
import Carousel, { type CarouselSlide } from '@/components/ui/Carousel/Carousel';
import { ProductSlider } from '@/components/ui/ProductSlider/ProductSlider';
import { useProducts, useHomeCatalogSections } from '@/features/catalog';
import { usePublicBanners, PromoBannersGrid } from '@/features/banners';
import { PacksSection, usePublicPacks, type PackApi } from '@/features/promotions';
import { HOME_HERO_SLIDES } from './home-slides';

export type HomeContentProps = {
    onAddToCart?: (productoId: number, productoNombre: string) => void | Promise<void>;
    onAddPack?: (pack: PackApi) => void | Promise<void>;
};

/**
 * Contenido de inicio (hero + sliders de Productos Destacados y Ofertas). Sin acoplamiento al router.
 */
export default function HomeContent({ onAddToCart, onAddPack }: HomeContentProps) {
    const { productos } = useProducts();
    const { banners } = usePublicBanners('HERO_CAROUSEL');
    const { packs } = usePublicPacks();
    const { productosDestacados, productosOfertas } = useHomeCatalogSections(productos);
    const homePacks = useMemo(() => packs.slice(0, 3), [packs]);

    const heroSlides = useMemo<CarouselSlide[]>(() => {
        if (!banners || banners.length === 0) {
            return HOME_HERO_SLIDES;
        }

        return banners.map((b) => ({
            desktopSrc: b.desktopUrl,
            mobileSrc: b.mobileUrl,
            alt: b.titulo,
            link: b.linkUrl,
        }));
    }, [banners]);

    return (
        <>
            <Carousel slides={heroSlides} />
            <ProductSlider
                title="Ofertas"
                products={productosOfertas}
                onAddToCart={onAddToCart}
            />
            <PromoBannersGrid />
            <PacksSection
                title="Packs y Combos"
                subtitle="Combina productos seleccionados y ahorra en un solo clic."
                packs={homePacks}
                onAddPack={onAddPack}
                enableDetailModal
                viewAllHref={
                    packs.length > 3 ? '/categoria/ofertas-y-mas/ofertas/packs-y-kits' : undefined
                }
            />
            <ProductSlider
                title="Productos destacados"
                products={productosDestacados}
                onAddToCart={onAddToCart}
            />
        </>
    );
}
