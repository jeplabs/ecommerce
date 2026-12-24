/**
 * Fábrica centralizada de Query Keys para TanStack Query.
 * Garantiza invalidaciones jerárquicas consistentes en toda la aplicación.
 */
export const queryKeys = {
    config: ['config'] as const,
    categories: {
        all: ['categories'] as const,
        tree: () => [...queryKeys.categories.all, 'tree'] as const,
    },
    products: {
        all: ['products'] as const,
        publicList: (params: string) => [...queryKeys.products.all, 'public', params] as const,
        byCategory: (categoriaId: number, size: number) =>
            [...queryKeys.products.all, 'by-category', categoriaId, size] as const,
        detailSlug: (slug: string) => [...queryKeys.products.all, 'slug', slug] as const,
        detailId: (id: number) => [...queryKeys.products.all, 'id', id] as const,
        adminList: (params: Record<string, unknown>) =>
            [...queryKeys.products.all, 'admin', params] as const,
        adminByStatus: (estado: string) =>
            [...queryKeys.products.all, 'admin-status', estado] as const,
        adminDetail: (id: number) => [...queryKeys.products.all, 'admin-detail', id] as const,
    },
    banners: {
        all: ['banners'] as const,
        public: (seccion: string) => [...queryKeys.banners.all, 'public', seccion] as const,
        admin: (seccion?: string) =>
            [...queryKeys.banners.all, 'admin', seccion ?? 'ALL'] as const,
    },
    synonyms: {
        all: ['synonyms'] as const,
        admin: () => [...queryKeys.synonyms.all, 'admin'] as const,
    },
    branches: {
        all: ['branches'] as const,
        public: () => [...queryKeys.branches.all, 'public'] as const,
        admin: () => [...queryKeys.branches.all, 'admin'] as const,
    },
    orders: {
        all: ['orders'] as const,
        myList: (page: number, size: number) =>
            [...queryKeys.orders.all, 'mine', page, size] as const,
        myDetail: (id: number) => [...queryKeys.orders.all, 'detail', id] as const,
        adminList: (params: Record<string, unknown>) =>
            [...queryKeys.orders.all, 'admin', params] as const,
    },
    profile: {
        all: ['profile'] as const,
        me: () => [...queryKeys.profile.all, 'me'] as const,
        addresses: () => [...queryKeys.profile.all, 'addresses'] as const,
    },
    shipping: {
        all: ['shipping'] as const,
        options: (subtotal: number, formaPagoEnvio: string) =>
            [...queryKeys.shipping.all, 'options', subtotal, formaPagoEnvio] as const,
    },
    cart: {
        all: ['cart'] as const,
        checkoutPreview: (params: Record<string, unknown>) =>
            [...queryKeys.cart.all, 'checkout-preview', params] as const,
    },
    favorites: {
        all: ['favorites'] as const,
        ids: () => [...queryKeys.favorites.all, 'ids'] as const,
        page: (page: number, size: number) =>
            [...queryKeys.favorites.all, 'page', page, size] as const,
    },
    users: {
        all: ['users'] as const,
        adminList: () => [...queryKeys.users.all, 'admin'] as const,
        adminDetail: (id: number) => [...queryKeys.users.all, 'admin', id] as const,
    },
    dashboard: {
        all: ['dashboard'] as const,
        stats: () => [...queryKeys.dashboard.all, 'stats'] as const,
    },
    promotions: {
        all: ['promotions'] as const,
        public: () => [...queryKeys.promotions.all, 'public'] as const,
        admin: (estado?: string) =>
            [...queryKeys.promotions.all, 'admin', estado ?? 'ALL'] as const,
        adminDetail: (id: number) => [...queryKeys.promotions.all, 'admin', id] as const,
    },
    packs: {
        all: ['packs'] as const,
        public: () => [...queryKeys.packs.all, 'public'] as const,
        byProduct: (productoId: number) => [...queryKeys.packs.all, 'product', productoId] as const,
        admin: (estado?: string) => [...queryKeys.packs.all, 'admin', estado ?? 'ALL'] as const,
        adminDetail: (id: number) => [...queryKeys.packs.all, 'admin', id] as const,
    },
    coupons: {
        all: ['coupons'] as const,
        admin: (estado?: string) => [...queryKeys.coupons.all, 'admin', estado ?? 'ALL'] as const,
        adminDetail: (id: number) => [...queryKeys.coupons.all, 'admin', id] as const,
    },
    paymentPromotions: {
        all: ['payment-promotions'] as const,
        public: () => [...queryKeys.paymentPromotions.all, 'public'] as const,
        admin: (estado?: string) =>
            [...queryKeys.paymentPromotions.all, 'admin', estado ?? 'ALL'] as const,
        adminDetail: (id: number) =>
            [...queryKeys.paymentPromotions.all, 'admin', id] as const,
    },
};
