import type { Page, Route } from '@playwright/test';
import {
    isEmailTaken,
    registerDynamicAuthUser,
    resetDynamicAuthUsers,
    tryDynamicLogin,
} from '../../src/test/msw/fixtures/auth-registry';
import {
    MOCK_ADMIN_EMAIL,
    MOCK_LOGIN_EMAIL,
    MOCK_LOGIN_PASSWORD,
    createMockRegisteredUser,
    mockAdminAuthTokenResponse,
    mockAuthTokenResponse,
} from '../../src/test/msw/fixtures/auth';
import {
    addDynamicCartItem,
    clearDynamicCart,
    getDynamicCart,
    removeDynamicCartItem,
    resetDynamicCart,
    updateDynamicCartItem,
} from '../../src/test/msw/fixtures/cart-registry';
import {
    createDynamicAddress,
    deleteDynamicAddress,
    getDynamicAddresses,
    resetDynamicAddresses,
    setDynamicPrincipal,
    updateDynamicAddress,
} from '../../src/test/msw/fixtures/address-registry';
import {
    addDynamicOrder,
    cancelDynamicOrder,
    findDynamicOrder,
    getDynamicOrdersAdminPage,
    getDynamicOrdersPage,
    resetDynamicOrders,
    updateDynamicOrderComprobante,
    updateDynamicOrderStatusAdmin,
} from '../../src/test/msw/fixtures/orders-registry';
import {
    getDynamicProfile,
    resetDynamicProfile,
    updateDynamicProfile,
    updateDynamicPassword,
} from '../../src/test/msw/fixtures/profile-registry';
import {
    addDynamicFavorite,
    getDynamicFavoriteIds,
    getDynamicFavoritesPage,
    removeDynamicFavorite,
    resetDynamicFavorites,
} from '../../src/test/msw/fixtures/favorites-registry';
import { mockCategories } from '../../src/test/msw/fixtures/categories';
import { mockCreatedOrder } from '../../src/test/msw/fixtures/orders';
import {
    createDynamicProduct,
    deleteDynamicProduct,
    findDynamicProductAdminById,
    findDynamicProductBySlug,
    getDynamicPublicProducts,
    mockDynamicAdminProductsPage,
    mockDynamicProductsPage,
    mockDynamicProductsPageForCategory,
    ensureDynamicProducts,
    resetDynamicProducts,
    updateDynamicProductStatus,
} from '../../src/test/msw/fixtures/products-registry';
import {
    getDynamicSynonyms,
    matchesProductSearch,
    resetDynamicSynonyms,
} from '../../src/test/msw/fixtures/synonyms-registry';
import {
    findDynamicUser,
    getDynamicUsers,
    resetDynamicUsers,
    updateDynamicUserEstado,
    updateDynamicUserRol,
} from '../../src/test/msw/fixtures/users-registry';
import { mockShippingOptions } from '../../src/test/msw/fixtures/shipping';
import { getDynamicBanners, resetDynamicBanners } from '../../src/test/msw/fixtures/banners-registry';
import { getDynamicBranches, resetDynamicBranches } from '../../src/test/msw/fixtures/branches-registry';
import type { OrderApi } from '../../src/features/checkout/types';

export type CountryConfigMode = 'GT' | 'CL';

export const CONFIG_GT = {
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
};

export const CONFIG_CL = {
    moneda: {
        codigo: 'CLP',
        simbolo: '$',
        nombre: 'Peso chileno',
        locale: 'es-CL',
        decimales: 0,
    },
    montoMinimoEnvioGratis: 50000,
    storageProvider: 'cloudinary',
    paisCodigo: 'CL',
    paisNombre: 'Chile',
    porcentajeIva: 0.19,
};

function resolveLogin(email: string | undefined, password: string | undefined) {
    if (email === MOCK_LOGIN_EMAIL && password === MOCK_LOGIN_PASSWORD) {
        return mockAuthTokenResponse;
    }
    if (email === MOCK_ADMIN_EMAIL && password === MOCK_LOGIN_PASSWORD) {
        return mockAdminAuthTokenResponse;
    }
    if (email && password) {
        return tryDynamicLogin(email, password);
    }
    return null;
}

function fulfillJson(route: Route, body: unknown, status = 200) {
    return route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
    });
}

/**
 * Controlador unificado de mocks de red para Playwright.
 * Reutiliza directamente los registros dinámicos de MSW (`src/test/msw/fixtures/*-registry.ts`),
 * eliminando la duplicación de `cy.intercept` de Cypress.
 */
export class ApiMockController {
    private countryMode: CountryConfigMode = 'GT';

    constructor(private readonly page: Page) {}

    resetAllRegistries() {
        ensureDynamicProducts();
        resetDynamicProducts();
        resetDynamicAuthUsers();
        resetDynamicCart();
        resetDynamicAddresses();
        resetDynamicOrders();
        resetDynamicProfile();
        resetDynamicFavorites();
        resetDynamicUsers();
        resetDynamicBanners();
        resetDynamicBranches();
        resetDynamicSynonyms();
    }

    setCountryConfig(mode: CountryConfigMode) {
        this.countryMode = mode;
    }

    addCartItemDirect(productId: number, cantidad = 1) {
        addDynamicCartItem(productId, cantidad);
    }

    setOrderEstado(id: number, estado: OrderApi['estado']) {
        updateDynamicOrderStatusAdmin(id, estado);
    }

    async setupRoutes() {
        this.resetAllRegistries();

        await this.page.route('**/api/**', async (route) => {
            const req = route.request();
            const method = req.method();
            const url = new URL(req.url());
            const path = url.pathname;

            // 1. Configuración multipaís (/api/config)
            if (method === 'GET' && path === '/api/config') {
                return fulfillJson(route, this.countryMode === 'CL' ? CONFIG_CL : CONFIG_GT);
            }

            // 2. Banners (/api/banners)
            if (method === 'GET' && path === '/api/banners') {
                return fulfillJson(route, getDynamicBanners(true, 'HERO_CAROUSEL'));
            }
            if (method === 'GET' && path === '/api/banners/admin') {
                return fulfillJson(route, getDynamicBanners(false, 'HERO_CAROUSEL'));
            }

            // 3. Categorías (/api/categorias)
            if (method === 'GET' && path === '/api/categorias') {
                return fulfillJson(route, mockCategories);
            }

            // 4. Sucursales y Sinónimos
            if (method === 'GET' && path === '/api/sucursales') {
                return fulfillJson(route, getDynamicBranches(true));
            }
            if (method === 'GET' && path === '/api/sucursales/admin') {
                return fulfillJson(route, getDynamicBranches(false));
            }
            if (method === 'GET' && path === '/api/admin/busqueda/sinonimos') {
                return fulfillJson(route, getDynamicSynonyms());
            }

            // 5. Productos (/api/productos)
            if (method === 'GET' && path.startsWith('/api/productos/slug/')) {
                const slug = decodeURIComponent(path.replace('/api/productos/slug/', ''));
                const product = findDynamicProductBySlug(slug);
                return product
                    ? fulfillJson(route, product)
                    : fulfillJson(route, { error: 'Producto no encontrado' }, 404);
            }

            if (method === 'GET' && path === '/api/productos/admin') {
                const estado = url.searchParams.get('estado') as
                    | 'DISPONIBLE'
                    | 'SIN_STOCK'
                    | 'OCULTO'
                    | 'DESCONTINUADO'
                    | null;
                const nombre = url.searchParams.get('nombre') ?? undefined;
                const categoriaIdParam = url.searchParams.get('categoriaId');
                const categoriaId =
                    categoriaIdParam != null ? Number(categoriaIdParam) : undefined;
                const page = Number(url.searchParams.get('page') ?? 0);
                const size = Number(url.searchParams.get('size') ?? 20);
                const sort = url.searchParams.get('sort') ?? undefined;
                return fulfillJson(
                    route,
                    mockDynamicAdminProductsPage({
                        estado: estado || undefined,
                        nombre,
                        categoriaId: Number.isFinite(categoriaId) ? categoriaId : undefined,
                        page,
                        size,
                        sort,
                    })
                );
            }

            if (method === 'GET' && path.startsWith('/api/productos/admin/')) {
                const id = Number(path.replace('/api/productos/admin/', '').split('/')[0]);
                const product = findDynamicProductAdminById(id);
                return product
                    ? fulfillJson(route, product)
                    : fulfillJson(route, { error: 'Producto no encontrado' }, 404);
            }

            if (method === 'GET' && path === '/api/productos') {
                const categoriaId = url.searchParams.get('categoriaId');
                const search = (
                    url.searchParams.get('search') ||
                    url.searchParams.get('nombre') ||
                    ''
                )
                    .trim()
                    .toLowerCase();
                const precioMinParam = url.searchParams.get('precioMin');
                const precioMaxParam = url.searchParams.get('precioMax');
                const sort = url.searchParams.get('sort');

                if (
                    categoriaId &&
                    !search &&
                    precioMinParam == null &&
                    precioMaxParam == null &&
                    !sort
                ) {
                    const id = Number(categoriaId);
                    if (Number.isFinite(id)) {
                        return fulfillJson(route, mockDynamicProductsPageForCategory(id));
                    }
                }

                let items = getDynamicPublicProducts();

                if (categoriaId) {
                    const id = Number(categoriaId);
                    if (Number.isFinite(id)) {
                        const catPage = mockDynamicProductsPageForCategory(id);
                        items = catPage.content;
                    }
                }

                if (search) {
                    items = items.filter((p) => matchesProductSearch(p, search));
                }

                if (precioMinParam != null && precioMinParam !== '') {
                    const min = Number(precioMinParam);
                    if (Number.isFinite(min)) {
                        items = items.filter((p) => (p.precioVenta ?? 0) >= min);
                    }
                }

                if (precioMaxParam != null && precioMaxParam !== '') {
                    const max = Number(precioMaxParam);
                    if (Number.isFinite(max)) {
                        items = items.filter((p) => (p.precioVenta ?? 0) <= max);
                    }
                }

                if (sort) {
                    const [field, direction] = sort.split(',');
                    const isDesc = direction === 'desc';
                    items = [...items].sort((a, b) => {
                        if (field === 'precioVenta' || field === 'precio' || field === 'price') {
                            return isDesc
                                ? (b.precioVenta || 0) - (a.precioVenta || 0)
                                : (a.precioVenta || 0) - (b.precioVenta || 0);
                        }
                        if (field === 'nombre' || field === 'name') {
                            return isDesc
                                ? (b.nombre || '').localeCompare(a.nombre || '')
                                : (a.nombre || '').localeCompare(b.nombre || '');
                        }
                        return 0;
                    });
                }

                return fulfillJson(route, mockDynamicProductsPage(items));
            }

            if (method === 'POST' && path === '/api/productos') {
                const body = req.postDataJSON();
                return fulfillJson(route, createDynamicProduct(body), 201);
            }

            if (method === 'PATCH' && /^\/api\/productos\/\d+\/estado$/.test(path)) {
                const id = Number(path.split('/')[3]);
                const body = req.postDataJSON() as { estado?: string };
                try {
                    return fulfillJson(
                        route,
                        updateDynamicProductStatus(
                            id,
                            (body.estado ?? 'DISPONIBLE') as
                                | 'DISPONIBLE'
                                | 'SIN_STOCK'
                                | 'OCULTO'
                                | 'DESCONTINUADO'
                        )
                    );
                } catch {
                    return fulfillJson(route, { error: 'Producto no encontrado' }, 404);
                }
            }

            if (method === 'DELETE' && /^\/api\/productos\/\d+$/.test(path)) {
                const id = Number(path.split('/')[3]);
                try {
                    deleteDynamicProduct(id);
                    return route.fulfill({ status: 204 });
                } catch {
                    return fulfillJson(route, { error: 'Producto no encontrado' }, 404);
                }
            }

            // 6. Autenticación y Usuarios (/api/auth/*)
            if (method === 'POST' && path === '/api/auth/register') {
                const body = req.postDataJSON() as {
                    nombre: string;
                    apellido: string;
                    pais: string;
                    email: string;
                    password: string;
                };
                if (isEmailTaken(body.email)) {
                    return fulfillJson(route, { error: 'El email ya está registrado' }, 409);
                }
                const user = createMockRegisteredUser(body);
                registerDynamicAuthUser(body.email, body.password, user);
                return fulfillJson(route, user, 201);
            }

            if (method === 'POST' && path === '/api/auth/login') {
                const { email, password } = req.postDataJSON() as {
                    email?: string;
                    password?: string;
                };
                const token = resolveLogin(email, password);
                return token
                    ? fulfillJson(route, token, 200)
                    : fulfillJson(route, { error: 'Credenciales inválidas' }, 401);
            }

            if (method === 'POST' && (path === '/api/auth/logout' || path === '/api/auth/logout-all')) {
                return route.fulfill({ status: 204 });
            }

            if (method === 'POST' && path === '/api/auth/refresh') {
                return fulfillJson(route, { error: 'No active refresh cookie' }, 401);
            }

            if (method === 'GET' && path === '/api/auth/usuarios') {
                return fulfillJson(route, getDynamicUsers());
            }

            if (method === 'GET' && /^\/api\/auth\/usuarios\/\d+$/.test(path)) {
                const id = Number(path.split('/')[4]);
                const user = findDynamicUser(id);
                return user
                    ? fulfillJson(route, user)
                    : fulfillJson(route, { error: 'Usuario no encontrado' }, 404);
            }

            if (method === 'PATCH' && /^\/api\/auth\/usuarios\/\d+\/estado$/.test(path)) {
                const id = Number(path.split('/')[4]);
                const body = req.postDataJSON() as { activo?: boolean };
                try {
                    return fulfillJson(route, updateDynamicUserEstado(id, body.activo ?? false));
                } catch {
                    return fulfillJson(route, { error: 'Usuario no encontrado' }, 404);
                }
            }

            if (method === 'PATCH' && /^\/api\/auth\/usuarios\/\d+\/rol$/.test(path)) {
                const id = Number(path.split('/')[4]);
                const body = req.postDataJSON() as { rol?: 'ROLE_CUSTOMER' | 'ROLE_ADMIN' };
                try {
                    return fulfillJson(
                        route,
                        updateDynamicUserRol(id, body.rol ?? 'ROLE_CUSTOMER')
                    );
                } catch {
                    return fulfillJson(route, { error: 'Usuario no encontrado' }, 404);
                }
            }

            // 7. Favoritos (/api/favoritos/*)
            if (method === 'GET' && path === '/api/favoritos/ids') {
                return fulfillJson(route, getDynamicFavoriteIds());
            }

            if (method === 'GET' && path === '/api/favoritos') {
                const page = Number(url.searchParams.get('page') ?? 0);
                const size = Number(url.searchParams.get('size') ?? 12);
                return fulfillJson(route, getDynamicFavoritesPage(page, size));
            }

            if (method === 'POST' && /^\/api\/favoritos\/\d+$/.test(path)) {
                const productId = Number(path.split('/')[3]);
                try {
                    return fulfillJson(route, addDynamicFavorite(productId));
                } catch {
                    return fulfillJson(route, { error: 'Producto no encontrado' }, 404);
                }
            }

            if (method === 'DELETE' && /^\/api\/favoritos\/\d+$/.test(path)) {
                const productId = Number(path.split('/')[3]);
                try {
                    removeDynamicFavorite(productId);
                    return fulfillJson(route, {});
                } catch {
                    return fulfillJson(
                        route,
                        { error: 'El producto no está en tus favoritos' },
                        404
                    );
                }
            }

            // 8. Perfil y Direcciones (/api/usuarios/perfil*, /api/direcciones*)
            if (method === 'GET' && path === '/api/usuarios/perfil') {
                return fulfillJson(route, getDynamicProfile());
            }

            if (method === 'PATCH' && path === '/api/usuarios/perfil') {
                const body = req.postDataJSON() as {
                    nombre?: string;
                    apellido?: string;
                    pais?: string;
                };
                return fulfillJson(
                    route,
                    updateDynamicProfile({
                        nombre: body.nombre ?? '',
                        apellido: body.apellido ?? '',
                        pais: body.pais ?? '',
                    })
                );
            }

            if (method === 'PATCH' && path === '/api/usuarios/perfil/password') {
                const body = req.postDataJSON() as {
                    passwordActual?: string;
                    password?: string;
                };
                try {
                    return fulfillJson(
                        route,
                        updateDynamicPassword(body.passwordActual ?? '', body.password ?? '')
                    );
                } catch {
                    return fulfillJson(
                        route,
                        { error: 'Contraseña actual incorrecta' },
                        400
                    );
                }
            }

            if (method === 'GET' && path === '/api/direcciones') {
                return fulfillJson(route, getDynamicAddresses());
            }

            if (method === 'POST' && path === '/api/direcciones') {
                return fulfillJson(route, createDynamicAddress(req.postDataJSON()), 201);
            }

            if (method === 'PATCH' && /^\/api\/direcciones\/\d+\/principal$/.test(path)) {
                const id = Number(path.split('/')[3]);
                try {
                    return fulfillJson(route, setDynamicPrincipal(id));
                } catch {
                    return fulfillJson(route, { error: 'Dirección no encontrada' }, 404);
                }
            }

            if (method === 'PATCH' && /^\/api\/direcciones\/\d+$/.test(path)) {
                const id = Number(path.split('/')[3]);
                try {
                    return fulfillJson(route, updateDynamicAddress(id, req.postDataJSON()));
                } catch {
                    return fulfillJson(route, { error: 'Dirección no encontrada' }, 404);
                }
            }

            if (method === 'DELETE' && /^\/api\/direcciones\/\d+$/.test(path)) {
                const id = Number(path.split('/')[3]);
                try {
                    deleteDynamicAddress(id);
                    return route.fulfill({ status: 204 });
                } catch {
                    return fulfillJson(route, { error: 'Dirección no encontrada' }, 404);
                }
            }

            // 9. Carrito (/api/carrito*)
            if (method === 'GET' && path === '/api/carrito') {
                return fulfillJson(route, getDynamicCart());
            }

            if (method === 'POST' && path === '/api/carrito/items') {
                const body = req.postDataJSON() as { productoId?: number; cantidad?: number };
                if (!body.productoId || !body.cantidad) {
                    return fulfillJson(route, { error: 'Datos incompletos' }, 400);
                }
                try {
                    return fulfillJson(
                        route,
                        addDynamicCartItem(body.productoId, body.cantidad),
                        201
                    );
                } catch {
                    return fulfillJson(route, { error: 'Producto no encontrado' }, 404);
                }
            }

            if (method === 'PATCH' && /^\/api\/carrito\/items\/\d+$/.test(path)) {
                const itemId = Number(path.split('/')[4]);
                const body = req.postDataJSON() as { cantidad?: number };
                if (!Number.isFinite(itemId) || body.cantidad == null) {
                    return fulfillJson(route, { error: 'Datos incompletos' }, 400);
                }
                try {
                    return fulfillJson(route, updateDynamicCartItem(itemId, body.cantidad));
                } catch {
                    return fulfillJson(route, { error: 'Ítem no encontrado' }, 404);
                }
            }

            if (method === 'DELETE' && /^\/api\/carrito\/items\/\d+$/.test(path)) {
                const itemId = Number(path.split('/')[4]);
                if (!Number.isFinite(itemId)) {
                    return fulfillJson(route, { error: 'Datos incompletos' }, 400);
                }
                return fulfillJson(route, removeDynamicCartItem(itemId));
            }

            if (method === 'DELETE' && path === '/api/carrito') {
                return fulfillJson(route, clearDynamicCart());
            }

            // 10. Envío, Banco, Pagos y Órdenes (/api/envio/opciones, /api/banco, /api/ordenes*, /api/pagos*)
            if (method === 'GET' && path === '/api/envio/opciones') {
                const subtotal = Number(url.searchParams.get('subtotal') ?? 0);
                return fulfillJson(route, mockShippingOptions(subtotal));
            }

            if (method === 'GET' && path === '/api/banco') {
                return fulfillJson(route, [
                    {
                        id: 1,
                        banco: 'Banco Demo',
                        titular: 'JEPLabs',
                        tipoCuenta: 'Corriente',
                        numeroCuenta: '001-002-003',
                        moneda: this.countryMode === 'CL' ? 'CLP' : 'GTQ',
                        activo: true,
                        ordenViualizacion: 1,
                    },
                ]);
            }

            if (method === 'GET' && path === '/api/ordenes/admin') {
                const page = Number(url.searchParams.get('page') ?? 0);
                const size = Number(url.searchParams.get('size') ?? 10);
                const estado = url.searchParams.get('estado') as OrderApi['estado'] | null;
                return fulfillJson(
                    route,
                    getDynamicOrdersAdminPage(page, size, estado || undefined)
                );
            }

            if (method === 'GET' && /^\/api\/ordenes\/admin\/\d+$/.test(path)) {
                const id = Number(path.split('/')[4]);
                const order = findDynamicOrder(id);
                return order
                    ? fulfillJson(route, order)
                    : fulfillJson(route, { error: 'Orden no encontrada' }, 404);
            }

            if (method === 'PATCH' && /^\/api\/ordenes\/admin\/\d+\/estado$/.test(path)) {
                const id = Number(path.split('/')[4]);
                const body = req.postDataJSON() as { estado?: OrderApi['estado'] };
                try {
                    return fulfillJson(
                        route,
                        updateDynamicOrderStatusAdmin(id, body.estado ?? 'PENDIENTE')
                    );
                } catch (error) {
                    const message =
                        error instanceof Error ? error.message : 'Error al actualizar';
                    return fulfillJson(route, { error: message }, 400);
                }
            }

            if (method === 'GET' && path === '/api/ordenes') {
                const page = Number(url.searchParams.get('page') ?? 0);
                return fulfillJson(route, getDynamicOrdersPage(page));
            }

            if (method === 'GET' && /^\/api\/ordenes\/\d+$/.test(path)) {
                const id = Number(path.split('/')[3]);
                const order = findDynamicOrder(id);
                return order
                    ? fulfillJson(route, order)
                    : fulfillJson(route, { error: 'Orden no encontrada' }, 404);
            }

            if (method === 'PATCH' && /^\/api\/ordenes\/\d+\/cancelar$/.test(path)) {
                const id = Number(path.split('/')[3]);
                try {
                    return fulfillJson(route, cancelDynamicOrder(id));
                } catch (error) {
                    const message = error instanceof Error ? error.message : 'Error al cancelar';
                    return fulfillJson(route, { error: message }, 400);
                }
            }

            if (method === 'POST' && /^\/api\/ordenes\/\d+\/comprobante$/.test(path)) {
                const id = Number(path.split('/')[3]);
                try {
                    return fulfillJson(
                        route,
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
                    return fulfillJson(route, { error: message }, 404);
                }
            }

            if (method === 'POST' && path === '/api/ordenes') {
                const body = req.postDataJSON() as {
                    direccionId?: number;
                    sucursalId?: number;
                    servicioEnvioId?: number;
                    notas?: string | null;
                };
                if ((!body.direccionId && !body.sucursalId) || !body.servicioEnvioId) {
                    return fulfillJson(route, { error: 'Datos incompletos' }, 400);
                }
                const cart = getDynamicCart();
                if (cart.items.length === 0) {
                    return fulfillJson(route, { error: 'Carrito vacío' }, 400);
                }
                const orden = mockCreatedOrder({
                    direccionId: body.direccionId,
                    sucursalId: body.sucursalId,
                    servicioEnvioId: body.servicioEnvioId,
                    cart,
                    notas: body.notas ?? null,
                });
                clearDynamicCart();
                addDynamicOrder(orden);
                return fulfillJson(route, orden, 201);
            }

            if (method === 'GET' && /^\/api\/pagos\/webpay\/estado\/\d+$/.test(path)) {
                const id = Number(path.split('/')[5]);
                const order = findDynamicOrder(id);
                if (!order) {
                    return fulfillJson(route, { error: 'Transacción no encontrada' }, 404);
                }
                const estado =
                    order.estado === 'CONFIRMADA'
                        ? 'APROBADA'
                        : order.estado === 'CANCELADA'
                          ? 'ABORTADA'
                          : 'INICIADA';
                return fulfillJson(route, { ordenId: id, estado, motivo: null });
            }

            return route.continue();
        });
    }
}
