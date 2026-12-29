import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useCart } from '@/app/providers';
import { Select } from '@/components/ui/Select';
import { PacksSection, usePublicPacks, type PackApi } from '@/features/promotions';
import { useToast } from '@/stores';
import styles from './PacksCategoryShowcase.module.css';

type PackThemeId =
    | 'todos'
    | 'gaming'
    | 'computacion'
    | 'movil'
    | 'audio-video'
    | 'hogar'
    | 'redes';

type PackSortId = 'featured' | 'discount-desc' | 'price-asc' | 'price-desc';

type PackThemeOption = {
    id: PackThemeId;
    label: string;
    keywords: string[];
};

const PACK_THEMES: PackThemeOption[] = [
    { id: 'todos', label: 'Todos', keywords: [] },
    {
        id: 'gaming',
        label: 'Gaming',
        keywords: ['gamer', 'gaming', 'esports', 'ps5', 'consola', 'battlestation', 'victus'],
    },
    {
        id: 'computacion',
        label: 'Computación',
        keywords: [
            'ultrabook',
            'pc torre',
            'productividad',
            'upgrade',
            'respaldo',
            'almacenamiento',
            'nas',
            'synology',
        ],
    },
    {
        id: 'movil',
        label: 'Móvil',
        keywords: ['smartphone', 'iphone', 'galaxy', 'ipad', 'creatividad', 'estudio'],
    },
    {
        id: 'audio-video',
        label: 'Audio y Video',
        keywords: ['cine', 'oled', 'tv', 'creador', 'fotografía', 'fotografia', 'dslr', 'video'],
    },
    {
        id: 'hogar',
        label: 'Hogar',
        keywords: ['hogar', 'seguridad', 'inteligente', 'ambiente', 'conectado', 'hue', 'ring'],
    },
    {
        id: 'redes',
        label: 'Redes',
        keywords: ['red ', 'redes', 'unifi', 'wifi', 'wi-fi', 'oficina', 'router', 'mesh'],
    },
];

function matchesTheme(pack: PackApi, theme: PackThemeOption): boolean {
    if (theme.id === 'todos') {
        return true;
    }
    const haystack = [
        pack.nombre,
        pack.descripcion ?? '',
        ...pack.items.map((item) => item.nombre),
    ]
        .join(' ')
        .toLowerCase();

    return theme.keywords.some((keyword) => haystack.includes(keyword));
}

export type PacksCategoryShowcaseProps = {
    onTotalPacksChange?: (count: number) => void;
};

export function PacksCategoryShowcase({ onTotalPacksChange }: PacksCategoryShowcaseProps) {
    const navigate = useNavigate();
    const { isAuthenticated, userRol } = useAuth();
    const isAdmin = userRol === 'ROLE_ADMIN';
    const { addPackToCart } = useCart();
    const { showSuccess, showError } = useToast();
    const { packs, isLoading } = usePublicPacks();
    const [activeTheme, setActiveTheme] = useState<PackThemeId>('todos');
    const [sortBy, setSortBy] = useState<PackSortId>('featured');

    useEffect(() => {
        if (!isLoading) {
            onTotalPacksChange?.(packs.length);
        }
    }, [isLoading, packs.length, onTotalPacksChange]);

    const themeCounts = useMemo(() => {
        const counts: Record<PackThemeId, number> = {
            todos: packs.length,
            gaming: 0,
            computacion: 0,
            movil: 0,
            'audio-video': 0,
            hogar: 0,
            redes: 0,
        };
        for (const theme of PACK_THEMES) {
            if (theme.id === 'todos') continue;
            counts[theme.id] = packs.filter((pack) => matchesTheme(pack, theme)).length;
        }
        return counts;
    }, [packs]);

    const visibleThemes = useMemo(
        () => PACK_THEMES.filter((theme) => theme.id === 'todos' || themeCounts[theme.id] > 0),
        [themeCounts]
    );

    const sortedPacks = useMemo(() => {
        const selected = PACK_THEMES.find((t) => t.id === activeTheme) ?? PACK_THEMES[0];
        const filtered = packs.filter((pack) => matchesTheme(pack, selected));

        if (sortBy === 'featured') return filtered;

        return [...filtered].sort((a, b) => {
            if (sortBy === 'discount-desc') {
                const pctA = a.precioNormalTotal > 0 ? a.montoAhorro / a.precioNormalTotal : 0;
                const pctB = b.precioNormalTotal > 0 ? b.montoAhorro / b.precioNormalTotal : 0;
                return pctB - pctA;
            }
            if (sortBy === 'price-asc') {
                return a.precioPackFinal - b.precioPackFinal;
            }
            return b.precioPackFinal - a.precioPackFinal;
        });
    }, [packs, activeTheme, sortBy]);

    const handleAddPack = async (pack: PackApi) => {
        if (!isAuthenticated) {
            navigate('/login');
            return;
        }
        const res = await addPackToCart(pack.id, 1);
        if (res.success) {
            showSuccess(`${pack.nombre} agregado al carrito`);
        } else {
            showError(res.error || 'No se pudo agregar el pack al carrito');
        }
    };

    if (isLoading) {
        return (
            <div className={styles.wrapper} role="status" aria-live="polite">
                <p className={styles.statusText}>Cargando packs promocionales…</p>
            </div>
        );
    }

    if (packs.length === 0) {
        return (
            <div className={styles.wrapper}>
                <p className={styles.statusText}>
                    No hay packs promocionales activos en este momento.
                </p>
            </div>
        );
    }

    return (
        <div className={styles.wrapper}>
            <div className={styles.toolbar}>
                {visibleThemes.length > 2 && (
                    <div
                        className={styles.filterBar}
                        role="group"
                        aria-label="Filtrar packs por temática"
                    >
                        {visibleThemes.map((theme) => {
                            const isActive = activeTheme === theme.id;
                            return (
                                <button
                                    key={theme.id}
                                    type="button"
                                    className={`${styles.filterChip} ${isActive ? styles.filterChipActive : ''}`}
                                    aria-pressed={isActive}
                                    onClick={() => setActiveTheme(theme.id)}
                                >
                                    <span>{theme.label}</span>
                                    <span className={styles.chipCount}>
                                        {themeCounts[theme.id]}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}

                <div className={styles.sortControl}>
                    <label htmlFor="packs-sort-select" className={styles.sortLabel}>
                        Ordenar por:
                    </label>
                    <div className={styles.sortSelectSlot}>
                        <Select
                            id="packs-sort-select"
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as PackSortId)}
                        >
                            <option value="featured">Más relevantes</option>
                            <option value="discount-desc">Mayor descuento</option>
                            <option value="price-asc">Precio: menor a mayor</option>
                            <option value="price-desc">Precio: mayor a menor</option>
                        </Select>
                    </div>
                </div>
            </div>

            {sortedPacks.length > 0 ? (
                <PacksSection
                    ariaLabel="Packs promocionales"
                    packs={sortedPacks}
                    onAddPack={isAdmin ? undefined : handleAddPack}
                    enableDetailModal
                    embedded
                />
            ) : (
                <p className={styles.statusText}>
                    No se encontraron packs para esta temática.
                </p>
            )}
        </div>
    );
}

export default PacksCategoryShowcase;
