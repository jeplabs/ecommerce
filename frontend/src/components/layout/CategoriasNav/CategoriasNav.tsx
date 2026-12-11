import { useCategorias } from '@/features/catalog';
import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { CategoryApi } from '@/features/catalog';
import { useEscapeKey } from '@/hooks';
import styles from './CategoriasNav.module.css';

const buildCategoryPath = (parentPath: string, categoria: CategoryApi): string =>
    `${parentPath}/${categoria.slug || categoria.id}`;

/**
 * Calcula la profundidad máxima de un nodo de categoría (incluyéndose a sí mismo = 1).
 * - 2–3 niveles: grid clásico centrado (sin cambios respecto al diseño original).
 * - 4–5+ niveles: layout de 2 paneles (sidebar Nivel 2 + panel derecho Nivel 3 → 4 → 5).
 */
export function getCategoryTreeDepth(cat: CategoryApi): number {
    const children = cat.subcategorias;
    if (!children || children.length === 0) return 1;
    return 1 + Math.max(...children.map(getCategoryTreeDepth));
}

type MegaMenuBranchProps = {
    nodes: CategoryApi[];
    parentPath: string;
    depth?: number;
    onNavigate: () => void;
};

const MegaMenuBranch = ({ nodes, parentPath, depth = 0, onNavigate }: MegaMenuBranchProps) => {
    if (nodes.length === 0) return null;

    return (
        <ul className={depth === 0 ? styles.megaSubList : styles.megaDeepList}>
            {nodes.map((node) => {
                const nodePath = buildCategoryPath(parentPath, node);
                const children = node.subcategorias || [];

                return (
                    <li key={node.id}>
                        <Link
                            to={nodePath}
                            className={depth === 0 ? styles.megaSubLink : styles.megaDeepLink}
                            onClick={onNavigate}
                        >
                            {node.nombre}
                        </Link>
                        {children.length > 0 && (
                            <MegaMenuBranch
                                nodes={children}
                                parentPath={nodePath}
                                depth={depth + 1}
                                onNavigate={onNavigate}
                            />
                        )}
                    </li>
                );
            })}
        </ul>
    );
};

type MegaMenuColumnProps = {
    cat: CategoryApi;
    parentPath: string;
    onNavigate: () => void;
};

const MegaMenuColumn = ({ cat, parentPath, onNavigate }: MegaMenuColumnProps) => {
    const hijos = cat.subcategorias || [];
    const currentPath = buildCategoryPath(parentPath, cat);

    return (
        <div className={styles.megaColumn}>
            <Link to={currentPath} className={styles.megaColTitle} onClick={onNavigate}>
                {cat.nombre}
            </Link>
            <MegaMenuBranch nodes={hijos} parentPath={currentPath} onNavigate={onNavigate} />
        </div>
    );
};

type MegaMenuTwoPaneProps = {
    rootCat: CategoryApi;
    parentPath: string;
    onNavigate: () => void;
};

const MegaMenuTwoPane = ({ rootCat, parentPath, onNavigate }: MegaMenuTwoPaneProps) => {
    const level2Items = rootCat.subcategorias || [];
    const [activeLevel2Id, setActiveLevel2Id] = useState<number | null>(
        level2Items[0]?.id ?? null
    );

    const activeLevel2 =
        level2Items.find((item) => item.id === activeLevel2Id) ?? level2Items[0] ?? null;

    if (!activeLevel2) return null;

    const activeLevel2Path = buildCategoryPath(parentPath, activeLevel2);
    const level3Items = activeLevel2.subcategorias || [];

    // Si al menos una subcategoría Nivel 3 tiene ramificaciones (Nivel 4/5),
    // todas las hermanas Nivel 3 se muestran como columnas con título azul para mantener
    // consistencia de nivel. Si ninguna tiene hijos, todas se muestran como enlaces grises.
    const hasDeepBranches = level3Items.some(
        (item) => item.subcategorias && item.subcategorias.length > 0
    );

    return (
        <div className={styles.megaTwoPane}>
            <ul className={styles.megaSidebar} aria-label={`Subcategorías de ${rootCat.nombre}`}>
                {level2Items.map((sub) => {
                    const isActive = sub.id === activeLevel2.id;
                    const subPath = buildCategoryPath(parentPath, sub);
                    const hasChildren = Boolean(sub.subcategorias && sub.subcategorias.length > 0);

                    return (
                        <li key={sub.id}>
                            <Link
                                to={subPath}
                                className={clsx(
                                    styles.megaSidebarLink,
                                    isActive && styles.megaSidebarLinkActive
                                )}
                                data-active={isActive ? 'true' : undefined}
                                onPointerEnter={() => setActiveLevel2Id(sub.id)}
                                onFocus={() => setActiveLevel2Id(sub.id)}
                                onClick={onNavigate}
                            >
                                <span>{sub.nombre}</span>
                                {hasChildren && (
                                    <span
                                        className={clsx(
                                            'material-symbols-outlined',
                                            styles.megaSidebarChevron
                                        )}
                                        aria-hidden="true"
                                    >
                                        chevron_right
                                    </span>
                                )}
                            </Link>
                        </li>
                    );
                })}
            </ul>

            <div className={styles.megaRightPane}>
                <div className={styles.megaRightHeader}>
                    <Link
                        to={activeLevel2Path}
                        className={styles.megaRightTitle}
                        onClick={onNavigate}
                    >
                        {activeLevel2.nombre}
                    </Link>
                    <Link
                        to={activeLevel2Path}
                        className={styles.megaViewAllLink}
                        onClick={onNavigate}
                    >
                        Ver todo →
                    </Link>
                </div>

                {level3Items.length === 0 ? (
                    <p className={styles.megaEmptyBranch}>
                        Explora todos los productos disponibles en {activeLevel2.nombre}.
                    </p>
                ) : !hasDeepBranches ? (
                    <ul className={styles.megaLeafOnlyGrid}>
                        {level3Items.map((leaf) => (
                            <li key={leaf.id}>
                                <Link
                                    to={buildCategoryPath(activeLevel2Path, leaf)}
                                    className={styles.megaSubLink}
                                    onClick={onNavigate}
                                >
                                    {leaf.nombre}
                                </Link>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className={styles.megaRightGrid}>
                        {level3Items.map((lvl3) => (
                            <MegaMenuColumn
                                key={lvl3.id}
                                cat={lvl3}
                                parentPath={activeLevel2Path}
                                onNavigate={onNavigate}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

type DrawerItemProps = {
    cat: CategoryApi;
    parentPath: string;
    depth?: number;
    onClose?: () => void;
};

const DrawerItem = ({ cat, parentPath, depth = 0, onClose }: DrawerItemProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const hijos = cat.subcategorias || [];
    const currentPath = buildCategoryPath(parentPath, cat);

    const handleLinkClick = () => {
        if (onClose) onClose();
    };

    const handleToggle = () => {
        setIsOpen((prev) => !prev);
    };

    return (
        <li className={styles.drawerItem}>
            <div
                className={clsx(styles.drawerRow, depth > 0 && styles.drawerRowNested)}
                style={{ '--drawer-depth': depth } as CSSProperties}
                onClick={hijos.length > 0 ? handleToggle : undefined}
            >
                <Link
                    to={currentPath}
                    className={styles.drawerLink}
                    onClick={(e) => {
                        e.stopPropagation();
                        handleLinkClick();
                    }}
                >
                    {cat.nombre}
                </Link>
                {hijos.length > 0 && (
                    <button
                        type="button"
                        className={styles.drawerToggle}
                        aria-label={
                            isOpen
                                ? `Ocultar subcategorías de ${cat.nombre}`
                                : `Mostrar subcategorías de ${cat.nombre}`
                        }
                        aria-expanded={isOpen}
                        onClick={(e) => {
                            e.stopPropagation();
                            handleToggle();
                        }}
                    >
                        <span
                            className={clsx(
                                'material-symbols-outlined',
                                styles.toggleIcon,
                                isOpen && styles.toggleIconRotated
                            )}
                            aria-hidden="true"
                        >
                            {isOpen ? 'expand_less' : 'expand_more'}
                        </span>
                    </button>
                )}
            </div>
            {hijos.length > 0 && (
                <ul className={clsx(styles.drawerSub, isOpen && styles.drawerSubOpen)}>
                    {hijos.map((hijo) => (
                        <DrawerItem
                            key={hijo.id}
                            cat={hijo}
                            parentPath={currentPath}
                            depth={depth + 1}
                            onClose={onClose}
                        />
                    ))}
                </ul>
            )}
        </li>
    );
};

const CategoriasNav = () => {
    const { arbolCategorias, loading } = useCategorias();
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [openCategory, setOpenCategory] = useState<number | null>(null);

    const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clearTimers = useCallback(() => {
        if (openTimerRef.current) {
            clearTimeout(openTimerRef.current);
            openTimerRef.current = null;
        }
        if (closeTimerRef.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
        }
    }, []);

    const closeMenu = useCallback(() => {
        clearTimers();
        setOpenCategory(null);
    }, [clearTimers]);

    const openMenu = useCallback((catId: number) => {
        if (openTimerRef.current) clearTimeout(openTimerRef.current);
        if (closeTimerRef.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
        }
        openTimerRef.current = setTimeout(() => setOpenCategory(catId), 120);
    }, []);

    const scheduleCloseMenu = useCallback(() => {
        if (openTimerRef.current) {
            clearTimeout(openTimerRef.current);
            openTimerRef.current = null;
        }
        if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
        closeTimerRef.current = setTimeout(closeMenu, 250);
    }, [closeMenu]);

    useEffect(() => clearTimers, [clearTimers]);

    useEscapeKey(() => {
        closeMenu();
        setIsDrawerOpen(false);
    });

    useEffect(() => {
        if (isDrawerOpen) {
            const scrollY = window.scrollY;

            window.scrollTo(0, 0);

            document.body.style.overflow = 'hidden';
            document.body.style.position = 'fixed';
            document.body.style.width = '100%';
            document.body.style.top = `-${scrollY}px`;

            return () => {
                document.body.style.overflow = '';
                document.body.style.position = '';
                document.body.style.width = '';
                document.body.style.top = '';
                window.scrollTo(0, scrollY);
            };
        }

        document.body.style.overflow = '';
        document.body.style.position = '';
        document.body.style.width = '';
        document.body.style.top = '';
        return undefined;
    }, [isDrawerOpen]);

    if (loading || !arbolCategorias || arbolCategorias.length === 0) {
        return (
            <div className={styles.root}>
                <div className={styles.desktopNav} aria-hidden="true">
                    <div className={styles.categoriasContainer} />
                </div>
            </div>
        );
    }

    return (
        <nav className={styles.root} aria-label="Categorías de productos">
            <div className={styles.desktopNav}>
                <div className={styles.categoriasContainer}>
                    <ul className={styles.categoriasLista}>
                        {arbolCategorias.map((cat) => {
                            const hasSubcategorias = Boolean(
                                cat.subcategorias && cat.subcategorias.length > 0
                            );
                            const useTwoPaneLayout =
                                hasSubcategorias && getCategoryTreeDepth(cat) >= 4;
                            const rootPath = `/categoria/${cat.slug || cat.id}`;

                            return (
                                <li
                                    key={cat.id}
                                    className={styles.catItem}
                                    onPointerEnter={() => openMenu(cat.id)}
                                    onPointerLeave={scheduleCloseMenu}
                                >
                                    <Link
                                        to={rootPath}
                                        className={clsx(
                                            styles.catLink,
                                            openCategory === cat.id && styles.catLinkOpen
                                        )}
                                        onClick={closeMenu}
                                    >
                                        {cat.nombre}
                                    </Link>

                                    {hasSubcategorias && (
                                        <div
                                            className={clsx(
                                                styles.megaPanel,
                                                useTwoPaneLayout && styles.megaPanelTwoPane,
                                                openCategory === cat.id && styles.megaPanelOpen
                                            )}
                                        >
                                            {useTwoPaneLayout ? (
                                                <MegaMenuTwoPane
                                                    rootCat={cat}
                                                    parentPath={rootPath}
                                                    onNavigate={closeMenu}
                                                />
                                            ) : (
                                                <div className={styles.megaPanelContent}>
                                                    {cat.subcategorias!.map((sub) => (
                                                        <MegaMenuColumn
                                                            key={sub.id}
                                                            cat={sub}
                                                            parentPath={rootPath}
                                                            onNavigate={closeMenu}
                                                        />
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </div>

            <button
                type="button"
                className={styles.mobileTrigger}
                onClick={() => setIsDrawerOpen(true)}
                aria-label="Abrir menú de categorías"
                aria-expanded={isDrawerOpen}
            >
                <span className="material-symbols-outlined" aria-hidden="true">
                    menu
                </span>
                <span>Ver Categorías</span>
            </button>

            <div
                className={clsx(styles.drawerOverlay, isDrawerOpen && styles.drawerOverlayActive)}
                onClick={() => setIsDrawerOpen(false)}
            />
            <div className={clsx(styles.drawerMenu, isDrawerOpen && styles.drawerMenuActive)}>
                <div className={styles.drawerHeader}>
                    <span className={styles.drawerTitle}>Categorías</span>
                    <button
                        type="button"
                        className={styles.drawerClose}
                        onClick={() => setIsDrawerOpen(false)}
                        aria-label="Cerrar menú de categorías"
                    >
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </div>
                <div className={styles.drawerContent}>
                    <ul className={styles.drawerList}>
                        {arbolCategorias.map((cat) => (
                            <DrawerItem
                                key={cat.id}
                                cat={cat}
                                parentPath="/categoria"
                                depth={0}
                                onClose={() => setIsDrawerOpen(false)}
                            />
                        ))}
                    </ul>
                </div>
            </div>
        </nav>
    );
};

export default CategoriasNav;
