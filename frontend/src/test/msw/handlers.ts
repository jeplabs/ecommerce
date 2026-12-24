import { http, HttpResponse } from 'msw';
import { API_BASE } from './constants';
import {
    createDynamicBanner,
    deleteDynamicBanner,
    findDynamicBanner,
    getDynamicBanners,
    reorderDynamicBanners,
    toggleActivoDynamicBanner,
    updateDynamicBanner,
} from './fixtures/banners-registry';
import type { BannerSection } from '@/features/banners';
import {
    createDynamicPromotion,
    deleteDynamicPromotion,
    getDynamicPromotionById,
    getDynamicPromotions,
    getDynamicPublicPromotions,
    toggleDynamicPromotion,
    updateDynamicPromotion,
} from './fixtures/promotions-registry';
import type {
    CreateCouponRequest,
    CreatePackRequest,
    CreatePaymentPromotionRequest,
    CreatePromotionRequest,
    UpdateCouponRequest,
    UpdatePackRequest,
    UpdatePaymentPromotionRequest,
    UpdatePromotionRequest,
} from '@/features/promotions';
import {
    buildDynamicCheckoutPreview,
    createDynamicCoupon,
    createDynamicPack,
    createDynamicPaymentPromotion,
    deleteDynamicCoupon,
    deleteDynamicPack,
    deleteDynamicPaymentPromotion,
    findDynamicCouponByCode,
    getDynamicAdminCoupons,
    getDynamicAdminPacks,
    getDynamicAdminPaymentPromotions,
    getDynamicCouponById,
    getDynamicPackById,
    getDynamicPacksByProduct,
    getDynamicPaymentPromotionById,
    getDynamicPublicPacks,
    getDynamicPublicPaymentPromotions,
    setActiveCartCouponCode,
    toggleDynamicCoupon,
    toggleDynamicPack,
    toggleDynamicPaymentPromotion,
    updateDynamicCoupon,
    updateDynamicPack,
    updateDynamicPaymentPromotion,
} from './fixtures/promotions-engine-registry';
import {
    isEmailTaken,
    registerDynamicAuthUser,
    resetDynamicAuthUsers,
    tryDynamicLogin,
} from './fixtures/auth-registry';
import {
    MOCK_ADMIN_EMAIL,
    MOCK_LOGIN_EMAIL,
    MOCK_LOGIN_PASSWORD,
    createMockRegisteredUser,
    mockAdminAuthTokenResponse,
    mockAuthTokenResponse,
} from './fixtures/auth';
import {
    addDynamicOrder,
    getLatestDynamicOrder, 
    cancelDynamicOrder,
    findDynamicOrder,
    getDynamicOrdersAdminPage,
    getDynamicOrdersPage,
    resetDynamicOrders,
    updateDynamicOrderComprobante,
    updateDynamicOrderStatusAdmin,
} from './fixtures/orders-registry';
import type { AddressApi } from '@/features/profile';
import {
    createDynamicAddress,
    deleteDynamicAddress,
    getDynamicAddresses,
    resetDynamicAddresses,
    setDynamicPrincipal,
    updateDynamicAddress,
} from './fixtures/address-registry';
import {
    getDynamicProfile,
    resetDynamicProfile,
    updateDynamicProfile,
    updateDynamicPassword,
} from './fixtures/profile-registry';
import {
    addDynamicCartItem,
    clearDynamicCart,
    getDynamicCart,
    removeDynamicCartItem,
    resetDynamicCart,
    updateDynamicCartItem,
} from './fixtures/cart-registry';
import { mockCategories } from './fixtures/categories';
import { mockCreatedOrder } from './fixtures/orders';
import {
    addDynamicProductImages,
    createDynamicProduct,
    deleteDynamicProduct,
    deleteDynamicProductImage,
    findDynamicProductAdminById,
    findDynamicProductById,
    findDynamicProductBySlug,
    getDynamicProductImages,
    getDynamicPublicProducts,
    mockDynamicAdminProductsPage,
    resetDynamicProducts,
    setDynamicProductMainImage,
    updateDynamicProduct,
    updateDynamicProductPrice,
    updateDynamicProductStatus,
} from './fixtures/products-registry';
import {
    findDynamicUser,
    getDynamicUsers,
    resetDynamicUsers,
    updateDynamicUserEstado,
    updateDynamicUserRol,
} from './fixtures/users-registry';
import {
    addDynamicFavorite,
    getDynamicFavoriteIds,
    getDynamicFavoritesPage,
    removeDynamicFavorite,
    resetDynamicFavorites,
} from './fixtures/favorites-registry';
import { mockShippingOptions } from './fixtures/shipping';
import {
    activarDynamicBranch,
    createDynamicBranch,
    desactivarDynamicBranch,
    findDynamicBranch,
    getDynamicBranches,
    resetDynamicBranches,
    updateDynamicBranch,
} from './fixtures/branches-registry';
import {
    createDynamicSynonym,
    deleteDynamicSynonym,
    findDynamicSynonym,
    getDynamicSynonyms,
    matchesProductSearch,
    resetDynamicSynonyms,
    toggleDynamicSynonymStatus,
    updateDynamicSynonym,
} from './fixtures/synonyms-registry';
import type { SaveSearchSynonymRequest } from '@/features/catalog';

export { resetDynamicAuthUsers, resetDynamicCart, resetDynamicAddresses, resetDynamicOrders, resetDynamicProfile, resetDynamicProducts, resetDynamicUsers, resetDynamicFavorites, resetDynamicBranches, resetDynamicSynonyms };

function resolveLogin(body: { email?: string; password?: string }) {
    if (body.email === MOCK_LOGIN_EMAIL && body.password === MOCK_LOGIN_PASSWORD) {
        return mockAuthTokenResponse;
    }

    if (body.email === MOCK_ADMIN_EMAIL && body.password === MOCK_LOGIN_PASSWORD) {
        return mockAdminAuthTokenResponse;
    }

    if (body.email && body.password) {
        return tryDynamicLogin(body.email, body.password);
    }

    return null;
}

export const handlers = [
    http.get(`${API_BASE}/api/config`, () => {
        return HttpResponse.json({
            moneda: {
                codigo: 'GTQ',
                simbolo: 'Q',
                nombre: 'Quetzal',
                locale: 'es-GT',
                decimales: 2,
            },
            montoMinimoEnvioGratis: 500.0,
            storageProvider: 'cloudinary',
            paisCodigo: 'GT',
            paisNombre: 'Guatemala',
            porcentajeIva: 0.12,
        });
    }),

    http.get(`${API_BASE}/api/categorias`, () => {
        return HttpResponse.json(mockCategories);
    }),

    http.post(`${API_BASE}/api/categorias`, async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as { nombre?: string; parentId?: number | null };
        const id = Date.now();
        const slug = (body.nombre || 'categoria').toLowerCase().replace(/\s+/g, '-');
        const created = {
            id,
            nombre: body.nombre || 'Nueva categoría',
            slug,
            parentId: body.parentId ?? null,
            subcategorias: [],
        };
        return HttpResponse.json(created, { status: 201 });
    }),

    http.patch(`${API_BASE}/api/categorias/:id`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json().catch(() => ({}))) as { nombre?: string; parentId?: number | null };
        const updated = {
            id,
            nombre: body.nombre || 'Categoría actualizada',
            slug: (body.nombre || 'categoria').toLowerCase().replace(/\s+/g, '-'),
            parentId: body.parentId ?? null,
            subcategorias: [],
        };
        return HttpResponse.json(updated);
    }),

    http.delete(`${API_BASE}/api/categorias/:id`, ({ params }) => {
        const id = Number(params.id);
        const findCategory = (
            nodes: typeof mockCategories
        ): (typeof mockCategories)[number] | undefined => {
            for (const node of nodes) {
                if (node.id === id) return node;
                if (node.subcategorias?.length) {
                    const found = findCategory(node.subcategorias);
                    if (found) return found;
                }
            }
            return undefined;
        };

        const category = findCategory(mockCategories);
        const subCount = category?.subcategorias?.length ?? 0;
        if (subCount > 0) {
            const detalle =
                subCount === 1
                    ? '1 subcategoría. Muévela o elimínala primero.'
                    : `${subCount} subcategorías. Muévelas o elimínalas primero.`;
            return HttpResponse.json(
                {
                    error: `No se puede eliminar la categoría «${category?.nombre ?? id}» porque contiene ${detalle}`,
                    codigo: 'CATEGORIA_CON_SUBCATEGORIAS',
                },
                { status: 409 }
            );
        }

        const productCount = mockDynamicAdminProductsPage({ categoriaId: id }).totalElements;
        if (productCount > 0) {
            const detalle =
                productCount === 1
                    ? '1 producto asociado. Reasigna el producto antes de eliminar.'
                    : `${productCount} productos asociados. Reasigna los productos antes de eliminar.`;
            return HttpResponse.json(
                {
                    error: `No se puede eliminar la categoría «${category?.nombre ?? id}» porque tiene ${detalle}`,
                    codigo: 'CATEGORIA_CON_PRODUCTOS',
                },
                { status: 409 }
            );
        }

        return new HttpResponse(null, { status: 204 });
    }),

    http.get(`${API_BASE}/api/admin/busqueda/sinonimos`, () => {
        return HttpResponse.json(getDynamicSynonyms());
    }),

    http.get(`${API_BASE}/api/admin/busqueda/sinonimos/:id`, ({ params }) => {
        const id = Number(params.id);
        const found = findDynamicSynonym(id);
        if (!found) {
            return HttpResponse.json(
                { error: `Grupo de sinónimos no encontrado con ID: ${id}` },
                { status: 404 }
            );
        }
        return HttpResponse.json(found);
    }),

    http.post(`${API_BASE}/api/admin/busqueda/sinonimos`, async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as SaveSearchSynonymRequest;
        try {
            const created = createDynamicSynonym(body);
            return HttpResponse.json(created, { status: 201 });
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Datos inválidos';
            return HttpResponse.json({ error: message }, { status: 400 });
        }
    }),

    http.put(`${API_BASE}/api/admin/busqueda/sinonimos/:id`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json().catch(() => ({}))) as SaveSearchSynonymRequest;
        try {
            const updated = updateDynamicSynonym(id, body);
            if (!updated) {
                return HttpResponse.json(
                    { error: `Grupo de sinónimos no encontrado con ID: ${id}` },
                    { status: 404 }
                );
            }
            return HttpResponse.json(updated);
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Datos inválidos';
            return HttpResponse.json({ error: message }, { status: 400 });
        }
    }),

    http.patch(`${API_BASE}/api/admin/busqueda/sinonimos/:id/estado`, ({ params }) => {
        const id = Number(params.id);
        const updated = toggleDynamicSynonymStatus(id);
        if (!updated) {
            return HttpResponse.json(
                { error: `Grupo de sinónimos no encontrado con ID: ${id}` },
                { status: 404 }
            );
        }
        return HttpResponse.json(updated);
    }),

    http.delete(`${API_BASE}/api/admin/busqueda/sinonimos/:id`, ({ params }) => {
        const id = Number(params.id);
        const deleted = deleteDynamicSynonym(id);
        if (!deleted) {
            return HttpResponse.json(
                { error: `Grupo de sinónimos no encontrado con ID: ${id}` },
                { status: 404 }
            );
        }
        return new HttpResponse(null, { status: 204 });
    }),

    http.get(`${API_BASE}/api/productos`, ({ request }) => {
        const url = new URL(request.url);
        const categoriaId = url.searchParams.get('categoriaId');
        const sort = url.searchParams.get('sort');
        const page = Math.max(0, Number(url.searchParams.get('page') || 0));
        const size = Math.max(1, Number(url.searchParams.get('size') || 12));
        const search = (url.searchParams.get('search') || url.searchParams.get('nombre') || '').trim().toLowerCase();
        const enPromocion = url.searchParams.get('enPromocion') === 'true';

        let items = getDynamicPublicProducts();

        if (enPromocion) {
            items = items.filter((p) => Boolean(p.tienePromocion));
        }

        if (categoriaId) {
            const id = Number(categoriaId);
            if (Number.isFinite(id)) {
                items = items.filter((product) =>
                    product.categorias.some((category) => category.id === id)
                );
            }
        }

        if (search) {
            items = items.filter((p) => matchesProductSearch(p, search));
        }

        if (sort) {
            const [field, direction] = sort.split(',');
            const isDesc = direction === 'desc';
            items = [...items].sort((a, b) => {
                if (field === 'relevancia') {
                    return 0;
                }
                if (field === 'precioVenta' || field === 'precio' || field === 'price') {
                    return isDesc ? (b.precioVenta || 0) - (a.precioVenta || 0) : (a.precioVenta || 0) - (b.precioVenta || 0);
                }
                if (field === 'nombre' || field === 'name') {
                    return isDesc ? (b.nombre || '').localeCompare(a.nombre || '') : (a.nombre || '').localeCompare(b.nombre || '');
                }
                if (field === 'createdAt' || field === 'fecha' || field === 'recientes') {
                    const timeA = new Date(a.createdAt || 0).getTime();
                    const timeB = new Date(b.createdAt || 0).getTime();
                    return isDesc ? timeB - timeA : timeA - timeB;
                }
                return 0;
            });
        }

        const totalElements = items.length;
        const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size);
        const start = page * size;
        const pagedContent = items.slice(start, start + size);

        return HttpResponse.json({
            content: pagedContent,
            totalElements,
            totalPages,
            size,
            number: page,
            first: page === 0,
            last: totalPages === 0 || page >= totalPages - 1,
            empty: pagedContent.length === 0,
            numberOfElements: pagedContent.length,
            facets: {
                Marca: [{ matchValue: 'apple', displayLabel: 'Apple', count: 1 }],
            },
        });
    }),

    http.get(`${API_BASE}/api/productos/slug/:slug`, ({ params }) => {
        const slug = String(params.slug);
        const product = findDynamicProductBySlug(slug);

        if (product) {
            return HttpResponse.json(product);
        }

        return HttpResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
    }),

    http.get(`${API_BASE}/api/productos/admin`, ({ request }) => {
        const url = new URL(request.url);
        const estado = url.searchParams.get('estado') as
            | 'DISPONIBLE'
            | 'SIN_STOCK'
            | 'OCULTO'
            | 'DESCONTINUADO'
            | null;
        const nombre = url.searchParams.get('nombre') ?? undefined;
        const categoriaIdParam = url.searchParams.get('categoriaId');
        const categoriaId = categoriaIdParam != null ? Number(categoriaIdParam) : undefined;
        const page = Number(url.searchParams.get('page') ?? 0);
        const size = Number(url.searchParams.get('size') ?? 20);
        const sort = url.searchParams.get('sort') ?? undefined;

        return HttpResponse.json(
            mockDynamicAdminProductsPage({
                estado: estado || undefined,
                nombre,
                categoriaId: Number.isFinite(categoriaId) ? categoriaId : undefined,
                page,
                size,
                sort,
            })
        );
    }),

    http.get(`${API_BASE}/api/productos/admin/:id`, ({ params }) => {
        const id = Number(params.id);
        const product = findDynamicProductAdminById(id);

        if (product) {
            return HttpResponse.json(product);
        }

        return HttpResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
    }),

    http.get(`${API_BASE}/api/productos/:id`, ({ params }) => {
        const id = Number(params.id);
        const product = findDynamicProductById(id);

        if (product) {
            return HttpResponse.json(product);
        }

        return HttpResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
    }),

    http.post(`${API_BASE}/api/productos`, async ({ request }) => {
        const body = (await request.json()) as Parameters<typeof createDynamicProduct>[0];

        if (!body.sku || !body.nombre || !body.precio || !body.categoriaIds?.length) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        return HttpResponse.json(createDynamicProduct(body), { status: 201 });
    }),

    http.patch(`${API_BASE}/api/productos/:id`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json()) as Parameters<typeof updateDynamicProduct>[1];

        try {
            return HttpResponse.json(updateDynamicProduct(id, body));
        } catch {
            return HttpResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
        }
    }),

    http.patch(`${API_BASE}/api/productos/:id/precio`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json()) as {
            precioVenta?: number;
            precioCosto?: number;
            moneda?: string;
        };

        if (body.precioVenta == null) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        try {
            updateDynamicProductPrice(id, {
                precioVenta: body.precioVenta,
                precioCosto: body.precioCosto,
                moneda: body.moneda,
            });
            return HttpResponse.json(findDynamicProductById(id));
        } catch {
            return HttpResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
        }
    }),

    http.patch(`${API_BASE}/api/productos/:id/estado`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json()) as { estado?: string };

        if (!body.estado) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        try {
            return HttpResponse.json(
                updateDynamicProductStatus(
                    id,
                    body.estado as 'DISPONIBLE' | 'SIN_STOCK' | 'OCULTO' | 'DESCONTINUADO'
                )
            );
        } catch {
            return HttpResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
        }
    }),

    http.delete(`${API_BASE}/api/productos/:id`, ({ params }) => {
        const id = Number(params.id);

        try {
            deleteDynamicProduct(id);
            return new HttpResponse(null, { status: 204 });
        } catch {
            return HttpResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
        }
    }),

    http.get(`${API_BASE}/api/productos/:id/imagenes`, ({ params }) => {
        const id = Number(params.id);

        try {
            return HttpResponse.json(getDynamicProductImages(id));
        } catch {
            return HttpResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
        }
    }),

    http.get(`${API_BASE}/api/productos/admin/:id/imagenes`, ({ params }) => {
        const id = Number(params.id);

        try {
            return HttpResponse.json(getDynamicProductImages(id));
        } catch {
            return HttpResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
        }
    }),

    http.post(`${API_BASE}/api/productos/:id/imagenes`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json()) as { imagenesUrl?: string[] };

        if (!body.imagenesUrl?.length) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        try {
            return HttpResponse.json(addDynamicProductImages(id, body.imagenesUrl), { status: 201 });
        } catch {
            return HttpResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
        }
    }),

    http.delete(`${API_BASE}/api/productos/:productId/imagenes/:imageId`, ({ params }) => {
        const productId = Number(params.productId);
        const imageId = Number(params.imageId);

        try {
            deleteDynamicProductImage(productId, imageId);
            return new HttpResponse(null, { status: 204 });
        } catch {
            return HttpResponse.json({ error: 'Imagen no encontrada' }, { status: 404 });
        }
    }),

    http.patch(`${API_BASE}/api/productos/:productId/imagenes/:imageId/principal`, ({ params }) => {
        const productId = Number(params.productId);
        const imageId = Number(params.imageId);

        try {
            return HttpResponse.json(setDynamicProductMainImage(productId, imageId));
        } catch {
            return HttpResponse.json({ error: 'Imagen no encontrada' }, { status: 404 });
        }
    }),

    http.get(`${API_BASE}/api/usuarios/perfil`, () => {
        return HttpResponse.json(getDynamicProfile());
    }),

    http.patch(`${API_BASE}/api/usuarios/perfil`, async ({ request }) => {
        const body = (await request.json()) as {
            nombre?: string;
            apellido?: string;
            pais?: string;
        };

        if (!body.nombre || !body.apellido || !body.pais) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        return HttpResponse.json(
            updateDynamicProfile({
                nombre: body.nombre,
                apellido: body.apellido,
                pais: body.pais,
            })
        );
    }),

    http.patch(`${API_BASE}/api/usuarios/perfil/password`, async ({ request }) => {
        const body = (await request.json()) as {
            passwordActual?: string;
            password?: string;
        };

        if (!body.passwordActual || !body.password) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        try {
            return HttpResponse.json(
                updateDynamicPassword(body.passwordActual, body.password)
            );
        } catch {
            return HttpResponse.json(
                { error: 'Contraseña actual incorrecta' },
                { status: 400 }
            );
        }
    }),

    http.get(`${API_BASE}/api/direcciones`, () => {
        return HttpResponse.json(getDynamicAddresses());
    }),

    http.post(`${API_BASE}/api/direcciones`, async ({ request }) => {
        const body = (await request.json()) as Omit<AddressApi, 'id'>;

        try {
            return HttpResponse.json(createDynamicAddress(body), { status: 201 });
        } catch {
            return HttpResponse.json({ error: 'Error al crear dirección' }, { status: 400 });
        }
    }),

    http.patch(`${API_BASE}/api/direcciones/:id/principal`, ({ params }) => {
        const id = Number(params.id);

        try {
            return HttpResponse.json(setDynamicPrincipal(id));
        } catch {
            return HttpResponse.json({ error: 'Dirección no encontrada' }, { status: 404 });
        }
    }),

    http.patch(`${API_BASE}/api/direcciones/:id`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json()) as Partial<Omit<AddressApi, 'id'>>;

        try {
            return HttpResponse.json(updateDynamicAddress(id, body));
        } catch {
            return HttpResponse.json({ error: 'Dirección no encontrada' }, { status: 404 });
        }
    }),

    http.delete(`${API_BASE}/api/direcciones/:id`, ({ params }) => {
        const id = Number(params.id);

        try {
            deleteDynamicAddress(id);
            return new HttpResponse(null, { status: 204 });
        } catch {
            return HttpResponse.json({ error: 'Dirección no encontrada' }, { status: 404 });
        }
    }),

    http.get(`${API_BASE}/api/ordenes`, ({ request }) => {
        const url = new URL(request.url);
        const page = Number(url.searchParams.get('page') ?? 0);

        return HttpResponse.json(getDynamicOrdersPage(page));
    }),

    http.get(`${API_BASE}/api/ordenes/admin`, ({ request }) => {
        const url = new URL(request.url);
        const page = Number(url.searchParams.get('page') ?? 0);
        const size = Number(url.searchParams.get('size') ?? 10);
        const estado = url.searchParams.get('estado') as
            | 'PENDIENTE'
            | 'CONFIRMADA'
            | 'EN_PROCESO'
            | 'ENVIADA'
            | 'ENTREGADA'
            | 'CANCELADA'
            | null;

        return HttpResponse.json(
            getDynamicOrdersAdminPage(page, size, estado || undefined)
        );
    }),

    http.get(`${API_BASE}/api/ordenes/admin/:id`, ({ params }) => {
        const id = Number(params.id);
        const order = findDynamicOrder(id);

        if (order) {
            return HttpResponse.json(order);
        }

        return HttpResponse.json({ error: 'Orden no encontrada' }, { status: 404 });
    }),

    http.patch(`${API_BASE}/api/ordenes/admin/:id/estado`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json()) as { estado?: string };

        if (!body.estado) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        try {
            return HttpResponse.json(
                updateDynamicOrderStatusAdmin(
                    id,
                    body.estado as
                        | 'PENDIENTE'
                        | 'CONFIRMADA'
                        | 'EN_PROCESO'
                        | 'ENVIADA'
                        | 'ENTREGADA'
                        | 'CANCELADA'
                )
            );
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Error al actualizar';
            return HttpResponse.json({ error: message }, { status: 400 });
        }
    }),

    http.get(`${API_BASE}/api/ordenes/:id`, ({ params }) => {
        const id = Number(params.id);
        const order = findDynamicOrder(id);

        if (order) {
            return HttpResponse.json(order);
        }

        return HttpResponse.json({ error: 'Orden no encontrada' }, { status: 404 });
    }),

    http.patch(`${API_BASE}/api/ordenes/:id/cancelar`, ({ params }) => {
        const id = Number(params.id);

        try {
            return HttpResponse.json(cancelDynamicOrder(id));
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Error al cancelar';
            const status = message.includes('no encontrada') ? 404 : 400;
            return HttpResponse.json({ error: message }, { status });
        }
    }),

    http.post(`${API_BASE}/api/ordenes/:id/comprobante`, ({ params }) => {
        const id = Number(params.id);

        try {
            return HttpResponse.json(
                updateDynamicOrderComprobante(
                    id,
                    'https://cdn.example/comprobante.pdf',
                    'comprobante.pdf',
                    '2026-05-28T15:00:00'
                )
            );
        } catch (error) {
            const message =
                error instanceof Error ? error.message : 'Error al subir el comprobante';
            return HttpResponse.json({ error: message }, { status: 404 });
        }
    }),

    http.post(`${API_BASE}/api/ordenes`, async ({ request }) => {
        const body = (await request.json()) as {
            direccionId?: number | null;
            sucursalId?: number | null;
            servicioEnvioId?: number;
            notas?: string | null;
            formaPagoEnvio?: string;
            metodoPagoCodigo?: string;
        };

        if ((!body.direccionId && !body.sucursalId) || !body.servicioEnvioId) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        const cart = getDynamicCart();
        if (cart.items.length === 0) {
            return HttpResponse.json({ error: 'Carrito vacío' }, { status: 400 });
        }

        const orden = mockCreatedOrder({
            direccionId: body.direccionId,
            sucursalId: body.sucursalId,
            servicioEnvioId: body.servicioEnvioId,
            cart,
            notas: body.notas ?? null,
            formaPagoEnvio:
                body.formaPagoEnvio === 'CONTRA_ENTREGA' ? 'CONTRA_ENTREGA' : 'EN_LINEA',
            metodoPago:
                body.metodoPagoCodigo === 'CONTRA_ENTREGA'
                    ? 'CONTRA_ENTREGA'
                    : body.metodoPagoCodigo === 'TRANSFERENCIA'
                    ? 'TRANSFERENCIA'
                    : body.metodoPagoCodigo === 'WEBPAY'
                    ? 'WEBPAY'
                    : body.metodoPagoCodigo === 'MERCADO_PAGO'
                    ? 'MERCADO_PAGO'
                    : 'STRIPE',
        });

        clearDynamicCart();
        addDynamicOrder(orden);

        return HttpResponse.json(orden, { status: 201 });
    }),

    http.post(`${API_BASE}/api/pagos/webpay/iniciar`, async ({ request }) => {
    const body = (await request.json()) as { ordenId?: number };

    if (!body.ordenId || !Number.isFinite(body.ordenId)) {
        return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
    }

    return HttpResponse.json({
        url: 'https://webpay3g.transbank.cl/frontend/d5c0d7e5',
        token: `tok_test_${body.ordenId}`,
    });
}),

    http.post(`${API_BASE}/api/pagos/webpay/confirmar`, () => {
        const order = getLatestDynamicOrder();

        if (!order) {
            return HttpResponse.json(
                { success: false, error: 'Transacción no encontrada' },
                { status: 404 }
            );
        }

        const confirmed = {
            ...order,
            estado: 'CONFIRMADA' as const,
            metodoPago: 'WEBPAY' as const,
            actualizadoAt: '2026-05-28T15:30:00',
        };
        addDynamicOrder(confirmed);

        return HttpResponse.json({
            success: true,
            orden: confirmed,
            payment: {
                transactionId: 'TX_WEBPAY_001',
                authorizationCode: 'AUTH123456',
                amount: confirmed.total,
            },
        });
    }),

    http.get(`${API_BASE}/api/pagos/webpay/confirmar`, ({ request }) => {
        const url = new URL(request.url);
        const tbkToken = url.searchParams.get('TBK_TOKEN');
        const tbkIdSesion = url.searchParams.get('TBK_ID_SESION');

        if (tbkToken) {
            return HttpResponse.json({
                success: false,
                error: 'No completaste el pago',
                motivo: 'ABORTED',
            });
        }

        if (tbkIdSesion) {
            return HttpResponse.json({
                success: false,
                error: 'Se agotó el tiempo en Webpay',
                motivo: 'TIMEOUT',
            });
        }

        return HttpResponse.json(
            { success: false, error: 'Transacción no encontrada' },
            { status: 404 }
        );
    }),

    http.get(`${API_BASE}/api/pagos/webpay/estado/:ordenId`, ({ params }) => {
        const ordenId = Number(params.ordenId);
        const orden = findDynamicOrder(ordenId);
        if (!orden) {
            return HttpResponse.json(
                { error: 'Transacción no encontrada' },
                { status: 404 }
            );
        }

        const estado =
            orden.estado === 'CONFIRMADA'
                ? 'APROBADA'
                : orden.estado === 'CANCELADA'
                  ? 'ABORTADA'
                  : 'INICIADA';

        return HttpResponse.json({
            ordenId,
            estado,
            motivo: null,
        });
    }),

    http.post(`${API_BASE}/api/pagos/qpaypro/:ordenId/iniciar`, ({ params }) => {
        const ordenId = Number(params.ordenId);
        if (!ordenId || !Number.isFinite(ordenId)) {
            return HttpResponse.json({ error: 'ID de orden inválido' }, { status: 400 });
        }

        return HttpResponse.json({
            url: `https://sandboxpayments.qpaypro.com/checkout/store?token=tok_qpaypro_${ordenId}`,
        });
    }),

    http.get(`${API_BASE}/api/pagos/qpaypro/estado/:ordenId`, ({ params }) => {
        const ordenId = Number(params.ordenId);
        const orden = findDynamicOrder(ordenId);
        if (!orden) {
            return HttpResponse.json(
                { error: 'Transacción no encontrada' },
                { status: 404 }
            );
        }
        return HttpResponse.json({
            ordenId,
            estado: orden.estado === 'CONFIRMADA' ? 'APROBADA' : 'PENDIENTE',
            transactionId: `QPAYPRO_TX_${ordenId}`,
        });
    }),

    http.get(`${API_BASE}/api/carrito`, () => {
        return HttpResponse.json(getDynamicCart());
    }),

    http.post(`${API_BASE}/api/carrito/items`, async ({ request }) => {
        const body = (await request.json()) as { productoId?: number; cantidad?: number };

        if (!body.productoId || !body.cantidad) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        try {
            return HttpResponse.json(
                addDynamicCartItem(body.productoId, body.cantidad),
                { status: 201 }
            );
        } catch {
            return HttpResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
        }
    }),

    http.patch(`${API_BASE}/api/carrito/items/:itemId`, async ({ params, request }) => {
        const itemId = Number(params.itemId);
        const body = (await request.json()) as { cantidad?: number };

        if (!Number.isFinite(itemId) || body.cantidad == null) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        try {
            return HttpResponse.json(updateDynamicCartItem(itemId, body.cantidad));
        } catch {
            return HttpResponse.json({ error: 'Ítem no encontrado' }, { status: 404 });
        }
    }),

    http.delete(`${API_BASE}/api/carrito/items/:itemId`, ({ params }) => {
        const itemId = Number(params.itemId);

        if (!Number.isFinite(itemId)) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        return HttpResponse.json(removeDynamicCartItem(itemId));
    }),

    http.delete(`${API_BASE}/api/carrito`, () => {
        return HttpResponse.json(clearDynamicCart());
    }),

    http.post(`${API_BASE}/api/carrito/renovar`, () => {
        const cart = getDynamicCart();
        return HttpResponse.json({
            ...cart,
            expiracion: {
                expiraAt: '2026-12-31T23:59:59',
                segundosRestantes: 1800,
                ttlTotalSegundos: 1800,
                avisoSegundosAntes: 600,
                carritoAnteriorExpirado: false,
            },
        });
    }),

    http.post(`${API_BASE}/api/carrito/restaurar`, () => {
        const cart = getDynamicCart();
        return HttpResponse.json({
            carrito: {
                ...cart,
                expiracion: {
                    expiraAt: '2026-12-31T23:59:59',
                    segundosRestantes: 1800,
                    ttlTotalSegundos: 1800,
                    avisoSegundosAntes: 600,
                    carritoAnteriorExpirado: false,
                },
            },
            itemsNoRestaurados: [],
        });
    }),

    http.get(`${API_BASE}/api/envio/opciones`, ({ request }) => {
        const url = new URL(request.url);
        const subtotal = Number(url.searchParams.get('subtotal') ?? 0);

        return HttpResponse.json(mockShippingOptions(subtotal));
    }),

    http.get(`${API_BASE}/api/sucursales`, () => {
        return HttpResponse.json(getDynamicBranches(true));
    }),

    http.get(`${API_BASE}/api/sucursales/admin`, () => {
        return HttpResponse.json(getDynamicBranches(false));
    }),

    http.get(`${API_BASE}/api/sucursales/admin/:id`, ({ params }) => {
        const id = Number(params.id);
        const branch = findDynamicBranch(id);
        if (!branch) {
            return HttpResponse.json({ error: 'Sucursal no encontrada' }, { status: 404 });
        }
        return HttpResponse.json(branch);
    }),

    http.post(`${API_BASE}/api/sucursales`, async ({ request }) => {
        const body = (await request.json()) as any;
        if (!body.nombre || !body.direccion || !body.ciudad || !body.telefono || !body.horario) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }
        const created = createDynamicBranch(body);
        return HttpResponse.json(created, { status: 200 });
    }),

    http.patch(`${API_BASE}/api/sucursales/:id/activar`, ({ params }) => {
        const id = Number(params.id);
        try {
            activarDynamicBranch(id);
            return new HttpResponse(null, { status: 204 });
        } catch {
            return HttpResponse.json({ error: 'Sucursal no encontrada' }, { status: 404 });
        }
    }),

    http.patch(`${API_BASE}/api/sucursales/:id`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json()) as any;
        try {
            const updated = updateDynamicBranch(id, body);
            return HttpResponse.json(updated, { status: 200 });
        } catch {
            return HttpResponse.json({ error: 'Sucursal no encontrada' }, { status: 404 });
        }
    }),

    http.delete(`${API_BASE}/api/sucursales/:id`, ({ params }) => {
        const id = Number(params.id);
        try {
            desactivarDynamicBranch(id);
            return new HttpResponse(null, { status: 204 });
        } catch {
            return HttpResponse.json({ error: 'Sucursal no encontrada' }, { status: 404 });
        }
    }),

    http.get(`${API_BASE}/api/banco`, () => {
        return HttpResponse.json([
            {
                id: 1,
                banco: 'Banco Demo',
                titular: 'JEPLabs',
                tipoCuenta: 'Corriente',
                numeroCuenta: '001-002-003',
                moneda: 'GTQ',
                activo: true,
                ordenViualizacion: 1,
            },
        ]);
    }),

    http.post(`${API_BASE}/api/auth/register`, async ({ request }) => {
        const body = (await request.json()) as {
            nombre?: string;
            apellido?: string;
            pais?: string;
            email?: string;
            password?: string;
        };

        if (!body.email || !body.nombre || !body.apellido || !body.pais || !body.password) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        if (isEmailTaken(body.email)) {
            return HttpResponse.json({ error: 'El email ya está registrado' }, { status: 409 });
        }

        const user = createMockRegisteredUser({
            nombre: body.nombre,
            apellido: body.apellido,
            pais: body.pais,
            email: body.email,
        });

        registerDynamicAuthUser(body.email, body.password, user);

        return HttpResponse.json(user);
    }),

    http.post(`${API_BASE}/api/auth/login`, async ({ request }) => {
        const body = (await request.json()) as { email?: string; password?: string };
        const token = resolveLogin(body);

        if (token) {
            return HttpResponse.json(token);
        }

        return HttpResponse.json({ error: 'Credenciales inválidas' }, { status: 401 });
    }),

    http.post(`${API_BASE}/api/auth/refresh`, () => {
        return HttpResponse.json(mockAuthTokenResponse);
    }),

    http.post(`${API_BASE}/api/auth/logout`, () => {
        return new HttpResponse(null, { status: 204 });
    }),

    http.post(`${API_BASE}/api/auth/logout-all`, () => {
        return new HttpResponse(null, { status: 204 });
    }),

    http.post(`${API_BASE}/api/auth/forgot-password`, async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as { email?: string };
        if (!body.email) {
            return HttpResponse.json({ error: 'El email es obligatorio' }, { status: 400 });
        }
        return HttpResponse.json({
            mensaje: 'Si el correo existe, recibirás instrucciones para recuperar tu contraseña.',
        });
    }),

    http.post(`${API_BASE}/api/auth/reset-password`, async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as {
            token?: string;
            password?: string;
            confirmarPassword?: string;
        };
        if (!body.token || !body.password || body.password !== body.confirmarPassword) {
            return HttpResponse.json({ error: 'Datos inválidos' }, { status: 400 });
        }
        return HttpResponse.json({
            mensaje: 'Contraseña restablecida exitosamente.',
        });
    }),

    http.get(`${API_BASE}/api/auth/usuarios`, () => {
        return HttpResponse.json(getDynamicUsers());
    }),

    http.get(`${API_BASE}/api/auth/usuarios/:id`, ({ params }) => {
        const id = Number(params.id);
        const user = findDynamicUser(id);

        if (user) {
            return HttpResponse.json(user);
        }

        return HttpResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }),

    http.patch(`${API_BASE}/api/auth/usuarios/:id/estado`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json()) as { activo?: boolean };

        if (body.activo == null) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        try {
            return HttpResponse.json(updateDynamicUserEstado(id, body.activo));
        } catch {
            return HttpResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
        }
    }),

    http.patch(`${API_BASE}/api/auth/usuarios/:id/rol`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json()) as { rol?: string };

        if (!body.rol) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }

        try {
            return HttpResponse.json(
                updateDynamicUserRol(id, body.rol as 'ROLE_CUSTOMER' | 'ROLE_ADMIN')
            );
        } catch {
            return HttpResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
        }
    }),

    http.get(`${API_BASE}/api/favoritos/ids`, () => {
        return HttpResponse.json(getDynamicFavoriteIds());
    }),

    http.get(`${API_BASE}/api/favoritos`, ({ request }) => {
        const url = new URL(request.url);
        const page = Number(url.searchParams.get('page') ?? 0);
        const size = Number(url.searchParams.get('size') ?? 12);
        return HttpResponse.json(getDynamicFavoritesPage(page, size));
    }),

    http.post(`${API_BASE}/api/favoritos/:productId`, ({ params }) => {
        const productId = Number(params.productId);
        try {
            return HttpResponse.json(addDynamicFavorite(productId));
        } catch {
            return HttpResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
        }
    }),

    http.delete(`${API_BASE}/api/favoritos/:productId`, ({ params }) => {
        const productId = Number(params.productId);
        try {
            removeDynamicFavorite(productId);
            return HttpResponse.json({});
        } catch {
            return HttpResponse.json(
                { error: 'El producto no está en tus favoritos' },
                { status: 404 }
            );
        }
    }),

    // ==========================================
    // BANNERS (Público y Admin)
    // ==========================================
    http.get(`${API_BASE}/api/banners`, ({ request }) => {
        const url = new URL(request.url);
        const seccion = (url.searchParams.get('seccion') as BannerSection) || 'HERO_CAROUSEL';
        return HttpResponse.json(getDynamicBanners(true, seccion));
    }),

    http.get(`${API_BASE}/api/banners/admin`, ({ request }) => {
        const url = new URL(request.url);
        const seccion = url.searchParams.get('seccion') as BannerSection | null;
        return HttpResponse.json(getDynamicBanners(false, seccion || undefined));
    }),

    http.get(`${API_BASE}/api/banners/admin/:id`, ({ params }) => {
        const id = Number(params.id);
        const banner = findDynamicBanner(id);
        if (!banner) {
            return HttpResponse.json({ error: 'Banner no encontrado' }, { status: 404 });
        }
        return HttpResponse.json(banner);
    }),

    http.post(`${API_BASE}/api/banners`, async ({ request }) => {
        const body = (await request.json()) as any;
        if (!body.titulo || !body.desktopUrl) {
            return HttpResponse.json({ error: 'Datos incompletos' }, { status: 400 });
        }
        const created = createDynamicBanner(body);
        return HttpResponse.json(created, { status: 201 });
    }),

    http.put(`${API_BASE}/api/banners/reordenar`, async ({ request }) => {
        const body = (await request.json()) as any;
        if (!body.bannerIds || !Array.isArray(body.bannerIds)) {
            return HttpResponse.json({ error: 'Lista de IDs inválida' }, { status: 400 });
        }
        const reordered = reorderDynamicBanners(body.bannerIds);
        return HttpResponse.json(reordered, { status: 200 });
    }),

    http.put(`${API_BASE}/api/banners/:id`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json()) as any;
        try {
            const updated = updateDynamicBanner(id, body);
            return HttpResponse.json(updated, { status: 200 });
        } catch {
            return HttpResponse.json({ error: 'Banner no encontrado' }, { status: 404 });
        }
    }),

    http.patch(`${API_BASE}/api/banners/:id/estado`, ({ params }) => {
        const id = Number(params.id);
        try {
            const updated = toggleActivoDynamicBanner(id);
            return HttpResponse.json(updated, { status: 200 });
        } catch {
            return HttpResponse.json({ error: 'Banner no encontrado' }, { status: 404 });
        }
    }),

    http.delete(`${API_BASE}/api/banners/:id`, ({ params }) => {
        const id = Number(params.id);
        try {
            deleteDynamicBanner(id);
            return new HttpResponse(null, { status: 204 });
        } catch {
            return HttpResponse.json({ error: 'Banner no encontrado' }, { status: 404 });
        }
    }),

    // --- Promociones y Descuentos ---
    http.get(`${API_BASE}/api/promociones`, () => {
        return HttpResponse.json(getDynamicPublicPromotions(), { status: 200 });
    }),

    http.get(`${API_BASE}/api/promociones/admin`, ({ request }) => {
        const url = new URL(request.url);
        const estado = url.searchParams.get('estado');
        return HttpResponse.json(getDynamicPromotions(estado), { status: 200 });
    }),

    http.get(`${API_BASE}/api/promociones/admin/:id`, ({ params }) => {
        const promo = getDynamicPromotionById(Number(params.id));
        if (!promo) {
            return HttpResponse.json({ error: 'Promoción no encontrada' }, { status: 404 });
        }
        return HttpResponse.json(promo, { status: 200 });
    }),

    http.post(`${API_BASE}/api/promociones`, async ({ request }) => {
        const body = (await request.json()) as CreatePromotionRequest;
        const created = createDynamicPromotion(body);
        return HttpResponse.json(created, { status: 201 });
    }),

    http.put(`${API_BASE}/api/promociones/:id`, async ({ params, request }) => {
        const body = (await request.json()) as UpdatePromotionRequest;
        const updated = updateDynamicPromotion(Number(params.id), body);
        if (!updated) {
            return HttpResponse.json({ error: 'Promoción no encontrada' }, { status: 404 });
        }
        return HttpResponse.json(updated, { status: 200 });
    }),

    http.patch(`${API_BASE}/api/promociones/:id/estado`, ({ params }) => {
        const updated = toggleDynamicPromotion(Number(params.id));
        if (!updated) {
            return HttpResponse.json({ error: 'Promoción no encontrada' }, { status: 404 });
        }
        return HttpResponse.json(updated, { status: 200 });
    }),

    http.delete(`${API_BASE}/api/promociones/:id`, ({ params }) => {
        const deleted = deleteDynamicPromotion(Number(params.id));
        if (!deleted) {
            return HttpResponse.json({ error: 'Promoción no encontrada' }, { status: 404 });
        }
        return new HttpResponse(null, { status: 204 });
    }),

    // ==========================================
    // PACKS PROMOCIONALES (2C)
    // ==========================================
    http.get(`${API_BASE}/api/packs`, () => {
        return HttpResponse.json(getDynamicPublicPacks(), { status: 200 });
    }),

    http.get(`${API_BASE}/api/packs/producto/:productoId`, ({ params }) => {
        return HttpResponse.json(getDynamicPacksByProduct(Number(params.productoId)), {
            status: 200,
        });
    }),

    http.get(`${API_BASE}/api/packs/admin`, ({ request }) => {
        const url = new URL(request.url);
        return HttpResponse.json(getDynamicAdminPacks(url.searchParams.get('estado')), {
            status: 200,
        });
    }),

    http.get(`${API_BASE}/api/packs/admin/:id`, ({ params }) => {
        const pack = getDynamicPackById(Number(params.id));
        if (!pack) {
            return HttpResponse.json({ error: 'Pack no encontrado' }, { status: 404 });
        }
        return HttpResponse.json(pack, { status: 200 });
    }),

    http.post(`${API_BASE}/api/packs`, async ({ request }) => {
        const body = (await request.json()) as CreatePackRequest;
        return HttpResponse.json(createDynamicPack(body), { status: 201 });
    }),

    http.put(`${API_BASE}/api/packs/:id`, async ({ params, request }) => {
        const body = (await request.json()) as UpdatePackRequest;
        const updated = updateDynamicPack(Number(params.id), body);
        if (!updated) {
            return HttpResponse.json({ error: 'Pack no encontrado' }, { status: 404 });
        }
        return HttpResponse.json(updated, { status: 200 });
    }),

    http.patch(`${API_BASE}/api/packs/:id/estado`, ({ params }) => {
        const updated = toggleDynamicPack(Number(params.id));
        if (!updated) {
            return HttpResponse.json({ error: 'Pack no encontrado' }, { status: 404 });
        }
        return HttpResponse.json(updated, { status: 200 });
    }),

    http.delete(`${API_BASE}/api/packs/:id`, ({ params }) => {
        if (!deleteDynamicPack(Number(params.id))) {
            return HttpResponse.json({ error: 'Pack no encontrado' }, { status: 404 });
        }
        return new HttpResponse(null, { status: 204 });
    }),

    // ==========================================
    // CUPONES Y REGLAS AUTOMÁTICAS (3A / 3C / 4B)
    // ==========================================
    http.get(`${API_BASE}/api/cupones/admin`, ({ request }) => {
        const url = new URL(request.url);
        return HttpResponse.json(getDynamicAdminCoupons(url.searchParams.get('estado')), {
            status: 200,
        });
    }),

    http.get(`${API_BASE}/api/cupones/admin/:id`, ({ params }) => {
        const coupon = getDynamicCouponById(Number(params.id));
        if (!coupon) {
            return HttpResponse.json({ error: 'Cupón no encontrado' }, { status: 404 });
        }
        return HttpResponse.json(coupon, { status: 200 });
    }),

    http.post(`${API_BASE}/api/cupones`, async ({ request }) => {
        const body = (await request.json()) as CreateCouponRequest;
        return HttpResponse.json(createDynamicCoupon(body), { status: 201 });
    }),

    http.put(`${API_BASE}/api/cupones/:id`, async ({ params, request }) => {
        const body = (await request.json()) as UpdateCouponRequest;
        const updated = updateDynamicCoupon(Number(params.id), body);
        if (!updated) {
            return HttpResponse.json({ error: 'Cupón no encontrado' }, { status: 404 });
        }
        return HttpResponse.json(updated, { status: 200 });
    }),

    http.patch(`${API_BASE}/api/cupones/:id/estado`, ({ params }) => {
        const updated = toggleDynamicCoupon(Number(params.id));
        if (!updated) {
            return HttpResponse.json({ error: 'Cupón no encontrado' }, { status: 404 });
        }
        return HttpResponse.json(updated, { status: 200 });
    }),

    http.delete(`${API_BASE}/api/cupones/:id`, ({ params }) => {
        if (!deleteDynamicCoupon(Number(params.id))) {
            return HttpResponse.json({ error: 'Cupón no encontrado' }, { status: 404 });
        }
        return new HttpResponse(null, { status: 204 });
    }),

    // ==========================================
    // PROMOCIONES POR MEDIO DE PAGO (5A)
    // ==========================================
    http.get(`${API_BASE}/api/pagos/promociones`, () => {
        return HttpResponse.json(getDynamicPublicPaymentPromotions(), { status: 200 });
    }),

    http.get(`${API_BASE}/api/pagos/promociones/admin`, ({ request }) => {
        const url = new URL(request.url);
        return HttpResponse.json(
            getDynamicAdminPaymentPromotions(url.searchParams.get('estado')),
            { status: 200 }
        );
    }),

    http.get(`${API_BASE}/api/pagos/promociones/admin/:id`, ({ params }) => {
        const promo = getDynamicPaymentPromotionById(Number(params.id));
        if (!promo) {
            return HttpResponse.json(
                { error: 'Promoción de medio de pago no encontrada' },
                { status: 404 }
            );
        }
        return HttpResponse.json(promo, { status: 200 });
    }),

    http.post(`${API_BASE}/api/pagos/promociones`, async ({ request }) => {
        const body = (await request.json()) as CreatePaymentPromotionRequest;
        return HttpResponse.json(createDynamicPaymentPromotion(body), { status: 201 });
    }),

    http.put(`${API_BASE}/api/pagos/promociones/:id`, async ({ params, request }) => {
        const body = (await request.json()) as UpdatePaymentPromotionRequest;
        const updated = updateDynamicPaymentPromotion(Number(params.id), body);
        if (!updated) {
            return HttpResponse.json(
                { error: 'Promoción de medio de pago no encontrada' },
                { status: 404 }
            );
        }
        return HttpResponse.json(updated, { status: 200 });
    }),

    http.patch(`${API_BASE}/api/pagos/promociones/:id/estado`, ({ params }) => {
        const updated = toggleDynamicPaymentPromotion(Number(params.id));
        if (!updated) {
            return HttpResponse.json(
                { error: 'Promoción de medio de pago no encontrada' },
                { status: 404 }
            );
        }
        return HttpResponse.json(updated, { status: 200 });
    }),

    http.delete(`${API_BASE}/api/pagos/promociones/:id`, ({ params }) => {
        if (!deleteDynamicPaymentPromotion(Number(params.id))) {
            return HttpResponse.json(
                { error: 'Promoción de medio de pago no encontrada' },
                { status: 404 }
            );
        }
        return new HttpResponse(null, { status: 204 });
    }),

    // ==========================================
    // CARRITO: PACKS, CUPÓN Y PREVIEW CHECKOUT
    // ==========================================
    http.post(`${API_BASE}/api/carrito/packs/:packId`, async ({ params }) => {
        const pack = getDynamicPackById(Number(params.packId));
        if (!pack) {
            return HttpResponse.json({ error: 'Pack no encontrado' }, { status: 404 });
        }
        for (const item of pack.items) {
            try {
                addDynamicCartItem(item.productoId, item.cantidadRequerida);
            } catch {
                // Producto mock opcional
            }
        }
        const cart = getDynamicCart();
        return HttpResponse.json({
            ...cart,
            descuentoPacks: pack.montoAhorro,
            packsAplicados: [
                {
                    packId: pack.id,
                    nombre: pack.nombre,
                    combosAplicados: 1,
                    montoAhorro: pack.montoAhorro,
                },
            ],
        });
    }),

    http.post(`${API_BASE}/api/carrito/cupon`, async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as { codigo?: string };
        const coupon = body.codigo ? findDynamicCouponByCode(body.codigo) : undefined;
        if (!coupon) {
            return HttpResponse.json({ error: 'Cupón inválido o expirado' }, { status: 400 });
        }
        setActiveCartCouponCode(coupon.codigo);
        const cart = getDynamicCart();
        const descuentoCupon =
            coupon.tipoBeneficio === 'PORCENTAJE' && coupon.valor
                ? Number(((cart.total * coupon.valor) / 100).toFixed(2))
                : coupon.tipoBeneficio === 'MONTO_FIJO' && coupon.valor
                  ? Math.min(cart.total, coupon.valor)
                  : 0;
        return HttpResponse.json({
            ...cart,
            beneficioAplicado: {
                cuponId: coupon.id,
                codigo: coupon.codigo,
                nombre: coupon.nombre,
                automatico: coupon.aplicacionAutomatica,
                tipoBeneficio: coupon.tipoBeneficio,
                valor: coupon.valor,
                montoDescuento: descuentoCupon,
                otorgaEnvioGratis: coupon.tipoBeneficio === 'ENVIO_GRATIS',
                incluyeEnvioExpress: coupon.incluyeEnvioExpress,
            },
            descuentoCupon,
            tieneEnvioGratisPromocional: coupon.tipoBeneficio === 'ENVIO_GRATIS',
            total: Math.max(0, Number((cart.total - descuentoCupon).toFixed(2))),
        });
    }),

    http.delete(`${API_BASE}/api/carrito/cupon`, () => {
        setActiveCartCouponCode(null);
        const cart = getDynamicCart();
        return HttpResponse.json({
            ...cart,
            beneficioAplicado: null,
            descuentoCupon: 0,
            tieneEnvioGratisPromocional: false,
        });
    }),

    http.get(`${API_BASE}/api/carrito/preview-checkout`, ({ request }) => {
        const url = new URL(request.url);
        const metodoPagoCodigo = url.searchParams.get('metodoPagoCodigo');
        return HttpResponse.json(buildDynamicCheckoutPreview(metodoPagoCodigo), { status: 200 });
    }),
];
