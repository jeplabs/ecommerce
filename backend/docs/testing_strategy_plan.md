# Estrategia Integral y Plan de Implementación de Testing — JEPLabs E-Commerce

> [!NOTE]
> Este documento combina la **explicación conceptual completa** (basada en [The Testing Pyramid de CircleCI](https://circleci.com/blog/testing-pyramid/) y modelos modernos) con un **diagnóstico real de nuestro repositorio** y un **plan de implementación por fases** listo para ejecutarse tras tu aprobación.

---

## 1. Diagnóstico Actual del Repositorio

Antes de diseñar la estrategia, este es el inventario real de pruebas y configuración en JEPLabs E-Commerce hoy:

| Lado | Herramientas Instaladas | Estado Actual | Brechas Clave Detectadas |
| :--- | :--- | :--- | :--- |
| **Backend** (`Java 21` + `Spring Boot 4.0.3`) | JUnit 5, Mockito, AssertJ, MockMvc, H2 (`scope=test`), SpringDoc OpenAPI | **26 archivos de test**: 17 unitarios (`*ServiceTest`/`*Test`), 8 `*ControllerTest`, 1 smoke (`EcommerceApplicationTests`) | 1. **0 tests contra PostgreSQL real / Flyway**: [application-test.properties](file:///C:/Users/alexe/Desktop/2026-Projects/e-commerce/ecommerce/backend/src/test/resources/application-test.properties) usa H2 con `flyway.enabled=false` y `ddl-auto=none`.<br>2. **9 de 17 controladores sin test** (`Auth`, `Carrito`, `Webpay`, `QPayPro`, `Direccion`, `Perfil`, `MetodoPago`, `ServicioEnvio`, `CuentaBancaria`).<br>3. Tests como [OrdenControllerTest.java](file:///C:/Users/alexe/Desktop/2026-Projects/e-commerce/ecommerce/backend/src/test/java/com/jeplabs/ecommerce/controller/OrdenControllerTest.java) reemplazan `SecurityFilterChain` con un `TestSecurityConfig` local en lugar de probar la seguridad real.<br>4. Faltan tests para servicios críticos (`AutenticacionService`, `LoginAttemptService`, `TokenService`, `GestorDeErrores`, schedulers de expiración/reconciliación). |
| **Frontend** (`React 19` + `TS 6` + `Vite 7`) | Vitest 4, React Testing Library 16, `user-event`, MSW 2.14, `vitest-axe`, Playwright 1.65 | **198 archivos Vitest** (incl. **34 tests a11y** con `vitest-axe`), registries stateful en MSW, y **17 specs E2E** con Page Object Model (`e2e-gt` y `e2e-cl`) | 1. **Los 17 E2E de Playwright están 100% mockeados**: [test.ts](file:///C:/Users/alexe/Desktop/2026-Projects/e-commerce/ecommerce/frontend/e2e/fixtures/test.ts) inyecta `apiMock` (`auto: true`) usando [api-mock.ts](file:///C:/Users/alexe/Desktop/2026-Projects/e-commerce/ecommerce/frontend/e2e/fixtures/api-mock.ts) vía `page.route`. Son pruebas de UI en navegador real, no E2E *full-stack* reales.<br>2. **Riesgo de *Contract Drift***: no existe validación automática entre los DTOs reales del backend (OpenAPI) y los esquemas Zod (`parseApi`) / fixtures MSW del frontend. |

---

## 2. La Pirámide de Pruebas (CircleCI) y Cómo se Aplica Aquí

El artículo de [CircleCI sobre la Testing Pyramid](https://circleci.com/blog/testing-pyramid/) (popularizada por Mike Cohn) propone organizar las pruebas en 3 capas para optimizar **velocidad de feedback en CI/CD**, **costo de mantenimiento** y **precisión al depurar**:

```mermaid
flowchart TB
    E2E["Cima (~10%): End-to-End (E2E)\nLentos, costosos, propensos a flakiness, máxima confianza"]
    INT["Medio (~20%): Integration Tests\nMódulos, BD, APIs, seguridad, contratos"]
    UNIT["Base (~70%): Unit Tests\nRápidos, baratos, aislados, feedback instantáneo"]
    E2E --> INT --> UNIT
```

### Principios clave del artículo aplicados a nuestro proyecto
1. **Feedback rápido en cada commit**: Si un desarrollador rompe el cálculo del IVA (`12%` GT vs `19%` CL) o el redondeo CLP a 0 decimales, un test unitario falla en milisegundos señalando la línea exacta, sin esperar 5 minutos a que arranque Playwright + Spring Boot.
2. **Aislamiento vs. Confianza**: A medida que subes en la pirámide, aumenta la confianza en el sistema real, pero también suben el tiempo de ejecución, el consumo de recursos en CI y el costo de diagnóstico cuando algo falla.
3. **E2E quirúrgico**: No se prueban todas las combinaciones de filtros, validaciones de formularios o casos borde en E2E; la cima se reserva exclusivamente para los **flujos críticos de negocio** (*critical user journeys*).

---

## 3. ¿Es la Pirámide la Única Estructura? Modelos Alternativos y Cuál Encaja Mejor

**No es la única estructura.** La pirámide clásica nació en 2009 cuando los navegadores headless eran lentos, no existía MSW ni Testcontainers y gran parte de la lógica vivía en clases orientadas a objetos puras. Hoy existen 4 modelos reconocidos y 2 antipatrones:

| Modelo | Forma / Distribución | Fortalezas | Debilidades | ¿Encaja en JEPLabs E-Commerce? |
| :--- | :--- | :--- | :--- | :--- |
| **1. Testing Pyramid** (Mike Cohn / CircleCI) | 70% Unit / 20% Integration / 10% E2E | Velocísima en CI, ideal para algoritmos y reglas de negocio complejas | En frontends modernos, demasiados unit tests aislados acoplan los tests a la implementación interna y no prueban integración con UI/hooks/cache | **Parcialmente**: excelente para la lógica de dominio del Backend (`IvaCalculator`, `OrdenService`, `WebpayService`), pero insuficiente por sí sola para el Frontend React y para validar PostgreSQL/Flyway. |
| **2. Testing Trophy** (Kent C. Dodds) | Base: **Análisis Estático** (TS/ESLint) → pocos Unit → **Integration (capa más gruesa)** → pocos E2E | Maximiza la confianza por dólar invertido en SPAs (React + TanStack Query + Router + MSW). Prueba cómo el usuario usa la app, no detalles internos | Requiere buena infraestructura de mocks de red (MSW) y tipado estricto (TypeScript + Zod) | **IDEAL para nuestro Frontend**: ya contamos con TS strict, Zod (`parseApi`), RTL, `user-event`, MSW 2.x y `vitest-axe`. |
| **3. Testing Honeycomb** (Spotify) | Pocos E2E → **Muchos Integration Tests** (servicios + BD real + HTTP) → Unit Tests solo para lógica compleja | Especializada en APIs/microservicios donde el mayor riesgo está en consultas SQL, serialización JSON, seguridad y transacciones, no en algoritmos puros | Más lenta que la pirámide si no se reutilizan contenedores (Testcontainers) | **IDEAL para nuestro Backend**: nuestros mayores riesgos en e-commerce son `@Version` en PostgreSQL, `JSONB`, migraciones Flyway, `SecurityFilterChain`, cookies `HttpOnly` y aislamiento `502` de pasarelas. |
| **4. Testing Diamond** | Muy parecida a Honeycomb (poco Unit, mucho Integration, poco E2E) | Enfatiza pruebas de API y contratos sobre mocks excesivos | Puede descuidar casos borde matemáticos si se subestiman los unit tests | Muy afín al backend junto con Honeycomb. |
| **Antipatrón: Ice Cream Cone** (Cono de Helado) | Muchos tests manuales / E2E, pocos de integración, casi ningún unit test | Ninguna a largo plazo | Suites lentas, frágiles (*flaky*), imposibles de mantener | **Evitar siempre.** |
| **Antipatrón: Hourglass** (Reloj de Arena) | Muchos Unit + muchos E2E, pero casi **cero Integration Tests** | Feedback rápido en lógica pura | **Falsa sensación de seguridad**: fallan migraciones SQL, contratos HTTP y seguridad en producción | **¡Alerta!** Nuestro backend hoy roza este riesgo porque no tiene tests contra PostgreSQL real ni contratos validados. |

### Arquitectura Recomendada para JEPLabs E-Commerce: **Modelo Híbrido**

Para un monorepo e-commerce multipaís con pagos y control de stock, la estructura más efectiva no es una sola figura rígida, sino una **estrategia híbrida por lado unida por contratos**:

```mermaid
flowchart LR
    subgraph BE["Backend (Pirámide / Honeycomb)"]
        direction TB
        BE3["E2E / Smoke API Real"]
        BE2["Integración Real (40-45%)\nMockMvc + Security Real\nTestcontainers PostgreSQL + Flyway\nWireMock para QPayPro/Webpay"]
        BE1["Unitarios de Dominio (45-50%)\nCálculos BigDecimal, IVA, Stock,\nReglas de Envío, Refresh Rotation"]
        BE0["Estático: Java 21 + Hibernate validate"]
        BE3 --> BE2 --> BE1 --> BE0
    end

    CONTRACT["Puente de Contratos\nOpenAPI (/v3/api-docs) ↔ Zod (parseApi) + MSW"]

    subgraph FE["Frontend (Testing Trophy)"]
        direction TB
        FE3["E2E Playwright (5-10%)\nMocked-API (PRs) + Full-Stack Real (3-5 flujos)"]
        FE2["Integración UI + MSW + A11y (55-65%)\nRTL + userEvent + TanStack Query + vitest-axe"]
        FE1["Unitarios Puros (20-25%)\nformatCurrency, jwt-expiry, mappers, Zod, Zustand"]
        FE0["Estático: tsc --noEmit + ESLint + vite build"]
        FE3 --> FE2 --> FE1 --> FE0
    end

    BE <--> CONTRACT <--> FE
```

---

## 4. Qué Tests Aplicar en Cada Lado de la Aplicación

### 4.1. Lado Backend (`Spring Boot 4.0.3` + `Java 21` + `PostgreSQL`)

1. **Capa 0 — Validación Estática y de Esquema**
   - Compilación Java 21 (`./mvnw test-compile`).
   - Validación de entidades JPA contra el esquema Flyway real (`spring.jpa.hibernate.ddl-auto=validate`) dentro de las pruebas de integración con PostgreSQL.

2. **Capa 1 — Pruebas Unitarias de Dominio y Servicios (`*Test`, `*ServiceTest`)**
   - **Herramientas**: JUnit 5, Mockito (`@ExtendWith(MockitoExtension.class)`), AssertJ.
   - **Qué probar aquí**:
     - Reglas matemáticas y multimoneda (`BigDecimal` + `HALF_UP`): `IvaCalculator` (12% GT vs 19% CL), `EnvioCalculator` (umbral envío gratis, costo 0 en retiro en tienda), `MonedaFormatter`.
     - Reglas de negocio de entidades y servicios:
       - `AutenticacionService` y `LoginAttemptService`: bloqueo tras N intentos fallidos (`lockout-minutes`), prevención de auto-desactivación de cuentas `ADMIN`.
       - `RefreshTokenService`: hash SHA-256, rotación, detección de reutilización y revocación de toda la `family_id`.
       - `TokenService`: firma, expiración diferenciada (cliente vs admin), claims y rechazo de tokens manipulados/expirados.
       - `CarritoService` y `CarritoExpiracionService`: expiración deslizante, perezosa (`CarritoExpiradoException`), restauración validando stock actual.
       - `OrdenService` y `OrdenExpiracionScheduler`: cálculo de totales, creación de snapshots inmutables, rechazo de `CONTRA_ENTREGA` si `sinContraEntrega=true`, devolución de stock al cancelar/expirar.
       - `WebpayService` y `WebpayReconciliacionScheduler`: rechazo si moneda != `CLP`, redondeo entero estricto, verificación previa en Transbank antes de expirar/recrear transacciones > 10 min.
       - `QPayProService`: rechazo si moneda == `CLP`, sanitización CyberSource (teléfono >= 8 dígitos, país ISO-2 mayúsculas, `x_line_item`).
       - `ArchivoValidator`: MIME types permitidos (`png`, `jpeg`, `pdf`) y tamaño máximo (5 MB).

3. **Capa 2A — Integración Web, Seguridad y Manejo de Errores (`*ControllerTest` / `*SecurityIT`)**
   - **Herramientas**: `@SpringBootTest` + `@AutoConfigureMockMvc` + `@MockitoBean` (Spring Boot 4).
   - **Qué probar aquí (usando el `SecurityFilterChain` REAL, sin sobreescribirlo)**:
     - Autenticación JWT real en `FiltroSeguridad` y autorización por rol (`@PreAuthorize("hasRole('ADMIN')")` -> `403` para `CUSTOMER`, `401` para anónimo).
     - Emisión y limpieza de Cookie `HttpOnly` (`Set-Cookie: refresh_token=...; Path=/api/auth; HttpOnly; SameSite=Lax`) en `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout`.
     - Rutas públicas de pasarelas (`/api/pagos/webpay/confirmar`, `/api/pagos/webpay/webhook`, `/api/pagos/webpay/estado/**`, `/api/pagos/qpaypro/retorno`, `/api/pagos/qpaypro/estado/**`) accesibles sin `Authorization`.
     - Contratos de error en [GestorDeErrores.java](file:///C:/Users/alexe/Desktop/2026-Projects/e-commerce/ecommerce/backend/src/main/java/com/jeplabs/ecommerce/infra/exceptions/GestorDeErrores.java):
       - `@Valid` fallido -> `400` con mapa `{campo: mensaje}`.
       - `CarritoExpiradoException` -> `410 GONE` con `{"codigo": "CARRITO_EXPIRADO"}`.
       - `RefreshTokenInvalidoException` -> `401` con `{"codigo": "REFRESH_TOKEN_INVALIDO"}`.
       - **`RestClientResponseException` (incluyendo `401` externo)** -> `502 BAD_GATEWAY` (invariante crítica anti-logout en checkout).

4. **Capa 2B — Integración de Persistencia Real con PostgreSQL + Flyway (`*RepositoryIT` / `*ConcurrencyIT`)**
   - **Herramientas**: Testcontainers (`org.testcontainers:postgresql` + `spring-boot-testcontainers`), Flyway habilitado, `ddl-auto=validate`, `open-in-view=false`.
   - **Qué probar aquí**:
     - Que `V1__init_schema.sql` y `V2__seed_initial_data.sql` corran limpiamente en PostgreSQL real y coincidan 100% con las entidades JPA.
     - Persistencia y lectura de columnas `JSONB` (`productos.specs`, `metodos_pago.configuracion`).
     - **Concurrencia real con `@Version`**: dos hilos intentan comprar el último stock del mismo `Producto` simultáneamente -> uno logra `COMPLETADO` (`SIN_STOCK`) y el otro recibe conflicto optimista (`ObjectOptimisticLockingFailureException`) sin quedar stock negativo.
     - **Invariante de Carrito**: máximo 1 carrito `ACTIVO` por usuario y sin `LazyInitializationException` con `open-in-view=false`.
     - Consultas JPQL/paginación/búsqueda con sinónimos (`BusquedaSinonimo`) y filtros de catálogo.

5. **Capa 2C — Integración de Clientes HTTP Externos (`QPayProClientIT`)**
   - **Herramientas**: `MockRestServiceServer` (incluido ya en `spring-test`, cero dependencias extra) o WireMock.
   - **Qué probar aquí**:
     - Que el `RestTemplate` real serialice los headers/body que espera QPayPro y que ante un `401 Unauthorized`, `500` o `timeout` de QPayPro, el servicio + `GestorDeErrores` traduzcan la falla a `502 BAD_GATEWAY`.

---

### 4.2. Lado Frontend (`React 19` + `TypeScript 6` + `Vite 7` + `BPR`)

1. **Capa 0 — Análisis Estático (Base del Trophy)**
   - `pnpm --dir frontend exec tsc --noEmit` (0 errores, cero `any`).
   - `pnpm --dir frontend lint` (ESLint + reglas de hooks/arquitectura).
   - `pnpm --dir frontend build` (detección de dependencias circulares en Rollup).

2. **Capa 1 — Pruebas Unitarias Puras (Vitest)**
   - Utilidades: `formatCurrency` (GT 2 decimales `Q`, CL 0 decimales `$`), `jwt-expiry.ts`, `spring-page.ts`, `api-error.ts`, `orderMappers.ts`, `shippingMappers.ts`.
   - Stores de Zustand (`toast-store`, `favorites-store`, `cart-ui-store`).
   - Esquemas Zod (`*Schema` y `parseApi`): probar payloads válidos, inválidos y bordes de nulabilidad.

3. **Capa 2 — Pruebas de Integración de Features + Accesibilidad (Núcleo del Trophy)**
   - **Herramientas**: Vitest + React Testing Library + `@testing-library/user-event` + **MSW 2.x** (`onUnhandledRequest: 'error'`) + `vitest-axe`.
   - **Qué probar aquí**:
     - Flujos completos de una feature montando sus providers reales (`QueryClientProvider`, `MemoryRouter`, contextos):
       - `http-session.ts`: token expirado -> `401` -> llamada automática a `/api/auth/refresh` -> reintento transparente de la petición original; si falla el refresh -> `clearAuthTokens()` y redirección a `/login`.
       - Carrito: respuesta `410 GONE` con `CARRITO_EXPIRADO` -> apertura automática de `CartExpiredModal` -> clic en restaurar (`POST /api/carrito/restaurar`).
       - Checkout: cambio entre envío a domicilio (`direccionId`) y retiro en sucursal (`sucursalId`, costo `0`), bloqueo de `CONTRA_ENTREGA` en envíos express, renderizado condicional de QPayPro (GT) vs Webpay (CL), polling de retorno.
       - Formularios (React Hook Form + Zod): mensajes de validación en español y errores `400` mapeados por campo desde el backend.
     - **Accesibilidad (`*.a11y.test.tsx`)**: continuar cubriendo vistas públicas, checkout y panel admin con `expect(await axe(container)).toHaveNoViolations()`.

4. **Capa 3 — Pruebas E2E con Playwright (2 Niveles Complementarios)**
   - **Nivel 3A — E2E de Navegador con API Mockeada (rápido, en cada PR)**:
     - Los 17 specs actuales (`frontend/e2e/specs/`) con `apiMock`. Validan CSS real, layout responsive, navegación real en Chromium, Page Objects, proyectos `e2e-gt` y `e2e-cl`, sin necesitar Java ni PostgreSQL en el runner de frontend.
   - **Nivel 3B — E2E Full-Stack Real (smoke tests críticos, pre-merge / nightly / release)**:
     - **3 a 5 specs quirúrgicos** ejecutados con `E2E_REAL_API=true` (desactivando `apiMock`) contra el **Backend Spring Boot real + PostgreSQL real (Docker)** con perfiles `dev,gt` y `dev,cl`.
     - Qué cubren que el modo mockeado NO puede garantizar:
       1. CORS real entre `localhost:5173` y `localhost:8080`.
       2. **Cookie `HttpOnly` real** emitida por Spring Boot y enviada automáticamente por Chromium en `/api/auth/refresh` (jsdom y `page.route` no validan el comportamiento real de `SameSite`/`Path`/`Credentials: include`).
       3. Flujo real completo: Login -> Buscar producto -> Agregar al carrito -> Crear orden con Transferencia Bancaria -> Verificar descuento real de stock en BD -> Cancelar orden -> Verificar devolución real de stock.
       4. Flujo multipaís real: `GET /api/config` en perfil `gt` (`Q`, 2 decimales) y `cl` (`$`, 0 decimales).

---

## 5. Cómo se Comunican Backend y Frontend y Cómo se Prueba esa Frontera

En JEPLabs E-Commerce, la frontera entre ambos mundos es un contrato HTTP/JSON + Cookies con 5 puntos críticos:

```mermaid
sequenceDiagram
    participant FE as Frontend (React + fetch + Zod parseApi)
    participant NET as Frontera HTTP / Cookies / CORS
    participant BE as Backend (Spring Security + Controllers + GestorDeErrores)
    participant PG as Pasarelas (Webpay / QPayPro)

    FE->>NET: GET /api/config
    NET->>BE: ConfiguracionController
    BE-->>FE: JSON (GTQ/CLP, decimales, IVA, envioGratis) -> parseApi(configSchema)

    FE->>NET: POST /api/auth/login (credentials: include)
    BE-->>FE: Body { accessToken } + Set-Cookie: refresh_token (HttpOnly, Path=/api/auth)

    FE->>NET: GET /api/carrito (Authorization: Bearer JWT)
    alt Carrito expirado
        BE-->>FE: 410 GONE { error, codigo: "CARRITO_EXPIRADO" } -> CartExpiredModal
    else Access Token expirado
        BE-->>FE: 401 Unauthorized
        FE->>BE: POST /api/auth/refresh (Cookie HttpOnly automática)
        BE-->>FE: Nuevo accessToken + Cookie rotada
        FE->>BE: Reintento transparente de GET /api/carrito
    end

    FE->>BE: POST /api/pagos/qpaypro/iniciar
    BE->>PG: RestTemplate / SDK
    PG-->>BE: 401 credenciales comercio (fallo externo)
    BE-->>FE: 502 BAD_GATEWAY (NUNCA 401 para no cerrar sesión)
```

### Las 4 formas complementarias de probar esta comunicación

1. **Desde el Frontend (aislado con MSW)**:
   - MSW intercepta `fetch` en Node/jsdom y devuelve respuestas simulando el backend.
   - **Regla clave**: las respuestas de MSW pasan por el cliente real (`http-session.ts`) y por los validadores Zod reales (`parseApi`). Así pruebas toda la capa cliente HTTP sin levantar Java.
2. **Desde el Backend (aislado con MockMvc)**:
   - MockMvc envía peticiones HTTP reales al `DispatcherServlet`, pasa por `SecurityFilterChain`, deserializa `DatosCrear*`, ejecuta `@Valid` y serializa `DatosRespuesta*` o `GestorDeErrores`.
   - Verificas status HTTP, cabeceras `Set-Cookie` y estructura exacta del JSON de salida.
3. **Validación de Contrato Cruzado — *Schema-Driven Contract Testing* (el puente que falta hoy)**:
   - **El problema actual**: Si backend cambia `costoEnvio` por `costo_envio` o quita `codigo: "CARRITO_EXPIRADO"`, el test del backend se actualiza o ni lo nota, y el test del frontend sigue pasando porque sus fixtures de MSW tienen el formato viejo.
   - **La solución práctica (sin montar un broker complejo como Pact Broker inicialmente)**:
     1. Un test en Backend exporta el esquema OpenAPI (`/v3/api-docs`, que ya provee `springdoc-openapi`) y/o genera snapshots JSON reales de respuestas clave (`config`, `auth`, `producto`, `carrito`, `orden`, `error-410`, `error-502`) en un directorio compartido o artefacto.
     2. Un test en Vitest (`frontend/src/test/contracts/backend-contract.test.ts`) ejecuta **todos los esquemas Zod (`*Schema`) del frontend contra esos JSON reales producidos por Spring Boot** (y además valida que todos los fixtures de MSW también cumplan esos mismos esquemas Zod).
   - **Resultado**: Si cualquier campo cambia en un `record DatosRespuesta*` del backend, el test de contrato rompe inmediatamente antes de llegar a producción.
4. **Prueba End-to-End Full-Stack Real (Playwright sin `apiMock`)**:
   - Valida lo único que ni MSW ni MockMvc ni Contract Testing pueden probar por separado: **el cableado real en red** (CORS, cookies `HttpOnly` en Chromium, redirecciones, timeouts y estado real en PostgreSQL).

---

## 6. ¿Cuándo Usar Datos Reales vs. Mocks?

Una de las fuentes más comunes de bugs (o de tests frágiles) es mockear demasiado o mockear lo incorrecto. Conviene distinguir primero los **Test Doubles**:

- **Mock**: objeto programado para verificar *interacciones* (`verify(emailService).enviarConfirmacion(...)`).
- **Stub**: objeto que devuelve datos predefinidos para conducir un escenario (`when(repo.findById(1L)).thenReturn(...)`).
- **Fake**: implementación ligera pero funcional (ej. nuestros *registries* en memoria de MSW como `cart-registry.ts`, o un servidor HTTP local WireMock).
- **Real (efímero)**: tecnología real de producción corriendo en un entorno aislado y desechable (ej. PostgreSQL real en Docker vía Testcontainers, navegador Chromium real en Playwright).

### Regla de Oro

> [!IMPORTANT]
> 1. **Nunca uses datos reales de producción (PII, correos de clientes reales, tarjetas reales ni credenciales productivas)** en ningún test automatizado. Cuando decimos "datos reales" en testing nos referimos a **infraestructura real (PostgreSQL, Flyway, Spring Security, Chromium) alimentada con datos sintéticos realistas**.
> 2. **No mockees lo que puedes instanciar de forma rápida y determinista** (entidades de dominio, calculadores, mappers, Zod schemas, `TokenService` con clave de test).
> 3. **Mockea/Stubbea únicamente en los bordes externos no deterministas, lentos o de terceros** (pasarelas de pago, SMTP, Cloudinary, reloj del sistema, y el backend HTTP durante pruebas de integración del frontend).

### Matriz de Decisión para JEPLabs E-Commerce

| Componente / Dependencia | Unit Tests | Integration Tests | E2E Mocked (PR) | E2E Full-Stack (Staging/Release) | Justificación |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Lógica pura** (`IvaCalculator`, `EnvioCalculator`, `formatCurrency`, Zod, mappers) | **Real** | **Real** | **Real** | **Real** | Sin I/O, determinista y microsegundos de ejecución. |
| **Entidades JPA** (`Producto`, `Orden`, `Carrito`) | **Instancia Real** (evitar `mock(Orden.class)` cuando se prueban métodos de dominio) | **Real** | N/A | **Real** | Mockear entidades oculta bugs en `descontarStock()`, `devolverStock()` y constructores de snapshot. |
| **Repositorios y PostgreSQL** (`*Repository`, Flyway, `JSONB`, `@Version`) | **Mock/Stub** (Mockito) | **Real efímero** (Testcontainers PostgreSQL) | N/A | **Real efímero** (PostgreSQL Docker) | H2 no soporta bien `JSONB`, índices parciales de PostgreSQL ni locking real. En unitarios se mockea para velocidad; en integración debe ser PostgreSQL real. |
| **Seguridad** (`SecurityFilterChain`, `FiltroSeguridad`, `TokenService`, `BCrypt`) | **Real** (en `TokenServiceTest`) / **Mock** (en servicios que lo consumen) | **Real** (con secreto de prueba) | **Fake** (MSW/apiMock) | **Real** (Cookies `HttpOnly` reales) | Mockear `SecurityFilterChain` en tests de controller esconde rutas mal protegidas o webhooks bloqueados. |
| **API REST desde el Frontend** (`fetch` / `http-session.ts`) | **Stub/MSW** | **Fake de red (MSW)** | **Fake de red (`page.route`)** | **Backend Spring Boot Real** | MSW da determinismo total para probar `401 -> refresh`, `410 GONE`, `502` y estados de carga/error. |
| **Pasarelas de Pago** (Transbank Webpay Plus, QPayPro / CyberSource) | **Mock** (Mockito) | **Fake HTTP** (`MockRestServiceServer` / WireMock) | **Fake** (`page.route`) | **Fake / Stub controlado** (o Sandbox oficial solo en pruebas manuales/staging) | **Nunca** llamar a pasarelas externas reales en CI: son lentas, tienen rate limits, pueden caer y manejan dinero. |
| **Email (`EmailService`) y Storage (`CloudinaryStorageService`)** | **Mock** (Mockito) | **Mock / LocalStorageService** (o Mailpit/GreenMail opcional) | **Fake** | **LocalStorage + Mailpit/Mock SMTP** | Evita enviar correos reales o subir basura a Cloudinary en cada corrida de tests. |
| **Tiempo / Expiraciones** (`Carrito`, `Orden`, `JWT`, `Lockout`) | **Clock inyectable / `vi.useFakeTimers`** | **Clock inyectable / fechas en BD** | **Fake** | **Config corta en perfil test** (ej. 5s) | Jamás usar `Thread.sleep` largos; hace los tests lentos y *flaky*. |

---

## 7. Cómo Funcionan y Cómo se Usan Testcontainers con Docker (Spring Boot 4 + PostgreSQL)

### 7.1. ¿Qué es Testcontainers y por qué es clave en este E-Commerce?

**Testcontainers** es una librería Java que le permite a tus pruebas de JUnit 5 **crear, arrancar y destruir contenedores Docker reales de forma programática** durante la ejecución de los tests.

Hoy en [application-test.properties](file:///C:/Users/alexe/Desktop/2026-Projects/e-commerce/ecommerce/backend/src/test/resources/application-test.properties) usamos **H2 en memoria** con `flyway.enabled=false` y `ddl-auto=none`. Aunque H2 hace que las pruebas levanten rápido, **H2 no es PostgreSQL** y deja 4 puntos ciegos críticos en nuestro e-commerce:
1. **Migraciones Flyway**: `V1__init_schema.sql` y `V2__seed_initial_data.sql` nunca se ejecutan ni se validan contra las entidades `@Entity` (`ddl-auto=validate`).
2. **Columnas `JSONB`**: `productos.specs` y `metodos_pago.configuracion` usan tipos nativos de PostgreSQL (`@Column(columnDefinition = "jsonb")`) que H2 emula de forma limitada o distinta.
3. **Bloqueo optimista y concurrencia real**: El descuento de stock de `Producto` con `@Version` y transacciones concurrentes se comporta de forma real solo contra el motor MVCC de PostgreSQL.
4. **Índices y restricciones reales**: Restricciones únicas parciales (como garantizar máximo un carrito `ACTIVO` por usuario) y consultas JPQL/nativas con `ILIKE`, ordenamientos o paginación.

---

### 7.2. Cómo interactúa Testcontainers con Docker paso a paso

No necesitas crear `docker-compose.yml` manuales ni acordarte de levantar o apagar bases de datos antes de correr los tests. El ciclo completo ocurre automáticamente:

```mermaid
sequenceDiagram
    participant JUnit as JUnit 5 + Spring Boot 4
    participant TC as Testcontainers (Java)
    participant Docker as Docker Engine (Local o CI)
    participant Ryuk as Contenedor Ryuk (Reaper)
    participant PG as Contenedor postgres:16-alpine

    JUnit->>TC: Arranca clase de test (*IT.java)
    TC->>Docker: Conecta al Docker Socket (npipe Windows / unix Linux)
    Docker->>Ryuk: Inicia Ryuk (vigilante de limpieza)
    TC->>Docker: Solicita levantar postgres:16-alpine (puerto aleatorio libre)
    Docker->>PG: Arranca PostgreSQL efímero (ej. localhost:54321 -> 5432)
    PG-->>TC: Healthcheck OK (listo para conexiones)
    TC->>JUnit: @ServiceConnection inyecta datasource.url/user/pass
    JUnit->>PG: Flyway ejecuta V1 y V2 + Hibernate ddl-auto=validate
    JUnit->>PG: Ejecuta los tests de integración reales
    JUnit-->>TC: Termina la JVM de pruebas
    Ryuk->>Docker: Destruye automáticamente el contenedor PostgreSQL (sin dejar basura)
```

**Aspectos clave que hacen esto seguro y limpio:**
- **Puertos aleatorios efímeros**: Docker mapea el puerto `5432` del contenedor a un puerto libre aleatorio del host (ej. `54321`). Nunca choca con tu PostgreSQL local de desarrollo en el `5432`.
- **`@ServiceConnection` (Spring Boot 3.1+ / 4.x)**: Reemplaza al viejo `@DynamicPropertySource`. Con una sola anotación, Spring Boot detecta el contenedor y configura automáticamente `spring.datasource.url`, `username` y `password` sin escribir boilerplate.
- **Contenedor Ryuk**: Si la prueba falla o cancelas el proceso con `Ctrl+C`, Ryuk detecta que la JVM terminó y elimina el contenedor de PostgreSQL automáticamente a los pocos segundos.

---

### 7.3. Patrón Recomendado en Spring Boot 4: Contenedor Singleton + Limpieza Rápida

> [!TIP]
> **Error clásico de principiantes**: levantar un contenedor PostgreSQL nuevo por cada clase de test (`@Container` no estático). Eso hace que cada clase tarde 3-5 segundos extra en arrancar PostgreSQL + Flyway.
> **Solución profesional**: usar el **Patrón Singleton Container** en una clase base abstracta (`AbstractPostgresIntegrationTest`). El contenedor arranca **una sola vez** para toda la suite `*IT.java`, corre Flyway una sola vez y reutiliza el `ApplicationContext` de Spring!

Ejemplo ilustrativo de cómo se vería en `backend/src/test/java/com/jeplabs/ecommerce/integration/AbstractPostgresIntegrationTest.java`:

```java
package com.jeplabs.ecommerce.integration;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;

@SpringBootTest
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.jpa.open-in-view=false"
})
public abstract class AbstractPostgresIntegrationTest {

    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine")
                    .withDatabaseName("ecommerce_test")
                    .withUsername("test")
                    .withPassword("test");

    static {
        POSTGRES.start();
    }
}
```

Y cómo se probaría un escenario crítico real como **concurrencia en stock (`@Version`)**:

```java
// IMPORTANTE: NO anotar este test con @Transactional a nivel de clase/método,
// porque dos hilos concurrentes necesitan transacciones reales separadas que hagan COMMIT en PostgreSQL.
class ProductoStockConcurrencyIT extends AbstractPostgresIntegrationTest {

    // 1. Insertar producto real en PostgreSQL con stock = 1 (y limpiar en @AfterEach con TRUNCATE/deleteAll)
    // 2. Lanzar 2 hilos sincronizados con CountDownLatch intentando crear orden del mismo producto
    // 3. Verificar en PostgreSQL real que:
    //    - Exactamente 1 orden quedó creada con éxito
    //    - El segundo hilo falló por conflicto optimista (@Version) o falta de stock
    //    - El producto en BD terminó con stock == 0 y estado == SIN_STOCK (nunca -1)
}
```

> [!WARNING]
> **Trampa común con `@Transactional` en tests de integración**:
> - En tests de **repositorio simples** (1 solo hilo), `@Transactional` sirve para hacer rollback automático al final.
> - En tests de **concurrencia (`@Version`)** o tests que invocan **`MockMvc` + servicios con `REQUIRES_NEW`**, poner `@Transactional` en el método de test oculta los datos a otros hilos y puede enmascarar `LazyInitializationException`. En esos casos, haz commits reales y limpia las tablas afectadas en `@AfterEach`.

---

### 7.4. Requisitos Locales vs. CI y Separación en Maven

| Entorno | Qué se necesita para Testcontainers | Cómo corre |
| :--- | :--- | :--- |
| **Tu PC Windows (Local)** | **Docker Desktop** (con motor WSL2 encendido) o Rancher Desktop / Podman compatible con API Docker. | - `.\mvnw.cmd test` → Corre solo `*Test.java` (Maven **Surefire**). **NO requiere Docker**, tarda pocos segundos.<br>- `.\mvnw.cmd verify` → Corre `*Test.java` + `*IT.java` (Maven **Failsafe**). **Usa Docker** y valida PostgreSQL + Flyway. |
| **GitHub Actions (CI)** | **¡Nada extra!** Los runners `ubuntu-latest` ya incluyen el daemon de Docker instalado y activo por defecto. | `mvn -B verify` ejecuta unitarios + integración con Testcontainers automáticamente sin configurar servicios manuales. |

---

## 8. Estrategia Completa de CI/CD para JEPLabs E-Commerce

### 8.1. ¿Qué es exactamente CI, Continuous Delivery y Continuous Deployment?

Es fundamental no mezclar los tres conceptos porque en un e-commerce con pagos reales (**Webpay / QPayPro**) y migraciones de BD (**Flyway**), elegir el nivel adecuado de automatización evita incidentes en producción:

1. **CI — Continuous Integration (Integración Continua)**:
   - Práctica de integrar código frecuentemente en ramas compartidas verificando **automáticamente** en cada Pull Request que el proyecto compila, cumple reglas estáticas y pasa todas las pruebas automatizadas.
   - *Objetivo*: evitar el "en mi máquina sí funciona" y detectar regresiones en minutos antes de hacer merge.
2. **CD — Continuous Delivery (Entrega Continua)** *(Recomendado para Producción en JEPLabs E-Commerce)*:
   - Extiende CI garantizando que cada commit en `main` quede **automáticamente empaquetado, desplegado en Staging y listo para salir a Producción**, pero el paso final a Producción requiere una **aprobación manual con 1 clic** (por ejemplo, tras validar un smoke test o ventana de despliegue).
3. **CD — Continuous Deployment (Despliegue Continuo)**:
   - Cada commit que pasa el pipeline en `main` sale **automáticamente a Producción sin intervención humana**.
   - *Nota*: Funciona excelente para el entorno de **Staging** y para frontends con feature flags maduras, pero en e-commerce con migraciones SQL y pasarelas financieras suele preferirse **Continuous Delivery** con aprobación manual para Producción hasta tener observabilidad, rollback automático y *canary deploys*.

---

### 8.2. ¿En qué momentos del ciclo de vida se aplica cada etapa?

Un buen pipeline de CI/CD **no corre todo en todo momento** (eso sería lentísimo y caro); distribuye los checks según la frecuencia y el riesgo de cada evento:

```mermaid
flowchart LR
    DEV["1. Local / Pre-commit\n(Segundos)\ntsc, lint, unit tests tocados"]
    PR["2. Pull Request - CI Gate\n(3-6 min)\nBE Unit + Testcontainers\nFE Vitest + MSW + A11y\nContratos + E2E Mocked"]
    MAIN["3. Merge a main - CD Staging\n(5-10 min)\nDeploy Netlify Staging + BE Staging\nFlyway Staging\nSmoke E2E Full-Stack Real"]
    NIGHT["4. Nightly Cron\n(Diario madrugada)\nE2E Full-Stack GT + CL\nAuditoria seguridad deps"]
    PROD["5. Release / Tag - CD Prod\n(Aprobacion manual)\nGitHub Environment Prod GT/CL\nFlyway Prod + Deploy\nHealthcheck /api/config"]

    DEV --> PR --> MAIN --> PROD
    MAIN -.-> NIGHT
```

| Momento / Disparador | Qué se ejecuta | Tiempo objetivo | Propósito principal |
| :--- | :--- | :---: | :--- |
| **1. Local (antes de push)** | `tsc --noEmit`, `pnpm test` (archivo editado), `.\mvnw.cmd test` | < 30 s | Feedback inmediato al desarrollar. |
| **2. Pull Request (`pull_request`)** | **CI Gate obligatorio** (con filtro de rutas `backend/**` y `frontend/**`):<br>• Backend: `mvn verify` (Unit + Controllers + Testcontainers PostgreSQL)<br>• Frontend: `tsc`, `lint`, `build`, `vitest` (con MSW + A11y), `playwright` (API mockeada GT/CL)<br>• Contratos: Snapshots Backend ↔ Zod Frontend | 3 - 6 min | **Bloquear el merge** (*Branch Protection*) si algo se rompió. No se tocan pasarelas externas ni producción. |
| **3. Merge a `main` (`push`)** | **Continuous Delivery a Staging**:<br>• Build de producción de Frontend y Backend (imagen Docker o JAR)<br>• Despliegue automático a Staging (Netlify + PaaS Backend)<br>• Ejecución automática de migraciones Flyway en Staging<br>• **3-5 Smoke Tests E2E Full-Stack reales** (CORS, Cookies `HttpOnly`, Checkout transferencia + stock real) | 5 - 10 min | Validar que ambos lados integrados funcionan en un entorno casi idéntico a producción. |
| **4. Programado (`schedule` cron)** | Suite completa E2E Full-Stack para perfiles **GT** y **CL**, auditoría de vulnerabilidades (`pnpm audit`, OWASP/Dependabot), reporte de cobertura histórico | 10 - 15 min | Detectar degradaciones, vulnerabilidades en librerías o roturas entre países sin frenar PRs. |
| **5. Release a Producción (`workflow_dispatch` o Tag `v*.*.*`)** | **Continuous Delivery con aprobación manual**:<br>• *GitHub Environment* (`prod-gt`, `prod-cl`) con *Required Reviewers*<br>• Secretos aislados por país (claves JWT, Webpay CL, QPayPro GT, Cloudinary)<br>• Backup/snapshot BD + migración Flyway *backward-compatible*<br>• Despliegue Frontend ([netlify.toml](file:///C:/Users/alexe/Desktop/2026-Projects/e-commerce/ecommerce/netlify.toml)) + Backend<br>• Smoke healthcheck automático a `GET /api/config` | 3 - 5 min | Salida controlada, trazable y reversible a clientes reales. |

---

### 8.3. Comparativa de Herramientas CI/CD: ¿Cuál es la Más Recomendada?

| Plataforma | Ventajas | Desventajas | Veredicto para JEPLabs E-Commerce |
| :--- | :--- | :--- | :--- |
| **GitHub Actions** | Integración nativa con PRs, *Branch Protection*, *GitHub Environments* (aprobación manual + secretos separados `prod-gt` / `prod-cl`), Docker preinstalado en `ubuntu-latest` (ideal para Testcontainers), gran ecosistema de Actions oficiales (`setup-java`, `pnpm/action-setup`, Playwright), excelente capa gratuita (2,000 min/mes en repos privados, ilimitada en públicos). | Debugging local de YAML requiere herramientas externas (`act`) o iterar en rama; los runners gratuitos son de 2-4 vCPU (suficientes, pero no ultra rápidos sin caché). | **RECOMENDADA (#1)**: Cero fricción si el repo ya está en GitHub, cubre el 100% de nuestro monorepo (Java + Docker + Node + Playwright) y se integra perfecto con Netlify. |
| **CircleCI** | Muy veloz en paralelismo avanzado (*test splitting* automático por tiempos) y excelente soporte de caché/orbs; de ahí su enfoque fuerte en optimización de la pirámide. | Requiere gestionar otra plataforma, permisos OAuth y facturación aparte de GitHub; su capa gratuita por créditos se consume más rápido si usas imágenes grandes con Docker. | Buena alternativa solo si el proyecto crece a equipos grandes que necesiten *test splitting* masivo en 10+ nodos paralelos. |
| **GitLab CI/CD** | Pipelines muy potentes, registro de contenedores y entornos integrados todo-en-uno. | Solo vale la pena si migras todo el código fuente de GitHub a GitLab. | No recomendada si el repo ya vive en GitHub. |
| **Jenkins** | 100% personalizable y autoalojado. | Alto costo operativo: debes mantener servidores, plugins, actualizaciones de seguridad y agentes Docker manualmente. | Descartada: sobredimensionada para un equipo moderno que puede usar CI gestionado. |
| **Netlify Build (nativo)** | Ya configurado en [netlify.toml](file:///C:/Users/alexe/Desktop/2026-Projects/e-commerce/ecommerce/netlify.toml); genera *Deploy Previews* automáticos por PR y sirve cabeceras CSP/HSTS. | Solo construye/despliega el Frontend SPA; no ejecuta el Backend Java, Testcontainers ni E2E full-stack. | **Complemento ideal de GitHub Actions**: GitHub Actions corre todo el CI/tests y valida calidad; Netlify despliega el frontend (o se dispara tras pasar CI). |

---

### 8.4. Arquitectura Recomendada en GitHub Actions para Este Monorepo

Una buena práctica en monorepos (`/backend` + `/frontend`) es dividir la automatización en **workflows limpios y con filtro de rutas (`paths`) + caché agresiva**:

1. **`.github/workflows/ci-backend.yml`** (disparado en PRs que toquen `backend/**`):
   - `actions/setup-java@v4` (Java 21 Temurin con `cache: 'maven'`).
   - Corre `./mvnw -B verify` (Unitarios + Controllers + Testcontainers PostgreSQL aprovechando el Docker nativo del runner `ubuntu-latest`).
   - Sube reporte de tests/cobertura como *artifact*.
2. **`.github/workflows/ci-frontend.yml`** (disparado en PRs que toquen `frontend/**`):
   - `pnpm/action-setup` + `actions/setup-node@v4` (con `cache: 'pnpm'`).
   - Jobs en paralelo:
     - `quality-and-tests`: `tsc --noEmit`, `pnpm lint`, `pnpm build`, `pnpm test:coverage` (Vitest + MSW + A11y + Contratos).
     - `e2e-mocked`: instala Chromium de Playwright (con caché), corre `pnpm run test:e2e` (`e2e-gt` y `e2e-cl`). Sube el `playwright-report/` si falla para inspeccionar screenshots y traces.
3. **`.github/workflows/ci-contracts.yml`** (disparado cuando cambien DTOs en `backend/**` o esquemas en `frontend/**`):
   - Verifica que los snapshots/OpenAPI generados por el backend pasen todos los esquemas Zod (`parseApi`) del frontend.
4. **`.github/workflows/cd-staging-and-fullstack.yml`** (disparado en `push` a `main` y `schedule` nocturno):
   - Levanta PostgreSQL + Backend Spring Boot (`dev,gt` y/o `dev,cl`) + Frontend Vite en el runner (o apunta a Staging) y corre la suite quirúrgica `E2E_REAL_API=true` (3-5 specs).
   - Si pasa, despliega a Staging.
5. **`.github/workflows/cd-production.yml`** (disparado manualmente con `workflow_dispatch` o al publicar un Tag `v*`):
   - Usa **GitHub Environments** (`production-gt` y `production-cl`) con **Required Reviewers** (aprobación humana obligatoria).
   - Inyecta secretos específicos de cada país (`JWT_SECRET`, credenciales de BD, Webpay/QPayPro, Cloudinary) sin jamás commitearlos al repo.
   - Ejecuta healthcheck post-despliegue contra `GET /api/config` verificando país y moneda esperados (`GTQ` / `CLP`).

#### Ejemplo ilustrativo del flujo de un Pull Request en GitHub Actions (referencia conceptual)

```yaml
# Ejemplo conceptual (no creado aún en el repo): .github/workflows/ci-pr.yml
name: CI Pull Request

on:
  pull_request:
    branches: [main]

# Cancela ejecuciones viejas si haces un nuevo push al mismo PR (ahorra minutos)
concurrency:
  group: ci-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  backend:
    runs-on: ubuntu-latest # Trae Docker Engine listo para Testcontainers
    defaults:
      run:
        working-directory: backend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '21'
          cache: maven
      - name: Ejecutar Unit Tests + Testcontainers PostgreSQL
        run: ./mvnw -B verify

  frontend:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: pnpm
          cache-dependency-path: frontend/pnpm-lock.yaml
      - run: pnpm install --frozen-lockfile
      - run: pnpm exec tsc --noEmit
      - run: pnpm lint
      - run: pnpm build
      - run: pnpm test:coverage

  frontend-e2e-mocked:
    runs-on: ubuntu-latest
    needs: frontend
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: pnpm
          cache-dependency-path: frontend/pnpm-lock.yaml
      - run: pnpm install --frozen-lockfile
      - run: pnpm exec playwright install --with-deps chromium
      - run: pnpm run test:e2e
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: frontend/playwright-report/
```

### 8.5. Buenas Prácticas Esenciales de CI/CD en este Proyecto

> [!CAUTION]
> **4 reglas no negociables al montar CI/CD en un e-commerce multipaís:**
> 1. **Aislamiento de secretos por país (`GT` vs `CL`)**: Usa *GitHub Environments* separados (`staging-gt`, `staging-cl`, `prod-gt`, `prod-cl`) para que sea imposible desplegar credenciales de Webpay Chile en Guatemala o viceversa.
> 2. **Migraciones Flyway compatibles hacia atrás (*expand & contract*)**: Nunca elimines o renombres una columna en producción en un solo paso si hay instancias viejas del backend aún respondiendo tráfico durante el despliegue.
> 3. **Optimización de tiempos y costos**: Activa `concurrency: cancel-in-progress: true` en PRs, usa caché de Maven y `pnpm`, y ejecuta Playwright solo con `chromium` en PRs (dejando multi-navegador para *nightly* si algún día se requiere).
> 4. **Cero dependencias de pasarelas externas en PRs**: El CI de un Pull Request nunca debe fallar porque el sandbox de Transbank o QPayPro esté en mantenimiento; ahí se usan mocks/WireMock. El sandbox oficial se valida en Staging / pre-release.

---

## 9. Plan de Implementación Propuesto (Por Fases)

> [!IMPORTANT]
> Este plan está dividido en **4 fases incrementales** para no bloquear el desarrollo diario y asegurar que cada fase entregue valor medible y verificable.

### Fase 1: Cerrar Brechas Críticas en Backend (Unit + Seguridad Real)
Sin agregar dependencias externas todavía; usa el stack actual de `backend/pom.xml`.

#### [NEW] Tests Unitarios de Seguridad y Reglas Críticas (`backend/src/test/java/...`)
- `domain/usuario/AutenticacionServiceTest.java`: bloqueo por fuerza bruta (`LoginAttemptService`), prevención de auto-desactivación de ADMIN, rotación de refresh cookie.
- `domain/usuario/LoginAttemptServiceTest.java`: conteo de intentos fallidos, expiración del bloqueo (`lockout-minutes`) y reset tras login exitoso.
- `infra/security/TokenServiceTest.java`: generación real con `java-jwt`, validación de expiración diferenciada (cliente vs admin), rechazo de firma inválida.
- `domain/orden/IvaCalculatorTest.java` y `domain/envio/EnvioCalculatorTest.java`: cálculos `BigDecimal` en GT (`12%`, 2 decimales) y CL (`19%`, 0 decimales), umbral de envío gratis y retiro en tienda (`costo = 0`).
- `domain/orden/OrdenExpiracionSchedulerTest.java` y `domain/pago/webpay/WebpayReconciliacionSchedulerTest.java`: devolución de stock y verificación en Transbank antes de expirar.

#### [NEW] / [MODIFY] Tests de Controladores con Seguridad Real y `GestorDeErrores`
- Crear `controller/AuthControllerTest.java`: login, refresh con Cookie `HttpOnly`, logout, `401` con `REFRESH_TOKEN_INVALIDO`, lockout `401`.
- Crear `controller/CarritoControllerTest.java`: `410 GONE` con `{"codigo": "CARRITO_EXPIRADO"}`, restauración `POST /api/carrito/restaurar`.
- Crear `controller/WebpayControllerTest.java` y `controller/QPayProControllerTest.java`:
  - Verificar que las rutas públicas de retorno/webhook/estado NO exijan JWT.
  - Verificar que un `RestClientResponseException` (incluyendo `401` externo) devuelva **`502 BAD_GATEWAY`** y nunca `401`.
- Crear `controller/DireccionControllerTest.java`, `PerfilControllerTest.java`, `MetodoPagoControllerTest.java`, `ServicioEnvioControllerTest.java`, `CuentaBancariaControllerTest.java`.
- Refactorizar gradualmente `OrdenControllerTest.java` (y los demás controller tests que usen `TestSecurityConfig`) para ejercitar la configuración real de `SecurityConfigurations`.

---

### Fase 2: Integración Real de Persistencia (Testcontainers PostgreSQL + Flyway) y Clientes HTTP

> [!WARNING]
> **Requisito de entorno para Fase 2**: Testcontainers requiere **Docker** disponible localmente (Docker Desktop / OrbStack / Rancher) y en CI. Las pruebas de esta fase deben nombrarse `*IT.java` (o etiquetarse con `@Tag("integration")`) para que `./mvnw test` siga corriendo rápido sin Docker si un desarrollador no lo tiene encendido, y se ejecuten con un comando o perfil dedicado (ej. `./mvnw verify` con `maven-failsafe-plugin`).

#### [MODIFY] [pom.xml](file:///C:/Users/alexe/Desktop/2026-Projects/e-commerce/ecommerce/backend/pom.xml)
- Agregar dependencias `scope=test`:
  - `org.springframework.boot:spring-boot-testcontainers`
  - `org.testcontainers:junit-jupiter`
  - `org.testcontainers:postgresql`
- Configurar `maven-failsafe-plugin` para separar pruebas rápidas (`*Test.java` en `mvn test`) de pruebas de integración con Docker (`*IT.java` en `mvn verify`).

#### [NEW] Infraestructura y Tests de Integración PostgreSQL (`backend/src/test/java/com/jeplabs/ecommerce/integration/`)
- `AbstractPostgresIntegrationTest.java`: contenedor singleton `postgres:16-alpine` con `@ServiceConnection`, `spring.flyway.enabled=true`, `spring.jpa.hibernate.ddl-auto=validate`, `spring.jpa.open-in-view=false`.
- `FlywaySchemaValidationIT.java`: verifica que el contexto levante y Hibernate valide todas las tablas/columnas contra `V1` y `V2`.
- `ProductoStockConcurrencyIT.java`: prueba real con `ExecutorService` + `CountDownLatch` de dos compras simultáneas sobre un producto con `stock = 1`, verificando `@Version` (1 éxito + 1 fallo optimista, stock final `0`, estado `SIN_STOCK`) y posterior cancelación devolviendo `stock = 1` y estado `DISPONIBLE`.
- `CarritoPersistenciaIT.java`: prueba de unicidad de carrito `ACTIVO`, `JSONB` en `Producto.specs`, y consultas sin `LazyInitializationException`.
- `QPayProClientIT.java`: usando `MockRestServiceServer` sobre el `RestTemplate` real para validar sanitización CyberSource y transformación de `401/500` externos en `502 BAD_GATEWAY`.

---

### Fase 3: Puente de Contratos (OpenAPI / Snapshots Backend ↔ Zod & MSW Frontend)

#### [NEW] Exportación de Contratos Reales desde Backend
- `backend/src/test/java/com/jeplabs/ecommerce/contract/ContractSnapshotTest.java`: levanta el contexto con MockMvc y serializa respuestas reales (usando los `record DatosRespuesta*` y `GestorDeErrores` reales) hacia `contracts/snapshots/*.json` (ej. `config-gt.json`, `config-cl.json`, `auth-login.json`, `error-carrito-expirado.json`, `error-pasarela-502.json`, `orden-respuesta.json`) y opcionalmente el `openapi.json` de `/v3/api-docs`.

#### [NEW] Verificación de Contratos en Frontend
- `frontend/src/test/contracts/backend-contract.test.ts`:
  - Valida cada snapshot real del backend contra los esquemas Zod reales del frontend (`configSchema`, `orderApiSchema`, `productApiSchema`, etc. vía `parseApi`).
  - Valida también que los objetos exportados por los fixtures de MSW (`frontend/src/test/msw/fixtures/`) pasen los mismos esquemas Zod, garantizando que los mocks de Vitest y Playwright nunca queden desactualizados.

---

### Fase 4: Smoke Tests E2E Full-Stack Real en Playwright + Estrategia CI

#### [MODIFY] [playwright.config.ts](file:///C:/Users/alexe/Desktop/2026-Projects/e-commerce/ecommerce/frontend/playwright.config.ts) y [test.ts](file:///C:/Users/alexe/Desktop/2026-Projects/e-commerce/ecommerce/frontend/e2e/fixtures/test.ts)
- Agregar proyecto opcional `e2e-fullstack` activado por variable de entorno (`E2E_REAL_API=true`) donde `apiMock` NO intercepta `/api/**` (dejando pasar el tráfico al backend real en `http://localhost:8080`).

#### [NEW] Suite Quirúrgica Full-Stack (`frontend/e2e/specs/fullstack/`)
- `auth-cookie-refresh.fullstack.spec.ts`: login real contra Spring Boot, verificación de cookie `HttpOnly` en Chromium, recarga de página / refresh silencioso y logout real.
- `checkout-stock-lifecycle.fullstack.spec.ts`: agregar producto al carrito real, crear orden real con Transferencia Bancaria, validar descuento de stock, cancelar orden y validar restauración de stock.
- `config-multicountry.fullstack.spec.ts`: verificar renderizado real desde `GET /api/config` para perfil `gt` (`Q`, 2 decimales) y perfil `cl` (`$`, 0 decimales).

---

## 10. Plan de Verificación

### Pruebas Automatizadas por Nivel

| Nivel | Comando | Cuándo ejecutarlo |
| :--- | :--- | :--- |
| **Backend Unit + Controller (rápido)** | `.\mvnw.cmd test` (en `backend/`) | En cada cambio local y cada PR |
| **Backend Integración PostgreSQL (Testcontainers)** | `.\mvnw.cmd verify` (en `backend/`, requiere Docker) | En PRs que toquen backend/migraciones y antes de merge |
| **Frontend Estático (TS + Lint + Build)** | `pnpm --dir frontend exec tsc --noEmit`, `pnpm --dir frontend lint`, `pnpm --dir frontend build` | En cada cambio local y cada PR |
| **Frontend Unit + Integración MSW + A11y + Contratos** | `pnpm --dir frontend test` (y `test:coverage`) | En cada cambio local y cada PR |
| **Frontend E2E Navegador (API Mockeada GT & CL)** | `pnpm --dir frontend run test:e2e` | En cada PR de frontend |
| **E2E Full-Stack Real (FE + BE + PostgreSQL)** | `E2E_REAL_API=true pnpm --dir frontend run test:e2e --project=e2e-fullstack` | Pre-merge a `main`, nightly o antes de release |

### Verificación Manual (Solo donde los automatizados no llegan)
- **Sandbox oficial de Transbank (Webpay Plus integración)** y **QPayPro (ambiente pruebas)** con tarjetas de prueba oficiales de cada pasarela en un entorno local/staging antes de cada release mayor.

---

## 11. Preguntas Abiertas / Puntos para Discutir antes de Ejecutar

> [!IMPORTANT]
> Como indicaste, **no se ha realizado ningún cambio en el código del repositorio**. Podemos revisar y afinar cualquiera de los puntos anteriores antes de pasar a implementación. Cuando quieras avanzar, estas son las decisiones clave a definir:

1. **Orden de ejecución**: Cuando decidamos implementar, ¿arrancamos por **Fase 1** (brechas unit/seguridad backend), **Fase 2** (Testcontainers PostgreSQL + Flyway), **Fase 3** (contratos Backend ↔ Zod/MSW), **Fase 4** (E2E full-stack + workflows de GitHub Actions), o prefieres reordenarlas (por ejemplo, montar primero el CI básico de GitHub Actions sobre los tests existentes)?
2. **Entorno Docker local**: ¿Usas Docker Desktop en Windows con WSL2 para correr `.\mvnw.cmd verify` localmente, o prefieres que los tests `*IT.java` con Testcontainers corran principalmente en GitHub Actions?
3. **Hosting del Backend para CD**: Sabemos que el frontend usa Netlify ([netlify.toml](file:///C:/Users/alexe/Desktop/2026-Projects/e-commerce/ecommerce/netlify.toml)); ¿dónde planean desplegar el backend Spring Boot + PostgreSQL (Render, Railway, Fly.io, AWS/GCP, VPS Docker) para diseñar el workflow de CD exactamente para ese proveedor?
4. **Estrategia de Contratos (Fase 3)**: ¿Prefieres el enfoque ligero de **Snapshots JSON generados desde Backend + validación con Zod en Vitest** (cero infraestructura extra), o prefieres explorar **OpenAPI codegen / Pact**?
