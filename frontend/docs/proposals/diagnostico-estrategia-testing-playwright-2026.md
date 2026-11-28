# Diagnóstico General de Estrategia de Testing Actual

He revisado en profundidad toda la arquitectura de pruebas del monorepo (**Frontend**: Vitest + MSW + Testing Library + `vitest-axe` + Cypress 15; **Backend**: Spring Boot 4.0.3 + JUnit 5 + Mockito + MockMvc + H2).

Aquí tienes un diagnóstico realista y sin humo sobre **Cypress vs. Playwright en 2026** aplicado específicamente a **JEPLabs E-Commerce**, junto con las mejoras reales que harán la diferencia en tu estrategia de testing.

---

## 1. Veredicto Directo: ¿Conviene migrar de Cypress a Playwright hoy?

**Siendo 100% realistas:**
* **A corto plazo: NO es urgente migrar**, porque tu suite de Cypress ya funciona, es pequeña (**14 archivos `.cy.ts`, ~26 tests en total**) y cubre los caminos felices principales.
* **A mediano plazo (o si vas a escalar los E2E): SÍ conviene migrar, y en tu caso el costo de migración es sorprendentemente bajo (1 a 2 días de trabajo)** por una razón arquitectónica clave que ya construiste.

### ¿Por qué en tu proyecto sería tan fácil migrar (y por qué duele mantener Cypress)?
Al revisar [commands.ts](file:///d:/Programación/ecommerce/frontend/cypress/support/commands.ts) y [handlers.ts](file:///d:/Programación/ecommerce/frontend/src/test/msw/handlers.ts), descubrí el mayor problema actual de tu suite E2E: **la duplicación de mocks de red**.
1. Tienes **1,256 líneas** en [src/test/msw/handlers.ts](file:///d:/Programación/ecommerce/frontend/src/test/msw/handlers.ts) con toda la lógica de negocio simulada para Vitest.
2. Y luego tienes **650 líneas** en [cypress/support/commands.ts](file:///d:/Programación/ecommerce/frontend/cypress/support/commands.ts) (`stubShopApi`, `stubAuthenticatedApi`, `stubAdminApi`, `stubAuthApi`) **reescribiendo a mano con `cy.intercept`** casi los mismos endpoints para conectarlos a los `*-registry.ts`.
3. De hecho, en [commands.ts](file:///d:/Programación/ecommerce/frontend/cypress/support/commands.ts#L77) todavía quedó un import roto hacia la arquitectura antigua FSD (`import type { OrderApi } from '../../src/entities/order/model/schemas/api'`) y en [commands.ts](file:///d:/Programación/ecommerce/frontend/cypress/support/commands.ts#L105) ni siquiera se intercepta `GET /api/config`, mientras que en MSW sí existe ([handlers.ts](file:///d:/Programación/ecommerce/frontend/src/test/msw/handlers.ts#L135)).

### ¿Qué ganarías realmente con Playwright en este proyecto específico?

| Criterio en JEPLabs E-Commerce | Estado actual con Cypress 15 | Con Playwright (Estándar 2026) |
| :--- | :--- | :--- |
| **Flujos de Pasarelas Externas (Webpay / QPayPro)** | Cypress corre dentro de un `iframe` en el navegador y sufre con redirecciones cross-origin (`POST` por formulario a Transbank o QPayPro y retorno a `/checkout/webpay-return`). Por eso hoy solo pruebas el polling ([checkout-webpay-polling.cy.ts](file:///d:/Programación/ecommerce/frontend/cypress/e2e/checkout-webpay-polling.cy.ts)). | **Nativo out-of-process (CDP)**. Puedes interceptar o navegar a dominios externos de sandbox (Transbank/QPayPro) y volver a `localhost:5173` sin restricciones ni hacks. |
| **Autenticación Doble Token (`HttpOnly` Cookie + Refresh)** | En [auth.cy.ts](file:///d:/Programación/ecommerce/frontend/cypress/e2e/auth.cy.ts#L107) se verifica `localStorage.token` (legacy), cuando la arquitectura real usa **Access Token en memoria** ([auth-token-store.ts](file:///d:/Programación/ecommerce/frontend/src/lib/auth-token-store.ts)) y **Refresh Token en cookie `HttpOnly`**. Además, haces login por UI (`cy.loginAsCustomer()`) en el `beforeEach` de casi todos los specs. | **`storageState` y Contexto de Cookies a nivel de navegador**. Playwright permite autenticar una sola vez en un `setup` project, guardar cookies `HttpOnly` + storage, e inyectarlas en 0ms en todos los tests sin pasar por `/login` cada vez. |
| **Síndrome de `{ force: true }`** | Tus tests tienen `{ force: true }` por todas partes ([commands.ts](file:///d:/Programación/ecommerce/frontend/cypress/support/commands.ts#L553), [admin-products.cy.ts](file:///d:/Programación/ecommerce/frontend/cypress/e2e/admin-products.cy.ts#L21), [admin-orders.cy.ts](file:///d:/Programación/ecommerce/frontend/cypress/e2e/admin-orders.cy.ts#L21)). Eso oculta bugs reales donde un modal, toast o header fijo tapa un botón. | **Auto-waiting real de Actionability**. Playwright espera visibilidad, estabilidad de animación y que el elemento reciba eventos sin necesidad de forzar clics. |
| **Velocidad y Paralelismo en CI** | Cypress corre los 14 archivos en serie (en un solo hilo/proceso) a menos que pagues Cypress Cloud o uses alternativas externas. | **Paralelización nativa gratuita (`workers`)** + ejecución headless ultrarrápida en Chromium, Firefox y WebKit (Safari móvil/desktop). |
| **Reutilización de MSW 2** | Mantienes dos mundos separados: `msw` para Vitest y `cy.intercept` manual para Cypress. | Con `@msw/playwright` o `msw/browser`, **usas exactamente el mismo [handlers.ts](file:///d:/Programación/ecommerce/frontend/src/test/msw/handlers.ts) de Vitest en tus E2E**, eliminando 500+ líneas de `cy.intercept` duplicadas. |

> **Conclusión Cypress vs. Playwright:**
> Si estás aprendiendo Playwright y quieres que este proyecto refleje el estándar de la industria en 2026, **sí vale la pena migrarlo**, no porque Cypress "no sirva", sino porque **solo tienes 14 archivos E2E** y migrarlos te permitirá eliminar las 650 líneas duplicadas de [commands.ts](file:///d:/Programación/ecommerce/frontend/cypress/support/commands.ts), probar cookies `HttpOnly` reales y testear los flujos completos de redirección de **Webpay (CL)** y **QPayPro (GT)**.

---

## 2. Diagnóstico General de tu Estrategia de Testing Actual

### Lo que ya está a nivel Senior / Excelente (¡Felicitaciones!)
1. **Suite de Vitest + MSW 2 + Testing Library muy sólida**: Tienes **~149 archivos `.test.ts/.tsx`** en el frontend con registros dinámicos en memoria (`*-registry.ts`) que se limpian religiosamente en [setup.ts](file:///d:/Programación/ecommerce/frontend/src/test/setup.ts).
2. **Accesibilidad Automatizada (`vitest-axe`)**: Tienes **31 archivos `*.a11y.test.tsx`** verificando violaciones WCAG en vistas y componentes clave. Muy pocos proyectos tienen esta disciplina.
3. **Tests unitarios de dominio en Backend muy bien estructurados**: Uso impecable de JUnit 5, `@Nested`, `@DisplayName`, AssertJ y pruebas detalladas en servicios críticos (`CarritoServiceTest`, `OrdenServiceTest`, `WebpayServiceTest`, `QPayProServiceTest`, `RefreshTokenServiceTest`).

---

## 3. Puntos Ciegos y Mejoras Críticas (Best Practices 2026)

Independientemente de si te quedas con Cypress o pasas a Playwright, este análisis reveló **6 brechas importantes** en tu estrategia actual que deberías corregir:

### Hallazgo 1: El Coverage de Vitest sigue apuntando a carpetas FSD eliminadas (`entities`, `pages`, `widgets`, `shared`)
Mira [vite.config.ts](file:///d:/Programación/ecommerce/frontend/vite.config.ts#L56-L69):
```ts
include: [
    'src/features/checkout/**',
    'src/entities/checkout/api/**', // <- Ya no existe (migrado a BPR)
    'src/entities/order/api/**',    // <- Ya no existe
    'src/pages/checkout/**',        // <- Ya no existe
    'src/widgets/checkout/**',      // <- Ya no existe
    'src/shared/lib/**',            // <- Ya no existe
]
```
* **Impacto:** Cuando corres `pnpm test:coverage`, Vitest **solo está midiendo cobertura de `src/features/checkout/**`** e ignora el 85% de tu aplicación (`auth`, `cart`, `catalog`, `admin`, `profile`, `branches`, `banners`, `lib`, `components/ui`).
* **Mejora 2026:** Actualizar `coverage.include` en [vite.config.ts](file:///d:/Programación/ecommerce/frontend/vite.config.ts) a `['src/**/*.{ts,tsx}']` (excluyendo `src/test/**`, `*.d.ts`, `index.ts`, `types/**`).

### Hallazgo 2: Tus "Tests E2E" son en realidad "Tests de Integración de Frontend Mockeados"
Actualmente, `pnpm test:e2e` ([package.json](file:///d:/Programación/ecommerce/frontend/package.json#L16)) solo levanta Vite (`http://localhost:5173`) y mockea el 100% de las respuestas con `cy.intercept`. **En ningún momento el Frontend habla con el Backend Spring Boot real**.
* **Impacto:** Si cambias un DTO en Java (`DatosRespuestaOrden` o `DatosRespuestaConfiguracion`) y olvidas actualizar el fixture de TypeScript, **todos tus tests de Backend pasarán y todos tus tests de Frontend/Cypress pasarán, pero producción se romperá**.
* **Mejora 2026 (Estrategia en 2 niveles):**
  1. **UI Browser Tests (Mockeados con MSW)**: Rápidos, en cada commit, probando bordes de UI (410 Carrito Expirado, errores 502 de pasarela, filtros, validaciones).
  2. **Smoke E2E Full-Stack Real (3 a 5 tests críticos)**: Levantar Spring Boot con perfil `test` o `dev,gt` / `dev,cl` + Frontend y ejecutar **sin mocks** los 3 flujos vitales:
     * Registro -> Login (con cookie `HttpOnly` real y rotación de Refresh Token) -> Logout.
     * Catálogo -> Agregar al carrito -> Checkout -> Creación de Orden (verificando descuento de stock real).
     * Expiración de carrito (`410 GONE` -> Modal de restauración `CartExpiredModal`).

### Hallazgo 3: Backend prueba con H2 sin Flyway (`ddl-auto=none`), dejando a ciegas las queries nativas de PostgreSQL y migraciones
En [application-test.properties](file:///d:/Programación/ecommerce/backend/src/test/resources/application-test.properties#L1-L6):
```properties
spring.datasource.url=jdbc:h2:mem:testdb;DB_CLOSE_DELAY=-1
spring.jpa.hibernate.ddl-auto=none
spring.flyway.enabled=false
```
Y además, todos los tests del backend son `*ServiceTest` (con repositorios mockeados con `@Mock`) o `*ControllerTest` (con servicios mockeados con `@MockitoBean`). **No hay un solo test `@DataJpaTest` o de integración de base de datos que ejecute tus migraciones Flyway (`V1` a `V7`) ni tus repositorios JPA reales.**
* **Impacto crítico en este proyecto:** Tu backend usa características específicas de PostgreSQL como **columnas `JSONB`** (`productos.specs`, `metodos_pago.configuracion`), **bloqueo optimista `@Version`** en `Producto`, y búsquedas con sinónimos (`ProductoBuscador`). Si hay un error de sintaxis SQL en una migración Flyway o en una query JPQL/nativa con `JSONB`, tus tests en H2 jamás lo detectarán.
* **Mejora 2026:** Agregar **`Testcontainers` para PostgreSQL** (`org.testcontainers:postgresql` con `@ServiceConnection` de Spring Boot 4) para al menos 2 o 3 tests de integración reales (`@DataJpaTest` / `@SpringBootTest`) que validen:
  1. Que Flyway levanta desde `V1` sin errores contra PostgreSQL real.
  2. Que las consultas de `ProductoRepository` (con `JSONB` y filtros) y el bloqueo optimista `@Version` al descontar stock funcionan de verdad.

### Hallazgo 4: En `OrdenControllerTest` se sobreescribe `SecurityFilterChain`, saltándose la configuración real de seguridad
En [OrdenControllerTest.java](file:///d:/Programación/ecommerce/backend/src/test/java/com/jeplabs/ecommerce/controller/OrdenControllerTest.java#L66-L82) se define una clase `TestSecurityConfig` interna para recrear manualmente reglas como `.requestMatchers("/api/ordenes/admin/**").hasRole("ADMIN")`.
* **Impacto:** Estás probando el `TestSecurityConfig` del test en lugar de probar tu clase real `SecurityConfigurations` y las anotaciones `@PreAuthorize`. Si alguien borra una regla en `SecurityConfigurations.java`, el test sigue pasando.
* **Mejora 2026:** Usar `@WebMvcTest(OrdenController.class)` importando la configuración real `@Import(SecurityConfigurations.class)` (o dejando que `@SpringBootTest` use la cadena de seguridad real), para garantizar que las rutas públicas (`/api/pagos/webpay/webhook`, `/api/config`, etc.) y las rutas protegidas estén testeadas contra la configuración de producción.

### Hallazgo 5: Invariantes Críticos del Negocio (`AGENTS.md`) que NO están cubiertos en E2E
Revisando tus 14 archivos `.cy.ts` frente a las reglas críticas de [AGENTS.md](file:///d:/Programación/ecommerce/AGENTS.md):
1. **Multipaís GT vs. CL en E2E**: Ningún test E2E cambia la respuesta de `GET /api/config` a **Chile (`CLP`, 0 decimales, 19% IVA, Webpay)** vs. **Guatemala (`GTQ`, 2 decimales, 12% IVA, QPayPro)** para verificar en navegador que un flujo completo de compra en CLP no muestre decimales y habilite Webpay, y en GTQ muestre 2 decimales y habilite QPayPro.
2. **Expiración Perezosa del Carrito (`410 GONE` -> `CARRITO_EXPIRADO`)**: Está probada en unit tests, pero no hay un test E2E donde el usuario intente pagar, reciba `410 GONE` con `"codigo": "CARRITO_EXPIRADO"`, se abra el `CartExpiredModal` y restaure su carrito con `POST /api/carrito/restaurar`.
3. **Aislamiento de Error 502 de Pasarela vs. 401 de Sesión JWT**: No hay un test E2E que verifique que cuando falla el inicio de pago en Webpay/QPayPro (`502 BAD_GATEWAY`), el usuario recibe un mensaje de error amigable **sin que se cierre su sesión**, y que cuando un endpoint normal devuelve `401`, el cliente ejecuta `POST /api/auth/refresh` de forma transparente y reintenta la petición.

### Hallazgo 6: Ausencia de Pipeline CI/CD Automatizado (`.github/workflows`)
No existe carpeta `.github/workflows` en el repositorio. Toda la disciplina definida en `AGENTS.md` (`tsc --noEmit`, `vite build`, `vitest`, `mvnw test`, `e2e`) depende de que el desarrollador o el agente recuerde correrla localmente.

---

## 4. Hoja de Ruta Recomendada (Si decides modernizar a estándar 2026)

Si quieres dejar el proyecto con una estrategia de testing ejemplar para 2026, este es el orden de mayor retorno de inversión (ROI):

1. **Paso 1 (Rápido - 15 min): Arreglar `vite.config.ts` y `commands.ts`**
   * Actualizar `coverage.include` en [vite.config.ts](file:///d:/Programación/ecommerce/frontend/vite.config.ts#L56-L69) a la estructura Bulletproof React (`src/features/**`, `src/lib/**`, `src/components/**`, `src/app/**`).
   * Corregir el import legacy `src/entities/...` en [commands.ts](file:///d:/Programación/ecommerce/frontend/cypress/support/commands.ts#L77).
2. **Paso 2 (Alto Impacto Backend - 1 a 2 horas): Testcontainers con PostgreSQL real**
   * Mantener tus tests unitarios ultrarrápidos con Mockito, pero añadir **Spring Boot Testcontainers (`@ServiceConnection`)** para validar las migraciones Flyway (`V1` y `V2`) y queries `JSONB` contra un contenedor PostgreSQL real.
3. **Paso 3 (Decisión E2E): Migrar los 14 specs de Cypress a Playwright + MSW**
   * Dado que estás aprendiendo Playwright y solo tienes 14 specs cortos (~35-45 líneas cada uno), migrarlos ahora te tomará muy poco tiempo.
   * **Arquitectura ideal en Playwright**:
     * Reutilizar directamente los handlers de [src/test/msw/handlers.ts](file:///d:/Programación/ecommerce/frontend/src/test/msw/handlers.ts) en lugar de mantener las 650 líneas de `cy.intercept` en [commands.ts](file:///d:/Programación/ecommerce/frontend/cypress/support/commands.ts).
     * Reemplazar todos los `{ force: true }` por locators accesibles (`page.getByRole`, `page.getByLabel`) que ya usas muy bien en Testing Library.
     * Agregar 2 proyectos en `playwright.config.ts`: **`e2e-gt` (Guatemala - GTQ / QPayPro)** y **`e2e-cl` (Chile - CLP / Webpay)** para certificar automáticamente la regla multipaís/multimoneda en cada ejecución.

---

## 5. ¿Es hoy en día el estándar profesional Playwright por sobre Cypress?

**Sí, hoy en 2026 Playwright es indiscutiblemente el estándar profesional de la industria para proyectos nuevos y modernos**, superando ampliamente a Cypress tanto en adopción, ofertas laborales para stacks modernos (React/Next.js/Vite) como en descargas de npm.

Siendo totalmente objetivos, la transición ocurrió entre 2023 y 2025, y en 2026 la brecha ya está consolidada por **5 razones técnicas y de negocio muy concretas**:

### 1. El modelo de negocio y CI/CD (La razón #1 en empresas)
* **Cypress** bloqueó la paralelización nativa detrás de su servicio de pago (*Cypress Cloud*) y llegó a bloquear plugins open-source (como `sorry-cypress`) en versiones recientes. En una empresa real con 200 tests E2E, correrlos en serie tarda 35 minutos; pagar Cypress Cloud cuesta cientos o miles de dólares al mes.
* **Playwright** (respaldado por Microsoft) incluye **paralelización nativa (`workers`), sharding en CI (`--shard=1/4`), reintentos y el Trace Viewer 100% gratis y sin límites**. En GitHub Actions puedes dividir tu suite en 4 máquinas gratis sin pagar licencias adicionales.

### 2. Arquitectura real de navegador vs. Iframe en el DOM
* **Cypress** ejecuta tu aplicación dentro de un `iframe` y corre en el mismo hilo de JavaScript del navegador. Eso lo hace excelente para inspeccionar el DOM, pero le cuesta lidiar con:
  * Múltiples pestañas (`target="_blank"`) o ventanas emergentes (como popups de OAuth o bancos).
  * Redirecciones a dominios externos (como **Transbank Webpay** o **QPayPro** en tu e-commerce).
  * Cookies `HttpOnly` o `SameSite=Strict` en flujos cross-origin.
* **Playwright** controla el navegador **desde fuera** mediante el protocolo nativo del motor (Chrome DevTools Protocol en Chromium, y equivalentes en Firefox y WebKit/Safari). Puede abrir 3 pestañas, simular 2 usuarios chateando o comprando el último producto en stock al mismo tiempo, e ir y volver de Transbank sin ninguna fricción.

### 3. JavaScript/TypeScript estándar (`async/await`) vs. Promesas propias (`cy.then`)
* **Cypress** usa una cola de comandos propia (`cy.get().should().then()`). No puedes usar `async/await` normal de JavaScript sin romper la cola de Cypress, lo que confunde mucho a desarrolladores que vienen de TypeScript/Node o Vitest.
* **Playwright** es 100% `async/await` estándar de TypeScript (`await page.getByRole('button').click()`). Además, su API de selectores (`getByRole`, `getByLabel`, `getByText`) es **casi idéntica a `@testing-library/react`** que ya usas con Vitest.

### 4. Soporte real de Safari (WebKit) y Mobile Viewports
* En e-commerce, **más del 50% de las compras reales vienen de iOS (Safari)**.
* **Cypress** no soporta Safari/WebKit de forma nativa estable en CI (depende principalmente de Chromium/Electron y Firefox).
* **Playwright** descarga y ejecuta un motor **WebKit real** en Windows, Linux y macOS. Puedes detectar un bug de CSS o de cookies de Safari desde tu PC con Windows o en un contenedor Linux en GitHub Actions.

### 5. El ecosistema 2026 (Vitest + Playwright)
Hoy el stack estándar de testing en el ecosistema Vite/React se unificó:
* **Vitest Browser Mode** (para component testing) usa **Playwright** por debajo como proveedor oficial recomendado.
* Los agentes de IA y herramientas de debugging modernas (Playwright MCP, Trace Viewer, Codegen) están construidos nativamente sobre Playwright.

---

### ¿Dónde sigue vivo Cypress hoy?
Cypress **no está muerto**, pero su nicho en 2026 es muy claro:
1. **Proyectos legacy o establecidos (2018-2023)** que ya tienen 1,000+ tests en Cypress y donde migrar no tiene retorno financiero inmediato.
2. **Equipos de QA tradicionales** que ya tienen contratos corporativos con Cypress Cloud.

### Resumen para tu perfil profesional y tu portafolio
* **Saber Cypress** te sirve para mantener proyectos existentes en empresas establecidas.
* **Dominar Playwright** es lo que hoy piden los equipos modernos de ingeniería Frontend/Full-Stack. Y tener en tu portafolio un e-commerce con **Vitest + Testing Library + MSW + Playwright** es literalmente la combinación más valorada en entrevistas técnicas en 2026.
