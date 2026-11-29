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
        adminList: (params: Record<string, unknown>) =>
            [...queryKeys.orders.all, 'admin', params] as const,
    },
    cart: {
        all: ['cart'] as const,
    },
    favorites: {
        all: ['favorites'] as const,
        ids: () => [...queryKeys.favorites.all, 'ids'] as const,
        page: (page: number, size: number) =>
            [...queryKeys.favorites.all, 'page', page, size] as const,
    },
};
