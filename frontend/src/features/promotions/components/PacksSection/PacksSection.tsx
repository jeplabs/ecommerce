import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import type { PackApi } from '../../types';
import { PackCard } from '../PackCard/PackCard';
import { PackDetailModal } from '../PackDetailModal/PackDetailModal';
import styles from './PacksSection.module.css';

export type PacksSectionProps = {
    title?: string;
    ariaLabel?: string;
    subtitle?: string;
    packs: PackApi[];
    onAddPack?: (pack: PackApi) => void | Promise<void>;
    /**
     * `auto` (Home / Categoría): 1 pack → horizontal full-width; 2 packs → 2 columnas; 3+ → 3 columnas.
     * `horizontal` (Ficha de producto): siempre bandas horizontales full-width en desktop (vertical en tablet/mobile).
     */
    layout?: 'auto' | 'horizontal';
    /** Sin max-width ni padding lateral extra cuando ya vive dentro de un contenedor (ej. ProductDetailView). */
    embedded?: boolean;
    /** Habilita abrir el panel de detalle del pack al hacer clic. */
    enableDetailModal?: boolean;
    /** Enlace opcional en el encabezado (ej. "Ver todos los packs" desde Home). */
    viewAllHref?: string;
    viewAllLabel?: string;
};

export function PacksSection({
    title,
    ariaLabel,
    subtitle,
    packs,
    onAddPack,
    layout = 'auto',
    embedded = false,
    enableDetailModal = false,
    viewAllHref,
    viewAllLabel = 'Ver todos los packs',
}: PacksSectionProps) {
    const headingId = useId();
    const [selectedPack, setSelectedPack] = useState<PackApi | null>(null);

    if (!packs || packs.length === 0) {
        return null;
    }

    const useHorizontalCards = layout === 'horizontal' || packs.length === 1;
    const gridClass = useHorizontalCards
        ? styles.gridSingle
        : packs.length === 2
          ? styles.gridTwo
          : styles.gridThree;

    return (
        <section
            className={clsx(styles.section, embedded && styles.sectionEmbedded)}
            aria-labelledby={title ? headingId : undefined}
            aria-label={!title ? ariaLabel ?? 'Packs promocionales' : undefined}
        >
            {(title || viewAllHref) && (
                <header className={styles.header}>
                    {title && (
                        <div className={styles.headerText}>
                            <h2 id={headingId} className={styles.title}>
                                {title}
                            </h2>
                            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
                        </div>
                    )}
                    {viewAllHref && (
                        <Link to={viewAllHref} className={styles.viewAllLink}>
                            {viewAllLabel}
                        </Link>
                    )}
                </header>
            )}
            <div className={clsx(styles.grid, gridClass)}>
                {packs.map((pack) => (
                    <PackCard
                        key={pack.id}
                        pack={pack}
                        onAddPack={onAddPack}
                        onViewDetail={enableDetailModal ? setSelectedPack : undefined}
                        variant={useHorizontalCards ? 'horizontal' : 'vertical'}
                    />
                ))}
            </div>

            {enableDetailModal && (
                <PackDetailModal
                    pack={selectedPack}
                    onClose={() => setSelectedPack(null)}
                    onAddPack={onAddPack}
                />
            )}
        </section>
    );
}

export default PacksSection;
