# Diagnóstico Arquitectónico y Plan de Migración: TanStack Query + Zustand + React Context

---

## Parte I: Análisis y Diagnóstico de Gestión de Estado en el Frontend

Tu lectura arquitectónica es **totalmente acertada**. Has dado en el clavo con la diferencia entre **React Context**, **Zustand**, **Redux** y dónde entra **TanStack Query**.

A continuación te presento un diagnóstico técnico aterrizado específicamente al código actual de **JEPLabs E-Commerce** (`Spring Boot 4 + React 19`) y una propuesta con alternativas reales.

---

### 1. La Distinción Clave: ¿Qué tipo de estado tenemos realmente en este E-Commerce?

En una aplicación full-stack donde el backend (`Spring Boot`) es el dueño de las reglas de negocio (precios GTQ/CLP, IVA, stock con `@Version`, expiración de carrito `410`, órdenes y pasarelas), el estado del frontend se divide en dos mundos muy distintos:

| Tipo de Estado | Qué es en JEPLabs E-Commerce | % del Estado del Proyecto | Herramienta Ideal |
|---|---|---|---|
| **1. Server State (Estado del Servidor)** | Productos, árbol de categorías, facetas, banners del home, pedidos, sucursales, sinónimos, carrito persistido en BD y favoritos en BD. | **~80%** | **TanStack Query** *(hoy hecho a mano con `useEffect` + variables `let cached...`)* |
| **2. Client / UI State (Estado del Cliente)** | Token JWT en memoria (`auth-token-store`), configuración de país/moneda (`ConfigProvider`), cola de `Toasts`, apertura del `CartDrawer`, filtros temporales o paso actual del wizard de `Checkout`. | **~20%** | **React Context** *(baja frecuencia)* o **Zustand** *(alta frecuencia / selectores granulares)* |

> **El error más común en React** es usar herramientas de *Client State* (Context, Zustand o Redux) para almacenar y cachear *Server State* (productos, categorías, órdenes).

---

### 2. Diagnóstico del Frontend Actual (`src/app/providers/AppProviders.tsx`)

Hoy el proyecto respeta una restricción de **cero librerías externas de estado** ([frontend/AGENTS.md](../../AGENTS.md)) y monta **7 Context Providers globales anidados** en [AppProviders.tsx](../../src/app/providers/AppProviders.tsx):

```text
ConfigProvider
 └── ToastProvider
      └── AuthProvider
           └── ProductProvider        <-- Dispara GET /api/productos?page=0&size=100 al montar
                └── CartProvider      <-- Dispara GET /api/carrito si hay sesión
                     └── FavoritesProvider <-- Dispara GET /api/favoritos/ids si hay sesión
                          └── CategoriasProvider <-- Dispara GET /api/categorias al montar
```

#### Problemas y fricciones reales detectadas hoy en el código:

1. **Estamos "reinventando TanStack Query a mano" en múltiples sitios**:
   - En [catalogApi.ts](../../src/features/catalog/api/catalogApi.ts): hay un `Map` manual (`catalogoCache`) con `CACHE_TTL_MS = 5 * 60 * 1000` y llamadas manuales a `invalidateCatalogoCache()`.
   - En [useCategorias.ts](../../src/features/catalog/hooks/useCategorias.ts): hay variables globales de módulo (`let cachedCategories = null`, `let categoriesFetchPromise = null`) para deduplicar peticiones.
   - En [useProducts.ts](../../src/features/catalog/hooks/useProducts.ts): otro singleton manual (`let cachedProducts = null`, `let productsFetchPromise = null`).
   - En cada vista admin (`AdminBannersView`, `AdminSynonymsView`, `AdminBranchesView`, `AdminOrdersView`, `AdminProductListView`): repetimos el mismo boilerplate de `const [loading, setLoading] = useState(true)`, `const [error, setError] = useState(null)` y `useEffect`.

2. **Peticiones innecesarias al montar la aplicación ("Over-fetching global")**:
   - Como `ProductProvider` y `CategoriasProvider` envuelven toda la app en `AppProviders.tsx`, **aunque un usuario entre directamente a `/login` o un admin entre a `/admin/users`**, la app descarga de inmediato 100 productos públicos y el árbol de categorías.
   - Además, en los tests unitarios con `<AppProviders>`, esos 7 `useEffect` disparándose al unísono son los que generan los warnings `An update to ...Provider inside a test was not wrapped in act(...)`.

3. **Re-renders en cascada por falta de selectores en React Context**:
   - **Caso `FavoritesProvider` en el Catálogo**: Cada `ProductCard` consume `useFavorites()`. Cuando el usuario hace clic en el corazón de **1 tarjeta** entre 24 productos en pantalla, cambia el array/Set en `FavoritesContext` y **se re-renderizan las 24 tarjetas**, porque Context no tiene selectores por ítem (`isFavorite(id)`).
   - **Caso `CartProvider`**: Cualquier componente que solo necesite la función `addToCart` (como `ProductCard` o `HomeRoute`) se re-renderiza cada vez que cambia `cartCount` o `loading` del carrito.

---

### 3. Comparativa: Context vs. Zustand vs. Redux vs. TanStack Query en JEPLabs

| Tecnología | ¿Qué resuelve? | ¿Conviene en JEPLabs? | Por qué sí / Por qué no |
|---|---|---|---|
| **React Context** | Inyección de dependencias y estado global que **cambia rara vez**. | **SÍ (Solo para Config y Auth)** | `ConfigProvider` (moneda GTQ/CLP, IVA, decimales) se carga 1 vez y nunca muta. `AuthProvider` (`isAuthenticated`, `userRol`) solo cambia en login/logout. Ahí Context es perfecto y nativo. |
| **TanStack Query** (`@tanstack/react-query`) | **Server State**: caché HTTP, TTL, deduplicación, invalidación automática, paginación y estados `isLoading`/`isError`. | **SÍ (Prioridad #1 — Altísimo valor)** | Elimina `ProductProvider`, `CategoriasProvider`, `catalogoCache`, `cachedCategories`, `cachedProducts` y el 70% de los `useEffect` del proyecto. De hecho, es el estándar oficial de **Bulletproof React**. |
| **Zustand** | **Client State** reactivo con **selectores atómicos** sin `<Provider>` y acceso fuera de React. | **SÍ (Prioridad #2 — Selectivo)** | Ideal para `Favorites` (re-renderizar solo 1 `ProductCard` al marcar favorito), `Toast` (poder disparar un toast desde `http-session.ts` sin pasar por hooks) y el estado UI de `CartDrawer` / `Checkout`. Pesa **~1.2 kB**. |
| **Redux Toolkit (RTK)** | Máquina de estados global con bus de eventos (`dispatch`), reducers puros y time-travel debugging. | **NO conviene en este proyecto** | En JEPLabs la lógica transaccional pesada vive en **Spring Boot**. Usar Redux obligaría a escribir `slices`, `thunks` y `reducers` para datos que son simples copias temporales de PostgreSQL. Si se usara RTK, sería solo por *RTK Query*, pero **TanStack Query + Zustand** es mucho más ligero y natural con la arquitectura actual. |

---

### 4. Mapa de Arquitectura Recomendado (Híbrido Moderno Bulletproof React)

Si combinamos lo mejor de cada herramienta según la frecuencia de actualización y el origen del dato, la arquitectura queda así:

```mermaid
flowchart TD
    subgraph ServerState["1. Server State — TanStack Query (Caché HTTP + Invalidación)"]
        QCat["useQuery(['categorias'])\nÁrbol de Categorías"]
        QProd["useQuery(['productos', params])\nCatálogo, Facetas, Home Sliders"]
        QAdmin["useQuery(['admin', recurso])\nBanners, Sinónimos, Órdenes, Usuarios"]
        QCartData["useQuery(['carrito'])\nDatos del Carrito + Expiración 410"]
    end

    subgraph ClientLowFreq["2. Client State Baja Frecuencia — React Context"]
        CtxConfig["ConfigProvider\n(País GT/CL, Moneda, IVA, Decimales)"]
        CtxAuth["AuthProvider\n(Sesión, Rol, Refresh HttpOnly)"]
    end

    subgraph ClientHighFreq["3. Client/UI State Alta Frecuencia — Zustand (Selectores Atómicos)"]
        ZFav["useFavoritesStore\nSelector por ID: s.ids.has(productId)"]
        ZUI["useUiStore\n(CartDrawer open/close, Toasts globales)"]
        ZCheckout["useCheckoutStore\n(Paso activo, dirección/sucursal seleccionada)"]
    end

    UI["Componentes React (Catálogo, Home, Checkout, Admin)"]
    UI --> ServerState
    UI --> ClientLowFreq
    UI --> ClientHighFreq
```

---

### 5. Tres Alternativas de Evolución para el Proyecto

Dependiendo de hasta dónde quieras llevar el frontend, tienes **3 caminos claros**:

#### Alternativa A (Recomendada — "El Estándar Bulletproof React"): Añadir **TanStack Query** (+ opcionalmente **Zustand**)
1. **Con TanStack Query**:
   - Eliminamos `ProductProvider` y `CategoriasProvider` de `AppProviders.tsx` (los datos se piden *on-demand* con `useQuery` y se comparten en caché con `staleTime: 5 * 60 * 1000`).
   - Cuando el admin crea/edita un producto, categoría o sinónimo, un simple `queryClient.invalidateQueries({ queryKey: ['productos'] })` refresca automáticamente el catálogo y el Home sin gestionar mapas manuales.
2. **Con Zustand (selectivo)**:
   - Migramos `ToastProvider`, el estado de `Favorites` (set de IDs con selector `useFavoriteById(id)`) y la apertura del `CartDrawer`.
   - Mantenemos `ConfigProvider` y `AuthProvider` en React Context (junto con `auth-token-store.ts` en memoria por seguridad XSS).

#### Alternativa B (Minimalista — Solo **TanStack Query**, manteniendo Context para UI):
- Instalar únicamente `@tanstack/react-query` para resolver todo el *Server State* (que es donde hoy está el 80% de la complejidad y las cachés manuales), y mantener `ConfigProvider`, `AuthProvider`, `ToastProvider` y `CheckoutProvider` en React Context.
- Es la opción con mejor relación **beneficio / líneas de código eliminadas**.

#### Alternativa C (Cero Dependencias Nuevas — Optimizar los Context actuales):
- Si prefieres mantener `package.json` sin nuevas librerías:
  1. **Separar Contextos de Estado y de Acciones (Split Context Pattern)**: Dividir `CartContext` en `CartStateContext` (datos que cambian) y `CartActionsContext` (`addToCart`, `removeFromCart` con referencias estables en `useMemo`), para que `ProductCard` no se re-renderice cuando cambia `cartCount`.
  2. **Sacar `ProductProvider` de `AppProviders.tsx`**: Para que no descargue 100 productos en rutas donde no se usan (como `/login` o `/admin`).
  3. **Usar `useSyncExternalStore` nativo de React 19**: Para `auth-token-store.ts` o un mini-store de favoritos con selectores sin instalar Zustand.

---

### Mi Recomendación Directa para Tu Proyecto

1. **Descarta Redux**: No aporta ventajas a la arquitectura de JEPLabs y añadiría mucho código repetitivo.
2. **La combinación ganadora es**:
   - **React Context** $\rightarrow$ `ConfigProvider` (multipaís GT/CL) y `AuthProvider` (sesión JWT + Refresh Cookie).
   - **TanStack Query** $\rightarrow$ Todo lo que viene de Spring Boot (`/api/productos`, `/api/categorias`, `/api/banners`, `/api/admin/...`).
   - **Zustand** $\rightarrow$ Interacciones frecuentes de UI y selectores granulares (`Favorites` por `productId`, `Toasts` invocables desde fuera de React y estado del `CartDrawer` / `Checkout`).

---

## Parte II: Justificación Profesional del Estándar TanStack Query + Zustand (2025–2026)

**Sí, rotundamente.** Hoy en día en la industria (2025–2026), la combinación **TanStack Query + Zustand + React Hook Form/Zod + URL SearchParams** (dejando React Context solo para configuración estática/Auth) es considerada **el estándar de oro profesional** para SPAs en React y, de hecho, es **el stack oficial sobre el que se diseñó Bulletproof React** (la arquitectura que ya usa este repositorio).

---

### 1. ¿Por qué es la mejor práctica profesional para un E-Commerce como JEPLabs?

En ingeniería frontend moderna ya no se habla de "un gestor de estado global para todo" (como se hacía con Redux en 2017–2020), sino de **dividir el estado en 4 categorías especializadas**, donde JEPLabs ya tiene resueltas las 2 primeras y la **Opción A** completa las 2 restantes:

| Categoría de Estado | Herramienta Estándar | Estado actual en JEPLabs | Qué aporta en Producción |
|---|---|---|---|
| **1. URL / Navigation State** | `React Router` (`useSearchParams`) | **Ya implementado** (`?search=`, `?sort=`, `?page=`, `?categoriaId=`) | URLs compartibles, botón "Atrás" del navegador funcional y deep-linking desde Admin. |
| **2. Form State** | `React Hook Form` + `Zod` | **Ya implementado** (`zod 4.4`, `react-hook-form 7`) | Validación tipada sin re-renderizar en cada tecla y paridad con DTOs de Spring Boot. |
| **3. Server / Async State** | **TanStack Query** (`@tanstack/react-query`) | *Hoy hecho a mano* (`catalogoCache`, `cachedCategories`, `cachedProducts`, `useEffect`) | Caché por `queryKey`, deduplicación automática de llamadas concurrentes, `staleTime`, invalidación declarativa, reintentos y `keepPreviousData` en paginación. |
| **4. Client / UI State** | **Zustand** *(alta frecuencia)* + **Context** *(baja frecuencia)* | *Hoy todo en 7 Contexts anidados* (`AppProviders.tsx`) | Selectores atómicos (`O(1)` re-renders en grillas de productos), cero *Provider Hell*, y posibilidad de leer/mutar estado fuera de componentes React (ej. disparar un Toast desde un interceptor HTTP). |

---

### 2. Tres ejemplos concretos donde esta dupla brilla en tu proyecto

#### Ejemplo 1: Marcar un Favorito en una grilla de 24 productos (`Zustand`)
- **Hoy (con `FavoritesProvider` en Context)**: Al hacer clic en el corazón de 1 tarjeta, cambia el estado del Context y React vuelve a ejecutar el render de las **24 tarjetas** (`ProductCard`) y de cualquier otro consumidor de `useFavorites()`.
- **Con Zustand**:
  ```ts
  // Cada ProductCard solo se suscribe al booleano de SU propio ID:
  const isFav = useFavoritesStore((s) => s.favoriteIds.includes(product.id));
  ```
  Cuando el usuario marca o desmarca un producto, **solo se re-renderiza esa única tarjeta (1 de 24)**. Las otras 23 ni se enteran.

#### Ejemplo 2: Sincronización automática Admin $\leftrightarrow$ Tienda (`TanStack Query`)
- **Hoy (con cachés manuales)**: En `searchSynonymsApi.ts` y `productsAdminApi.ts` tuvimos que acordarnos de importar y llamar a `invalidateCatalogoCache()` a mano en cada método (`create`, `update`, `toggleStatus`, `remove`), y en `useCategorias.ts` llamar a `reloadCategorias()`. Si en un endpoint nuevo alguien olvida esa línea, la tienda muestra datos viejos por 5 minutos.
- **Con TanStack Query**:
  ```ts
  onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
  }
  ```
  Cualquier vista activa o futura que dependa de `['catalog']` (Home, Catálogo, Categorías, Admin) se marca como *stale* y se sincroniza sola en segundo plano.

#### Ejemplo 3: Carga bajo demanda vs. Montaje global (`TanStack Query`)
- **Hoy**: `AppProviders.tsx` monta `ProductProvider` y `CategoriasProvider` en la raíz. Si un administrador entra a `/admin/orders`, el navegador igual descarga `GET /api/productos?page=0&size=100` en segundo plano aunque esa pantalla no muestre productos.
- **Con TanStack Query**: `<QueryClientProvider>` en la raíz **no dispara ninguna petición por sí solo**. Las peticiones solo se ejecutan cuando un componente que llama a `useQuery({ queryKey: ['products', ...] })` está realmente montado en pantalla, y si dos componentes piden lo mismo a la vez (ej. `CategoriasNav` y `CategoryProductsView`), TanStack Query hace **1 solo `fetch` HTTP** y comparte el resultado entre ambos.

---

### 3. ¿Cómo se adopta profesionalmente sin romper nada de lo que ya construimos?

El secreto para que una migración a **TanStack Query + Zustand** sea segura y limpia en un proyecto que ya tiene **decenas de suites de tests pasando (Vitest + MSW + Cypress)** es el **Patrón de Fachada (Facade Hooks)**:

1. **Mantener las firmas públicas de los hooks actuales**:
   - Tus componentes siguen llamando a `useCategorias()`, `useFavorites()`, `useToast()`, `usePublicBanners()` o `useHomeCatalogSections()`.
   - Por dentro, reemplazamos los `useState`/`useEffect`/variables `let cached...` por `useQuery` / `useMutation` (TanStack Query) o por stores de Zustand (`useToastStore`, `useFavoritesStore`).
   - Así **ninguna vista ni test existente se rompe** durante la transición.
2. **Respetar las invariantes de seguridad ([AGENTS.md](../../../AGENTS.md))**:
   - `auth-token-store.ts` (Access Token en RAM + `sessionStorage`) y `fetchWithAuth` (renovación por cookie `HttpOnly` e intercepción de `401`/`502`) **se mantienen intactos** como la capa de transporte HTTP que alimenta a las funciones de `queryFn` y `mutationFn`.
   - Nota: En `frontend/AGENTS.md` actualmente existe una regla que prohibía instalar Zustand/librerías externas porque no estaban en `package.json`; al adoptar esta arquitectura, actualizaremos esa sección de `frontend/AGENTS.md` para oficializar `@tanstack/react-query` y `zustand`.

---

## Parte III: Plan de Migración Incremental Paso a Paso

> **Principio rector de la migración**: **Cero regresiones (Zero-Breakage Migration)**.  
> Cada fase mantiene intactas las firmas públicas de los hooks exportados por `@/app/providers` y `@/features/*`, de modo que todas las suites de Vitest, `vitest-axe` y Cypress continúen pasando al finalizar cada paso.

---

### Fase 1: Gobernanza, Instalación e Infraestructura Base (`QueryClient` + `test-utils`)

#### Paso 1.1: Actualización de Reglas de Arquitectura y `package.json`
1. Instalar con `pnpm` en `/frontend`:
   ```bash
   pnpm --dir frontend add @tanstack/react-query zustand
   ```
2. Actualizar `frontend/AGENTS.md` (Sección 1) para registrar `@tanstack/react-query` (gestión de *Server State*) y `zustand` (gestión de *Client/UI State* de alta frecuencia) como parte oficial del stack Bulletproof React, manteniendo la prohibición de Redux, MobX y Axios.

#### Paso 1.2: Configuración Central de `QueryClient` (`src/lib/react-query.ts`)
1. Crear `frontend/src/lib/react-query.ts` con una configuración pensada para el dominio de JEPLabs:
   - `staleTime: 5 * 60 * 1000` (5 minutos por defecto para catálogo/categorías, reemplazando `CACHE_TTL_MS`).
   - `gcTime: 10 * 60 * 1000` (10 minutos en memoria antes de recolectar basura).
   - `refetchOnWindowFocus: false` (evita ráfagas de peticiones al cambiar de pestaña y preserva la estabilidad del flujo de checkout Webpay/QPayPro).
   - `retry: (failureCount, error) => ...`: **No reintentar** ante errores de negocio o sesión (`400`, `401`, `403`, `404`, `409`, `410 CARRITO_EXPIRADO`, `422`), reintentando máximo 1 vez solo ante fallos transitorios de red.
2. Definir fábrica centralizada de llaves (`queryKeys`) en `src/lib/query-keys.ts`:
   ```ts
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
           adminDetail: (id: number) => [...queryKeys.products.all, 'admin-detail', id] as const,
       },
       banners: {
           all: ['banners'] as const,
           public: (seccion: string) => [...queryKeys.banners.all, 'public', seccion] as const,
           admin: (seccion?: string) => [...queryKeys.banners.all, 'admin', seccion ?? 'ALL'] as const,
       },
       synonyms: {
           all: ['synonyms'] as const,
       },
       branches: {
           all: ['branches'] as const,
           public: () => [...queryKeys.branches.all, 'public'] as const,
           admin: () => [...queryKeys.branches.all, 'admin'] as const,
       },
       cart: {
           all: ['cart'] as const,
       },
       favorites: {
           all: ['favorites'] as const,
           ids: () => [...queryKeys.favorites.all, 'ids'] as const,
           page: (page: number, size: number) => [...queryKeys.favorites.all, 'page', page, size] as const,
       },
   };
   ```

#### Paso 1.3: Integración en `AppProviders.tsx` y `src/test/`
1. Envolver `AppProviders.tsx` con `<QueryClientProvider client={queryClient}>`.
2. Para entornos de test (Vitest), proveer un helper `createTestQueryClient()` (`retry: false`, `gcTime: 0`) que se limpie entre tests en `src/test/setup.ts` (`afterEach(() => queryClient.clear())`), garantizando aislamiento total entre pruebas unitarias.

---

### Fase 2: Migración de Estado UI y Alta Frecuencia a Zustand (`Toast` y `Favorites`)

#### Paso 2.1: Store Global de Notificaciones (`useToastStore`)
1. Crear `src/stores/toast-store.ts` con Zustand (`toasts`, `showSuccess`, `showError`, `showInfo`, `dismissToast`).
2. **Compatibilidad con Fachada**:
   - Mantener `useToast()` en `src/app/providers/useToast.ts` leyendo desde `useToastStore`, y dejar `<ToastProvider>` como simple contenedor que renderiza `<ToastContainer />` sin Context overhead.
   - **Beneficio adicional**: Cualquier módulo fuera de React (por ejemplo, interceptores de sesión o servicios) podrá invocar `useToastStore.getState().showError(...)` directamente.

#### Paso 2.2: Store de Favoritos con Selectores Atómicos (`useFavoritesStore`)
1. Crear `src/features/favorites/store/favorites-store.ts` con Zustand:
   - Estado: `favoriteIds: number[]`, `loading: boolean`.
   - Selector atómico para tarjetas de catálogo:
     ```ts
     export const useIsProductFavorite = (productId: number): boolean =>
         useFavoritesStore((state) => state.favoriteIds.includes(productId));
     ```
2. Actualizar `FavoriteButton` / `ProductCard` para usar el selector atómico `useIsProductFavorite(product.id)` (logrando `O(1)` re-renders al marcar un favorito en listados de 24+ tarjetas).
3. Mantener el hook fachada `useFavorites()` en `@/app/providers` apuntando al store de Zustand para que todas las pruebas unitarias y de accesibilidad existentes sigan funcionando sin cambios.

---

### Fase 3: Migración de Catálogo, Categorías, Home y Banners a TanStack Query

#### Paso 3.1: Árbol de Categorías (`useCategorias`)
1. En `src/features/catalog/hooks/useCategorias.ts`:
   - Eliminar `let cachedCategories = null` y `let categoriesFetchPromise = null`.
   - Reemplazar `useState` + `useEffect` por `useQuery({ queryKey: queryKeys.categories.tree(), queryFn: categoriesApi.getAll, staleTime: 5 * 60 * 1000 })`.
   - Convertir `createCategory`, `updateCategory` y `deleteCategory` en `useMutation` que en su `onSuccess` ejecuten `queryClient.invalidateQueries({ queryKey: queryKeys.categories.all })`.
2. **Retrocompatibilidad**: El hook sigue retornando exactamente `{ arbolCategorias, loading, createCategory, updateCategory, deleteCategory, reloadCategorias }`.

#### Paso 3.2: Catálogo Público, Secciones del Home y Sinónimos
1. En `src/features/catalog/hooks/useHomeCatalogSections.ts`:
   - Usar `useQuery` dependiente (`enabled: Boolean(destacadosCatId)`) con `queryKeys.products.byCategory(id, sectionSize)`.
2. En `ProductCatalog.tsx` y `useProductosByCategory.ts`:
   - Reemplazar `useEffect` + `serverData` manual por `useQuery({ queryKey: queryKeys.products.publicList(queryParams.toString()), queryFn: () => getCatalogo(queryParams), placeholderData: keepPreviousData })`.
   - Gracias a `placeholderData: keepPreviousData`, al cambiar de página o filtro en `/catalogo`, la grilla mantiene los productos anteriores con transición suave sin parpadeos ni estados intermedios vacíos.
3. En `productsAdminApi.ts` y `searchSynonymsApi.ts`:
   - Al mutar productos o sinónimos, invalidar `queryClient.invalidateQueries({ queryKey: queryKeys.products.all })` y eliminar el `Map` manual `catalogoCache` de `catalogApi.ts`.

#### Paso 3.3: Desacoplamiento de `ProductProvider` en `AppProviders.tsx`
1. En `src/features/catalog/hooks/useProducts.ts`:
   - Reemplazar `let cachedProducts = null` por `useQuery` bajo demanda (`enabled` solo cuando un consumidor solicita el listado).
   - Así, al entrar a `/login`, `/register` o `/admin/orders`, **no se descargan los 100 productos públicos** innecesariamente.

#### Paso 3.4: Banners del Home y Admin Banners
1. En `usePublicBanners.ts` y `useAdminBanners.ts`:
   - Migrar a `useQuery({ queryKey: queryKeys.banners.public(seccion), ... })` y `useMutation` con actualización optimista (`onMutate`) en `reordenarAdmin` y `toggleEstadoAdmin`, invalidando automáticamente el carrusel público al editar banners en `/admin/banners`.

---

### Fase 4: Panel Administrativo y Carrito (Respetando Invariante HTTP `410 GONE`)

#### Paso 4.1: Vistas Paginadas de Administración (`Productos`, `Pedidos`, `Usuarios`, `Sucursales`, `Sinónimos`)
1. Migrar `useAdminProducts.ts`, `useAdminOrdersLogic.ts`, `AdminBranchesView.tsx` y `AdminSynonymsView.tsx` a `useQuery` + `useMutation` con `placeholderData: keepPreviousData`.

#### Paso 4.2: Carrito y Preservación Estricta de Expiración (`410 GONE`)
1. Mantener intacta la lógica de negocio de `CartProvider` / `useCart`:
   - El estado UI del drawer (`isCartOpen`, `openCart`, `closeCart`) se mueve a un store ligero en Zustand (`useCartUiStore`), evitando re-renders en `Navbar` y `ProductCard`.
   - La intercepción de `ApiError` con `status === 410` (`"codigo": "CARRITO_EXPIRADO"`) y el flujo de restauración (`POST /api/carrito/restaurar`) se preservan intactos, garantizando el cumplimiento de la invariante `3.2` de `AGENTS.md`.

---

### Fase 5: Limpieza Arquitectónica Definitiva (Eliminación de Andamiaje de Transición)

#### Paso 5.1: Simplificación de `AppProviders.tsx` (Eliminación de Providers Obsoletos)
1. Retirar `ProductProvider.tsx`, `CategoriasProvider.tsx`, `FavoritesProvider.tsx` y `ToastProvider.tsx` del árbol de `AppProviders.tsx`, ya que su estado ahora vive en `<QueryClientProvider>` (TanStack Query) y en stores de Zustand.
2. Dejar `AppProviders.tsx` reducido únicamente a los 3 niveles esenciales:
   ```tsx
   export function AppProviders({ children }: AppProvidersProps) {
       return (
           <QueryClientProvider client={queryClient}>
               <ConfigProvider>
                   <AuthProvider>
                       <CartProvider>{children}</CartProvider>
                       <ToastContainer />
                   </AuthProvider>
               </ConfigProvider>
           </QueryClientProvider>
       );
   }
   ```

#### Paso 5.2: Separación de Queries de Lectura vs. Mutations de Escritura
1. Separar hooks de lectura pública (`useCategorias()`, `useProducts()`) de los hooks de mutación administrativa (`useAdminCategorias()`, `useAdminProductsMutations()`), evitando que componentes públicos de la tienda (como `CategoriasNav`) instancien hooks `useMutation` reservados para el panel `/admin`.

#### Paso 5.3: Adopción de Selectores Atómicos en Componentes de Grilla
1. En `FavoriteButton.tsx` / `ProductCard.tsx`, consumir directamente el selector atómico `useIsProductFavorite(productoId)` de Zustand para garantizar re-renders `O(1)` al interactuar con tarjetas del catálogo.

---

### Resumen de Estado Final tras la Migración

| Módulo / Estado | Antes de la Migración | Después de la Migración (Definitivo) |
|---|---|---|
| **`Config` (GT/CL, Moneda, IVA)** | React Context (`ConfigProvider`) | **React Context** *(sin cambios — baja frecuencia)* |
| **`Auth` (JWT RAM + Cookie HttpOnly)** | React Context + `auth-token-store.ts` | **React Context + `auth-token-store.ts`** *(sin cambios — invariante 3.1)* |
| **`Toasts` Globales** | React Context (`ToastProvider`) | **Zustand (`useToastStore`)** + `<ToastContainer />` sin Context |
| **`Favorites` (Corazón en `ProductCard`)** | React Context (`FavoritesProvider` — re-render global) | **Zustand (`useFavoritesStore`)** con selector atómico `useIsProductFavorite(id)` |
| **Árbol de Categorías (`/api/categorias`)** | Variable `let cachedCategories` + `CategoriasProvider` | **TanStack Query (`queryKeys.categories.tree()`)** separado en `useCategorias` (lectura) y `useAdminCategorias` (escritura) |
| **Catálogo, Facetas y Home Sliders** | `Map` manual `catalogoCache` + `ProductProvider` global | **TanStack Query (`keepPreviousData`, carga bajo demanda sin `ProductProvider`)** |
| **Admin (`Banners`, `Sinónimos`, `Sucursales`, `Productos`, `Órdenes`)** | `useState` + `useEffect` manual en cada vista | **TanStack Query (`useQuery` + `useMutation` + invalidación automática)** |

---

### Checklist de Verificación por Fase

Al concluir cada una de las 5 fases de implementación se debe ejecutar:

```bash
pnpm --dir frontend exec tsc --noEmit
pnpm --dir frontend test --run
pnpm --dir frontend run build
```

Garantizando **0 errores de TypeScript**, **100% de suites unitarias y de accesibilidad (`vitest-axe`) en verde** y **build de producción limpio**.

---

## Parte IV: Distinción entre Código Definitivo y Andamiaje de Transición

Es una **excelente pregunta de arquitectura**, y la respuesta tiene un matiz clave que separa un código "parcheado" de una arquitectura **Senior / Bulletproof React definitiva**:

Hay una parte de esa estrategia que **SÍ es el código definitivo ideal**, y otra pequeña parte que **es solo andamiaje de transición** y que conviene limpiar en el último paso para no dejar deuda técnica.

Te explico exactamente cuál es cuál:

---

### 1. Lo que SÍ es Código Definitivo (y es la Mejor Práctica Mundial)

En **Bulletproof React**, **nunca** debes llamar a `useQuery({ queryKey: [...], queryFn: ... })` ni a `create(...)` de Zustand directamente dentro de tus componentes visuales (`.tsx`).

- **Mala práctica (acoplar la UI a la librería)**:
  ```tsx
  // ❌ MAL: El componente visual conoce queryKeys, tiempos de caché y funciones HTTP
  export function CategoriasNav() {
      const { data: arbolCategorias = [], isLoading } = useQuery({
          queryKey: ['categories', 'tree'],
          queryFn: categoriesApi.getAll,
          staleTime: 300_000,
      });
  }
  ```
- **Buena práctica definitiva (Custom Domain Hooks)**:
  ```tsx
  // ✅ BIEN (Código Definitivo): El componente pide datos al hook de su dominio
  export function CategoriasNav() {
      const { arbolCategorias, loading } = useCategorias();
  }
  ```

**¿Por qué encapsular TanStack Query y Zustand dentro de tus propios hooks (`useCategorias`, `usePublicBanners`, `useHomeCatalogSections`, `useToast`, `useFavorites`) es la arquitectura definitiva?**
1. **Inversión de dependencias**: Tus componentes de UI no saben ni les importa si por debajo usas TanStack Query, Zustand o React Context.
2. **Centralización**: El `staleTime`, los `queryKey` y la validación Zod (`parseApi`) viven en **un solo archivo** (`features/catalog/hooks/useCategorias.ts`), no repetidos en 10 pantallas.
3. **Tests limpios**: Tus tests de componentes siguen siendo legibles y desacoplados.

---

### 2. Lo que NO debe quedar de forma definitiva (El andamiaje de transición que debemos limpiar al final)

Si nos quedáramos solo en la transición a mitad de camino, quedarían **3 cosas artificiales** que **sí debemos limpiar en el último paso** para que la arquitectura quede 100% pura:

#### A. Eliminar los `<Provider>` sobrantes de `AppProviders.tsx`
- **Durante la transición**: Mantenemos `<ProductProvider>`, `<CategoriasProvider>`, `<FavoritesProvider>` y `<ToastProvider>` en `AppProviders.tsx` para no romper nada mientras migramos archivo por archivo.
- **En el código definitivo**: Como TanStack Query usa un único `<QueryClientProvider>` y Zustand **no necesita Providers**, eliminamos `ProductProvider.tsx`, `CategoriasProvider.tsx`, `FavoritesProvider.tsx` y `ToastProvider.tsx`.
- Tu `AppProviders.tsx` definitivo pasa de **7 niveles de anidación** a solo **3**:
  ```tsx
  // Estado definitivo de AppProviders.tsx (limpio, sin Provider Hell)
  export function AppProviders({ children }: AppProvidersProps) {
      return (
          <QueryClientProvider client={queryClient}>
              <ConfigProvider>
                  <AuthProvider>
                      <CartProvider>{children}</CartProvider>
                      <ToastContainer />
                  </AuthProvider>
              </ConfigProvider>
          </QueryClientProvider>
      );
  }
  ```

#### B. Separar Lectura (`Query`) de Escritura (`Mutations`) en hooks compartidos entre Tienda y Admin
- **Hoy**: `useCategorias()` devuelve tanto `{ arbolCategorias, loading }` (que usa la barra de navegación pública `CategoriasNav`) como `{ createCategory, updateCategory, deleteCategory }` (que solo usa `/admin/categorias`).
- **En el código definitivo**:
  - `CategoriasNav` (tienda pública) no tiene por qué instanciar 3 `useMutation` de administrador en cada render.
  - Lo ideal en el paso final es tener:
    - `useCategorias()` $\rightarrow$ ligero, solo lectura (`useQuery`) para toda la tienda pública.
    - `useAdminCategoriasMutations()` (o `useAdminCategorias()`) $\rightarrow$ con `createCategory`, `updateCategory`, `deleteCategory` (`useMutation`) exclusivo para `/admin/categorias`.

#### C. Usar el Selector Atómico en `ProductCard` / `FavoriteButton`
- **Durante la transición**: `useFavorites()` devuelve todo el objeto `{ favoriteIds, isFavorite, toggleFavorite }`.
- **En el código definitivo**: En `FavoriteButton.tsx` (que se monta 24 veces en el catálogo), cambiamos de `const { isFavorite } = useFavorites()` al selector atómico `const isFav = useIsProductFavorite(productoId)` para obtener la ganancia real de rendimiento `O(1)` de Zustand.

---

### Resumen: ¿Cómo queda el Plan?

| Elemento | ¿Es transitorio o definitivo? | Acción final |
|---|---|---|
| **Custom Hooks de dominio** (`useCategorias`, `usePublicBanners`, `useToast`, etc.) | **100% Definitivo** | Se conservan como la API pública limpia de cada módulo. |
| **`ProductProvider`, `CategoriasProvider`, `FavoritesProvider`, `ToastProvider`** | **Transitorio** | Se **eliminan** en la última fase para limpiar `AppProviders.tsx`. |
| **Mutaciones Admin mezcladas en hooks públicos** (`createCategory` dentro de `useCategorias`) | **Transitorio** | Se **separan** en la última fase (`useCategorias` lectura vs `useAdminCategorias` escritura). |
