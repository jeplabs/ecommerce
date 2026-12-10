# Guía de Mejores Prácticas de Testing Frontend (Estándar 2026) — JEPLabs E-Commerce

Esta guía documenta la arquitectura, convenciones y mejores prácticas profesionales de testing del frontend de **JEPLabs E-Commerce** bajo **Bulletproof React (BPR)**:

- **Pruebas Unitarias y de Integración**: **Vitest 4** + **React Testing Library (RTL 16)** + **User Event 14**.
- **Accesibilidad Automatizada (WCAG 2.1 AA)**: **`vitest-axe` (`axe-core`)**.
- **Simulación de Red (API Mocking)**: **MSW 2 (Mock Service Worker)** con registros dinámicos en memoria (`*-registry.ts`).
- **Aislamiento de Estado**: Limpieza determinista de **TanStack Query 5** (`QueryClient`) y **Zustand 5** en cada test.
- **Pruebas End-to-End (E2E)**: **Playwright 1.65** con **Page Object Model (POM) granular por vista**, **Custom Fixtures (`test.extend`)**, **Jerarquía de Locators Semánticos (`getByRole`, `getByLabel`)** y organización por **Historias de Usuario (`e2e/specs/`)**.

---

## Tabla de Contenidos

1. [Arquitectura del Trofeo de Testing y Responsabilidades](#1-arquitectura-del-trofeo-de-testing-y-responsabilidades)
2. [Scripts Oficiales de Ejecución](#2-scripts-oficiales-de-ejecución)
3. [Estructura de Archivos y Convención de Extensiones](#3-estructura-de-archivos-y-convención-de-extensiones)
4. [Jerarquía Oficial de Locators Orientados al Usuario (RTL y Playwright)](#4-jerarquía-oficial-de-locators-orientados-al-usuario-rtl-y-playwright)
5. [Pruebas Unitarias e Integración con Vitest 4 + React Testing Library](#5-pruebas-unitarias-e-integración-con-vitest-4--react-testing-library)
6. [Aislamiento de TanStack Query 5, Zustand 5 y Concurrencia en Tests](#6-aislamiento-de-tanstack-query-5-zustand-5-y-concurrencia-en-tests)
7. [Pruebas de Accesibilidad Automatizadas con `vitest-axe` (`*.a11y.test.tsx`)](#7-pruebas-de-accesibilidad-automatizadas-con-vitest-axe-a11ytesttsx)
8. [Simulación de API con MSW 2 y Registros Dinámicos (`*-registry.ts`)](#8-simulación-de-api-con-msw-2-y-registros-dinámicos--registryts)
9. [Arquitectura E2E con Playwright 1.65 (POM + Fixtures + User Stories)](#9-arquitectura-e2e-con-playwright-165-pom--fixtures--user-stories)
10. [Cobertura de Código (`vite.config.ts`) y Criterios de Calidad](#10-cobertura-de-código-viteconfigts-y-criterios-de-calidad)

---

## 1. Arquitectura del Trofeo de Testing y Responsabilidades

Seguimos el modelo de **Testing Trophy** adaptado a aplicaciones React modernas con estado de servidor en TanStack Query y estado de UI en Zustand:

| Capa | Herramienta | Patrón de Archivo | Qué Verifica |
|---|---|---|---|
| **1. Estático** | TypeScript 6 (`strict: true`) + ESLint 9 | `*.ts`, `*.tsx` | Contratos de tipos, esquemas inferidos de Zod y reglas de React Hooks. |
| **2. Unitario** | Vitest 4 | `src/**/*.test.ts` | Funciones puras (`utils/`, `lib/`), validadores Zod, formateadores de moneda (`GTQ`/`CLP`), cálculos de árbol de categorías y stores aislados. |
| **3. Integración (Componentes y Hooks)** | Vitest 4 + RTL + MSW 2 | `src/**/*.test.tsx` | Componentes y hooks de dominio (`useQuery`, `useMutation`, Zustand) interactuando contra respuestas HTTP simuladas por MSW. |
| **4. Accesibilidad (a11y)** | Vitest 4 + `vitest-axe` | `src/**/*.a11y.test.tsx` | Cumplimiento de normas **WCAG 2.1 AA** (roles ARIA, etiquetas de formulario, modales, estados vacíos y alertas de error). |
| **5. End-to-End (E2E)** | Playwright 1.65 | `e2e/specs/**/*.spec.ts` | Viajes de usuario completos (User Journeys) en navegador Chromium real, incluyendo flujos multipaís (`e2e-gt` y `e2e-cl`). |

---

## 2. Scripts Oficiales de Ejecución

Todos los comandos se ejecutan con **`pnpm`** dentro de `/frontend` (o desde la raíz con `pnpm --dir frontend <script>`):

| Comando | Descripción |
|---|---|
| `pnpm test` | Ejecuta toda la suite de Vitest (unitarios, integración y accesibilidad) en una pasada (`--pool=threads`). |
| `pnpm run test:watch` | Ejecuta Vitest en modo interactivo continuo durante el desarrollo. |
| `pnpm run test:coverage` | Genera el reporte de cobertura V8 (`coverage/`) sobre toda la estructura Bulletproof React. |
| `pnpm exec playwright install chromium` | *(Una sola vez por máquina)* Descarga el binario oficial de Chromium para Playwright. |
| `pnpm run test:e2e` | Ejecuta la suite completa de Playwright (`e2e-gt` y `e2e-cl`), levantando Vite automáticamente si no está activo. |
| `pnpm run test:e2e:ui` | Abre el **UI Mode** interactivo de Playwright con línea de tiempo, inspección de DOM y trazas de red. |
| `pnpm run test:e2e:report` | Abre el último reporte HTML generado por Playwright. |

---

## 3. Estructura de Archivos y Convención de Extensiones

Para evitar colisiones entre **Vitest** y **Playwright**, la separación por extensión y ubicación es estricta:

- **`src/**/*.test.ts` / `src/**/*.test.tsx`**: Colocalizados junto al código fuente que prueban (ejecutados exclusivamente por **Vitest**).
- **`src/**/*.a11y.test.tsx`**: Pruebas de accesibilidad con `vitest-axe` colocalizadas junto a su vista o componente (ejecutadas por **Vitest**).
- **`e2e/specs/**/*.spec.ts`**: Especificaciones End-to-End agrupadas por dominio e historia de usuario (ejecutadas exclusivamente por **Playwright**).

```text
frontend/
├── e2e/                                            # Suite E2E con Playwright 1.65
│   ├── fixtures/
│   │   ├── api-mock.ts                             # Controlador de red conectado a los registries de MSW
│   │   └── test.ts                                 # Fixture base.extend (inyecta apiMock y Page Objects)
│   ├── pages/                                      # Page Object Models (1 clase por ruta/vista)
│   │   ├── LoginPage.ts                            # /login y acciones de sesión en Navbar
│   │   ├── RegisterPage.ts                         # /register
│   │   ├── CatalogPage.ts                          # /catalogo y /categoria/*
│   │   ├── ProductDetailPage.ts                    # /producto/:slug
│   │   ├── CartPage.ts                             # /cart
│   │   ├── CheckoutPage.ts                         # /checkout y /checkout/success
│   │   ├── ProfilePage.ts                          # /profile/*
│   │   ├── AdminProductsPage.ts                    # /admin/products y /admin/products/new
│   │   ├── AdminOrdersPage.ts                      # /admin/orders
│   │   ├── AdminUsersPage.ts                       # /admin/users y /admin/users/:id/edit
│   │   └── index.ts
│   └── specs/                                      # Especificaciones organizadas por Dominio y User Story
│       ├── auth/
│       │   ├── login.spec.ts
│       │   ├── register.spec.ts
│       │   └── logout.spec.ts
│       ├── catalog/
│       │   ├── catalog-search-filters.spec.ts
│       │   ├── category-navigation.spec.ts
│       │   ├── product-detail.spec.ts
│       │   └── multicountry-cl.spec.ts
│       ├── checkout/
│       │   ├── cart-lifecycle.spec.ts
│       │   ├── guest-protection.spec.ts
│       │   ├── bank-transfer-checkout.spec.ts
│       │   └── webpay-polling-recovery.spec.ts
│       ├── profile/
│       │   ├── profile-tabs.spec.ts
│       │   ├── order-cancellation-receipt.spec.ts
│       │   └── favorites-wishlist.spec.ts
│       └── admin/
│           ├── admin-products.spec.ts
│           ├── admin-orders.spec.ts
│           └── admin-users.spec.ts
├── src/
│   ├── features/
│   │   └── <feature>/
│   │       ├── api/*.test.ts                       # Tests de contrato HTTP + validación Zod
│   │       ├── hooks/*.test.ts(x)                  # Tests de hooks TanStack Query / Zustand
│   │       └── components/*/*.test.tsx             # Tests de componentes y *.a11y.test.tsx
│   └── test/
│       ├── setup.ts                                # Ciclo de vida MSW + limpieza de QueryClient y Stores
│       ├── utils/
│       │   ├── render.tsx                          # renderWithRouter()
│       │   └── renderWithProviders.tsx             # QueryClientProvider + MemoryRouter + AuthProvider
│       └── msw/
│           ├── handlers.ts                         # Handlers HTTP para Vitest
│           ├── server.ts                           # setupServer de msw/node
│           └── fixtures/                           # Datos semilla y *-registry.ts compartidos con Playwright
├── playwright.config.ts
└── vite.config.ts
```

---

## 4. Jerarquía Oficial de Locators Orientados al Usuario (RTL y Playwright)

Tanto en **React Testing Library** (`screen.*`) como en **Playwright** (`page.*`), los selectores deben consultar la interfaz **tal como la percibe un usuario humano o un lector de pantalla**, nunca por detalles internos de implementación (clases de CSS Modules o IDs arbitrarios).

### Orden de Prioridad Obligatorio

1. **`getByRole(role, { name })` — Prioridad #1 (Estándar de Oro)**
   - Consulta el árbol de accesibilidad real del navegador (`button`, `heading`, `link`, `textbox`, `combobox`, `checkbox`, `tab`, `tablist`, `dialog`, `region`, `alert`).
   - **Ejemplo**:
     ```ts
     // ✅ Correcto: certifica que el botón existe y tiene nombre accesible
     await page.getByRole('button', { name: 'Proceder al pago' }).click();
     await page.getByRole('combobox', { name: 'Filtrar por estado' }).selectOption('ENVIADA');
     ```
2. **`getByLabel('Texto del label')` — Prioridad #2 (Campos de Formulario y Secciones ARIA)**
   - Estándar para `<input>`, `<textarea>`, `<select>` asociados a un `<label htmlFor="...">` y contenedores con `aria-label`.
   - **Ejemplo**:
     ```ts
     // ✅ Correcto: valida que el input está correctamente vinculado a su <label>
     await page.getByLabel('Correo electrónico').fill('cliente@example.com');
     await page.getByLabel('Contraseña', { exact: true }).fill('Password1!');
     ```
3. **`getByPlaceholder('Texto')` — Prioridad #3**
   - Solo para inputs auxiliares que no posean un `<label>` visible independiente (por ejemplo, el campo opcional de URL manual de imagen).
4. **`getByText('Texto')` — Prioridad #4 (Contenido No Interactivo)**
   - Para verificar párrafos, badges (`Agotado`), mensajes de estado o alertas.
5. **`getByAltText` / `getByTitle` — Prioridad #5**
   - Para imágenes (`<img alt="...">`) y elementos gráficos.
6. **`getByTestId('id')` — Prioridad #6 (Válvula de Escape)**
   - Solo cuando el elemento es un contenedor visual dinámico sin rol ni etiqueta semántica propia (ej. un canvas o skeleton).
7. **`locator('css / xpath')` — Prohibido como Primera Opción**
   - Evitar selectores acoplados al DOM interno como `locator('input[name="email"]')`, `locator('#user-rol')` o `locator('.btnPrimary')`.

---

## 5. Pruebas Unitarias e Integración con Vitest 4 + React Testing Library

### Principios Clave
1. **Preferir `userEvent` sobre `fireEvent`**:
   - `@testing-library/user-event` simula la secuencia real de eventos del navegador (`pointerDown`, `mouseDown`, `focus`, `keyDown`, `input`, `click`), mientras que `fireEvent` solo despacha un evento sintético aislado.
2. **Aserciones Asíncronas (`findBy*` y `waitFor`)**:
   - Cuando un componente o hook ejecuta una query de **TanStack Query** (`useQuery`) o una mutación (`useMutation`), espera el cambio de estado con `await screen.findByText(...)` o `await waitFor(() => expect(...))` (en TanStack Query v5, `setQueryData` e `invalidateQueries` notifican a los observadores en el siguiente flush asíncrono).
   - **Una sola aserción dentro de `waitFor`**: coloca únicamente la condición de espera dentro de `waitFor` y las aserciones secundarias inmediatamente después, para que un fallo en un campo secundario falle al instante sin esperar al timeout.
   - **Cero side-effects dentro de `waitFor`**: nunca ejecutes `user.click`, `fireEvent`, `mutateAsync` ni `setState` dentro de `waitFor`, ya que su callback se re-ejecuta en bucle cada ~50ms.
   - **No usar `waitFor` para estado síncrono**: resérvalo exclusivamente para transiciones asíncronas reales (red, timers, caché de TanStack Query).
3. **Regla para `vi.mock` en Módulos ESM**:
   - Mockea siempre el módulo de origen que el componente o hook importa realmente (ej: `@/app/providers/useAuth`, `@/stores`), o mejor aún, **evita mockear hooks cuando puedes dejar que TanStack Query y Zustand hablen con MSW** o inicializar datos en el `QueryClient` aislado del test (`queryClient.setQueryData(...)`).

---

## 6. Aislamiento de TanStack Query 5, Zustand 5 y Concurrencia en Tests

Uno de los riesgos más comunes al usar gestores de caché y estado fuera del árbol de React es la **fuga de estado entre tests** (*test pollution*).

### Regla de `QueryClient` Aislado por Test
- **Nunca compartas el singleton `queryClient` entre tests** ni pases `queryClient` como 2.º argumento en hooks de producción (los hooks deben usar siempre `useQueryClient()` / `<QueryClientProvider>`).
- En tests de hooks y componentes, crea una instancia nueva con `createAppQueryClient()` usando `createQueryWrapper()` (`src/test/utils/createQueryWrapper.tsx`), `renderWithProviders` o `renderWithShopProviders`.

Adicionalmente, en [src/test/setup.ts](../../src/test/setup.ts), el hook `afterEach` garantiza limpieza determinista de estado global:
1. **DOM de React Testing Library**: `cleanup()`
2. **Handlers y Registros de MSW**: `server.resetHandlers()` + `resetDynamic*()`
3. **Tokens de Autenticación en RAM**: `clearAuthTokens()` (`auth-token-store.ts`)
4. **Caché de TanStack Query (fallback global)**: `resetQueryClientCache()` (`queryClient.clear()`)
5. **Stores de Zustand (UI State)**: `resetToastStore()`, `resetCartUiStore()`
6. **Web Storage del Navegador**: `localStorage.clear()` y `sessionStorage.clear()`

### Estabilidad y Concurrencia en Local vs. CI/CD
Para evitar *flaky tests* y contención de hilos (*thread thrashing*) al levantar 180+ entornos JSDOM + MSW en paralelo:
- **`configure({ asyncUtilTimeout: 3000 })` en `setup.ts`**: Amplía el margen máximo de espera de `waitFor` / `findBy*` de `1000ms` a `3000ms` (sin penalizar la velocidad, ya que el polling sigue siendo cada `50ms` y resuelve inmediatamente).
- **`maxWorkers: process.env.CI ? 2 : '50%'` en `vite.config.ts`**: En runners de CI/CD (`process.env.CI`) limita la concurrencia a `2` workers (evitando errores de memoria `OOM`), y en máquinas de desarrollo local utiliza el `50%` de los núcleos disponibles para ejecutar la suite rápidamente sin saturar el sistema operativo.

> **Buena práctica en tests de sesión Admin/Cliente**:
> Dado que la aplicación almacena el Access Token JWT en memoria RAM (`auth-token-store.ts`), en los tests unitarios de hooks autenticados inicializa la sesión con `setAccessToken(mockAdminAuthTokenResponse.token)` en lugar de escribir tokens en `localStorage`.

---

## 7. Pruebas de Accesibilidad Automatizadas con `vitest-axe` (`*.a11y.test.tsx`)

Contamos con más de 30 suites `*.a11y.test.tsx` que auditan el árbol DOM renderizado contra las reglas **WCAG 2.1 AA** mediante `axe-core`.

### Qué debe probar todo archivo `*.a11y.test.tsx`
No basta con auditar el componente en reposo; se deben cubrir sus **estados interactivos**:
1. **Estado principal con datos cargados** (tablas, grillas de productos, formularios).
2. **Modales y Drawers abiertos** (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`), verificando que los botones de cierre e íconos tengan `aria-label` descriptivo.
3. **Estados vacíos y mensajes de error** (`role="alert"`, `FieldError`).

```tsx
import { axe } from 'vitest-axe';
import { renderWithProviders } from '@/test/utils/renderWithProviders';

it('cumple con WCAG 2.1 AA con el modal de creación abierto', async () => {
    const { container } = renderWithProviders(<AdminSynonymsView />);
    // Abrir modal...
    const results = await axe(container);
    expect(results).toHaveNoViolations();
});
```

Ver guía complementaria en [testing-accesibilidad-axe.md](./testing-accesibilidad-axe.md).

---

## 8. Simulación de API con MSW 2 y Registros Dinámicos (`*-registry.ts`)

En lugar de devolver JSON estáticos que impiden probar flujos de escritura (como crear un producto y ver que aparece en la tabla, o registrarse y luego iniciar sesión), **`src/test/msw/fixtures/*-registry.ts`** mantiene un estado en memoria que se reinicia en cada test:

| Registro Dinámico | Dominio Simulado |
|---|---|
| `auth-registry.ts` | Registro de nuevos usuarios, validación de email duplicado (`409`) y login inmediato. |
| `products-registry.ts` | Catálogo público, facetas, paginación admin y CRUD de productos e imágenes. |
| `orders-registry.ts` | Creación de órdenes, cambio de estado admin, cancelación y subida de comprobante PDF. |
| `cart-registry.ts` | Ítems del carrito, cálculo de subtotales y metadatos de expiración deslizante. |
| `favorites-registry.ts` | Lista e IDs de favoritos del usuario (`GET/POST/DELETE /api/favoritos`). |
| `banners-registry.ts` | Carrusel Hero público y CRUD + reordenamiento administrativo de banners. |
| `branches-registry.ts` | Sucursales de retiro en tienda (activas para checkout y todas para admin). |
| `synonyms-registry.ts` | Grupos de sinónimos y expansión de búsqueda multicampo. |
| `users-registry.ts` | Listado de usuarios y actualización de rol/estado en `/admin/users`. |
| `address-registry.ts` | CRUD de direcciones de entrega y selección de dirección principal. |

**Unificación Vitest + Playwright**:
- En **Vitest**, `src/test/msw/handlers.ts` conecta estos registros con `msw/node`.
- En **Playwright**, `e2e/fixtures/api-mock.ts` (`ApiMockController`) conecta exactamente los **mismos registros** con `page.route('**/api/**', ...)`, garantizando una única fuente de verdad para los datos de prueba.

---

## 9. Arquitectura E2E con Playwright 1.65 (POM + Fixtures + User Stories)

### 9.1. Page Object Model (POM) Granular por Vista (`e2e/pages/`)
Cada ruta o vista principal de la aplicación tiene su propio Page Object independiente siguiendo el **Principio de Responsabilidad Única (SRP)**:
- `/login` $\rightarrow$ `LoginPage.ts`
- `/register` $\rightarrow$ `RegisterPage.ts`
- `/catalogo` y `/categoria/*` $\rightarrow$ `CatalogPage.ts`
- `/producto/:slug` $\rightarrow$ `ProductDetailPage.ts`
- `/cart` $\rightarrow$ `CartPage.ts`
- `/checkout` $\rightarrow$ `CheckoutPage.ts`
- `/profile/*` $\rightarrow$ `ProfilePage.ts`
- `/admin/products` $\rightarrow$ `AdminProductsPage.ts`
- `/admin/orders` $\rightarrow$ `AdminOrdersPage.ts`
- `/admin/users` $\rightarrow$ `AdminUsersPage.ts`

**Reglas de diseño de un Page Object en JEPLabs:**
1. **Encapsular locators semánticos**: Los archivos `*.spec.ts` no deben construir selectores complejos; llaman a métodos expresivos del Page Object (`await loginPage.loginAsCustomer()`, `await adminOrdersPage.changeOrderStatus(id, 'CONFIRMADA')`).
2. **Prohibido `{ force: true }`**: Playwright cuenta con *Auto-Waiting* y verificaciones nativas de *Actionability* (visibilidad, estabilidad de animación, recepción de eventos). Forzar un clic oculta bugs reales de UI (como un modal o header tapando un botón).

### 9.2. Inyección de Dependencias con Custom Fixtures (`e2e/fixtures/test.ts`)
Los tests no importan `test` desde `@playwright/test` ni instancian `new LoginPage(page)` manualmente. Importan `test` y `expect` desde `e2e/fixtures/test.ts`:

```ts
import { test, expect } from '../../fixtures/test';

test('inicia sesión como cliente y redirige a Mi cuenta (/profile)', async ({
    loginPage,
    profilePage,
}) => {
    await loginPage.loginAsCustomer();
    await expect(profilePage.heading).toBeVisible();
});
```
La fixture `apiMock` está configurada con `{ auto: true }`, por lo que reinicia todos los registros dinámicos y monta las rutas simuladas antes de cada test sin código repetitivo (`beforeEach`).

### 9.3. Organización por Dominio e Historia de Usuario (`e2e/specs/`)
Los tests E2E se agrupan en subcarpetas por dominio (`auth/`, `catalog/`, `checkout/`, `profile/`, `admin/`) y cada archivo representa una **Historia de Usuario (User Story)** cohesiva. Esto permite:
1. **Paralelización máxima**: Playwright distribuye cada archivo `.spec.ts` entre múltiples *workers* concurrentes.
2. **Diagnóstico inmediato en CI**: Si falla `e2e/specs/auth/register.spec.ts`, el equipo sabe instantáneamente qué flujo de negocio se vio afectado.

### 9.4. Certificación Multipaís en Playwright (`e2e-gt` y `e2e-cl`)
`playwright.config.ts` define dos proyectos de ejecución:
- **`e2e-gt` (Guatemala)**: Ejecuta los flujos principales con moneda `GTQ` (`Q`), 2 decimales e IVA `12%`.
- **`e2e-cl` (Chile)**: Ejecuta `e2e/specs/catalog/multicountry-cl.spec.ts` inyectando la configuración de Chile (`CLP`, símbolo `$`, **0 decimales estrictos**, IVA `19%`) a través de `apiMock.setCountryConfig('CL')`, certificando en navegador real la invariante multimoneda del repositorio.

---

## 10. Cobertura de Código (`vite.config.ts`) y Criterios de Calidad

La configuración de cobertura V8 en [vite.config.ts](../../vite.config.ts) audita toda la estructura **Bulletproof React**, aplicando una política de **exclusión quirúrgica** y **umbrales diferenciados por criticidad (Tiered Thresholds)**.

### 10.1. Qué se incluye y qué se excluye (y por qué)

```ts
include: [
    'src/app/**/*.{ts,tsx}',
    'src/components/**/*.{ts,tsx}',
    'src/features/**/*.{ts,tsx}',
    'src/hooks/**/*.{ts,tsx}',
    'src/lib/**/*.{ts,tsx}',
    'src/stores/**/*.{ts,tsx}',
    'src/utils/**/*.{ts,tsx}',
],
exclude: [
    'src/main.tsx',
    'src/test/**',
    'src/app/router/AppRouter.tsx',
    'src/app/router/ScrollToTop.tsx',
    'src/app/router/LazyRouteFallback/**',
    'src/app/routes/*.tsx',
    'src/app/routes/admin/**',
    'src/app/routes/auth/**',
    'src/app/routes/checkout/**',
    '**/*.d.ts',
    '**/*.test.{ts,tsx}',
    '**/*.spec.{ts,tsx}',
    '**/*.module.css',
    '**/*.css',
    '**/index.ts',
    '**/types.ts',
    '**/types/**',
],
```

**Criterio arquitectónico en `src/app/`:**
- **SÍ se auditan en Vitest (`include`)**:
  - `src/app/providers/**`: Contextos globales (`AuthProvider`, `ConfigProvider`, `CartProvider`, `CheckoutProvider`, `ProfileProvider`).
  - `src/app/router/PrivateRoute/**` y `src/app/router/GuestRoute/**`: Guards con lógica real de autorización y protección por rol (`ROLE_ADMIN` vs. cliente).
  - `src/app/routes/home/**`: `HomeContent.tsx`, que contiene lógica de composición de secciones y banners.
- **SÍ se excluyen del coverage unitario (`exclude`)**:
  - Los wrappers declarativos de 4 líneas para `React.lazy()` (`src/app/routes/*.tsx` y `src/app/routes/{admin,auth,checkout}/**`) y el árbol declarativo `<Routes>` en `AppRouter.tsx`. Estos archivos no contienen lógica condicional y se validan de extremo a extremo en **Playwright E2E** al navegar por las URLs reales (`page.goto(...)`), evitando escribir tests unitarios artificiales (*vanity coverage*).

### 10.2. Umbrales por Niveles (Global vs. Dominios Críticos)

En lugar de un único porcentaje plano, `vite.config.ts` exige un piso global para toda la SPA y umbrales estrictos (`85%–90%`) para los módulos transversales y de misión crítica:

| Ámbito / Glob en `vite.config.ts` | Lines | Statements | Branches | Functions | Justificación |
|---|---|---|---|---|---|
| **Global (Toda la SPA)** | `80%` | `80%` | `68%` | `75%` | Piso saludable combinando tests de integración en Vitest con flujos de UI cubiertos en Playwright E2E. |
| **`src/features/checkout/**`** | `85%` | `85%` | `75%` | `85%` | Flujo crítico de negocio (creación de órdenes, reglas de envío, Webpay, QPayPro y transferencia). |
| **`src/lib/**`** | `85%` | `85%` | `75%` | `80%` | Infraestructura crítica (`auth-token-store`, `http-session`, `auth-session-sync`, `react-query`). |
| **`src/hooks/**`** | `90%` | `90%` | `90%` | `90%` | Hooks transversales reutilizables (`useClickOutside`, `useEscapeKey`, `useScrollToTopOnPageChange`). |
| **`src/utils/**`** | `90%` | `90%` | `90%` | `90%` | Formateo multimoneda (`GTQ`/`CLP` sin decimales) y helpers de validación Zod. |

> **Cómo interpretar el reporte V8 (por qué ~80–85% es la meta profesional y no 100%)**:
> - **100% de tests pasando** significa que no hay regresiones funcionales; perseguir **100% de cobertura de líneas** en frontend suele generar *vanity coverage* (tests frágiles acoplados a detalles internos o wrappers triviales).
> - Es completamente esperado que ciertos archivos muestren porcentajes más bajos en Vitest sin que representen deuda real:
>   - **Layout shells** como `ShopLayout.tsx` (`Navbar + Outlet + Footer`), cubiertos naturalmente por Playwright E2E.
>   - **Interacciones visuales de navegador** (autoplay/swipe en `Carousel.tsx`, carga de archivos en `ImagesSection.tsx`) que en JSDOM se mockean o se prueban mejor en E2E.
>   - **Ramas dependientes del entorno de producción** (como la política de reintentos de red en `react-query.ts`, desactivada cuando `MODE === 'test'`).
> - El foco de calidad se mantiene en sostener **≥85–90%** en la lógica de negocio y gestión de estado (`auth`, `cart` + `410 GONE`, `favorites`, `checkout`, hooks de TanStack Query y stores de Zustand).

### 10.3. Checklist Obligatorio antes de cada Pull Request / Entrega

```bash
# 1. Verificación estricta de tipos (0 errores)
pnpm --dir frontend exec tsc --noEmit

# 2. Suite completa de Vitest + Verificación de Umbrales de Cobertura V8
pnpm --dir frontend run test:coverage

# 3. Suite End-to-End con Playwright (Guatemala GTQ + Chile CLP)
pnpm --dir frontend run test:e2e

# 4. Compilación de producción limpia con Vite 7
pnpm --dir frontend run build
```
