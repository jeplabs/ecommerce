import { useId } from 'react';
import clsx from 'clsx';
import type { PackApi } from '../../types';
import { PackCard } from '../PackCard/PackCard';
import styles from './PacksSection.module.css';

export type PacksSectionProps = {
    title: string;
    subtitle?: string;
    packs: PackApi[];
    onAddPack?: (pack: PackApi) => void | Promise<void>;
    /**
     * `auto` (Home): 1 pack → horizontal full-width; 2 packs → 2 columnas; 3+ → 3 columnas.
     * `horizontal` (Ficha de producto): siempre bandas horizontales full-width en desktop (vertical en tablet/mobile).
     */
    layout?: 'auto' | 'horizontal';
    /** Sin max-width ni padding lateral extra cuando ya vive dentro de un contenedor (ej. ProductDetailView). */
    embedded?: boolean;
};

export function PacksSection({
    title,
    subtitle,
    packs,
    onAddPack,
    layout = 'auto',
    embedded = false,
}: PacksSectionProps) {
    const headingId = useId();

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
            aria-labelledby={headingId}
        >
            <header className={styles.header}>
                <h2 id={headingId} className={styles.title}>
                    {title}
                </h2>
                {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </header>
            <div className={clsx(styles.grid, gridClass)}>
                {packs.map((pack) => (
                    <PackCard
                        key={pack.id}
                        pack={pack}
                        onAddPack={onAddPack}
                        variant={useHorizontalCards ? 'horizontal' : 'vertical'}
                    />
                ))}
            </div>
        </section>
    );
}

export default PacksSection;
