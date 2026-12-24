export type AdminPromotionTab = 'catalogo' | 'packs' | 'cupones' | 'medios-pago';

export interface AdminPromotionTabMeta {
    id: AdminPromotionTab;
    label: string;
    description: string;
    createLabel: string;
    path: string;
}

export const ADMIN_PROMOTION_TABS: AdminPromotionTabMeta[] = [
    {
        id: 'catalogo',
        label: 'Catálogo',
        description:
            'Crea campañas programadas por fecha y aplícalas a productos o categorías completas.',
        createLabel: '+ Nueva Promoción',
        path: '/admin/promociones/catalogo',
    },
    {
        id: 'packs',
        label: 'Packs y Combos',
        description:
            'Arma paquetes virtuales de productos con descuento automático sin duplicar SKUs.',
        createLabel: '+ Nuevo Pack',
        path: '/admin/promociones/packs',
    },
    {
        id: 'cupones',
        label: 'Cupones y Reglas',
        description:
            'Administra códigos promocionales, descuentos automáticos de carrito y envío gratis promocional.',
        createLabel: '+ Nuevo Cupón / Regla',
        path: '/admin/promociones/cupones',
    },
    {
        id: 'medios-pago',
        label: 'Medios de Pago',
        description:
            'Configura descuentos porcentuales vigentes según pasarela o método de pago seleccionado.',
        createLabel: '+ Nueva Promo de Pago',
        path: '/admin/promociones/medios-pago',
    },
];

export const ADMIN_PROMOTION_TAB_META: Record<AdminPromotionTab, AdminPromotionTabMeta> = {
    catalogo: ADMIN_PROMOTION_TABS[0]!,
    packs: ADMIN_PROMOTION_TABS[1]!,
    cupones: ADMIN_PROMOTION_TABS[2]!,
    'medios-pago': ADMIN_PROMOTION_TABS[3]!,
};

export function adminPromotionTabPath(tab: AdminPromotionTab): string {
    return ADMIN_PROMOTION_TAB_META[tab].path;
}

export function adminPromotionTabFromPathname(pathname: string): AdminPromotionTab {
    const clean = pathname.replace(/\/+$/, '').toLowerCase();
    if (clean.endsWith('/packs')) return 'packs';
    if (clean.endsWith('/cupones')) return 'cupones';
    if (clean.endsWith('/medios-pago')) return 'medios-pago';
    return 'catalogo';
}
