# Guía para el Equipo de Frontend: Promociones por Fechas y Descuentos en Productos

> **Objetivo:** Documentar el problema resuelto, el contrato implementado en el backend para promociones por fecha específica o rango de fechas, y las recomendaciones técnicas de integración en el Frontend (`React 19 + TypeScript + Zod + Bulletproof React`).

---

## 1. Resumen del Problema a Resolver

Las tarjetas de productos (catálogo, búsqueda, favoritos) y la ficha de detalle necesitaban mostrar descuentos promocionales únicamente durante **fechas específicas** o **rangos de fechas** configurados desde administración, exponiendo de forma clara y exacta:

1. **Porcentaje de descuento** aplicado (ej. `15% OFF`).
2. **Nuevo precio con el descuento ya aplicado** (precio real que paga el cliente).
3. **Valor en dinero del descuento aplicado** (ej. ahorro de `Q150.00` o `$3.398`).
4. **Precio normal / anterior tachado** para contraste visual.

Adicionalmente, el sistema debía respetar:
- **Configuración multipaís (`GTQ` con 2 decimales vs `CLP` con 0 decimales)** sin hardcodear símbolos ni redondeos en el frontend.
- **Consistencia entre catálogo, favoritos, carrito y checkout**: si una promoción inicia o expira mientras el producto está en el carrito, el precio se sincroniza automáticamente con la vigencia real al momento de consultar el carrito o confirmar la orden.

---

## 2. Lo Implementado en el Backend

### 2.1. Módulo de Promociones Reutilizables (`/api/promociones`)
Se creó el dominio `promocion` con soporte para campañas programables por fecha/hora (`fechaInicio` y `fechaFin`) asignables a **productos individuales** y/o **categorías completas** (con herencia automática hacia subcategorías y sub-subcategorías).

- **Vigencia automática:** Una promoción aplica únicamente cuando `activo = true` y `fechaInicio <= ahora <= fechaFin`.
  - Para **un día específico**: `fechaInicio = "2026-12-24T00:00:00"`, `fechaFin = "2026-12-24T23:59:59"`.
  - Para **un rango de fechas**: `fechaInicio = "2026-12-15T00:00:00"`, `fechaFin = "2026-12-31T23:59:59"`.
- **Regla de no acumulación (mejor beneficio):** Si un producto coincide con varias promociones vigentes (por asignación directa o por categoría), el backend selecciona automáticamente **una sola**: la de **mayor `porcentajeDescuento`** (desempate: asignación directa > categoría > campaña más reciente).
- **Cuadratura monetaria multipaís (`MonedaConfig`):**
  - El backend calcula `montoDescuento` redondeado a los decimales del país activo (`2` en `GTQ`, `0` en `CLP`) y obtiene `precioConDescuento = precioVenta - montoDescuento`.
  - Siempre se cumple `precioConDescuento + montoDescuento === precioVenta`.

### 2.2. Nuevos Campos en `DatosRespuestaProducto` (Catálogo y Detalle)

Endpoints afectados: `GET /api/productos`, `GET /api/productos/{id}`, `GET /api/productos/sku/{sku}`, `GET /api/productos/slug/{slug}`.

`precioVenta` **mantiene su significado histórico como precio normal** (y sirve directamente como el **precio anterior a tachar** cuando `tienePromocion` es `true`).

#### Ejemplo JSON con promoción vigente (`GTQ`):
```json
{
  "id": 1,
  "sku": "SKU-LAP-001",
  "nombre": "Notebook Dell Ultrabook Pro Plus 14",
  "slug": "notebook-dell-ultrabook-pro-plus-14",
  "stock": 8,
  "estado": "DISPONIBLE",
  "precioVenta": 1000.00,
  "tienePromocion": true,
  "porcentajeDescuento": 15.00,
  "precioConDescuento": 850.00,
  "montoDescuento": 150.00,
  "promocionNombre": "Black Friday",
  "promocionFechaInicio": "2026-12-10T00:00:00",
  "promocionFechaFin": "2026-12-15T23:59:59",
  "moneda": "GTQ"
}
```

#### Ejemplo JSON sin promoción vigente:
```json
{
  "id": 2,
  "sku": "SKU-LAP-002",
  "nombre": "Notebook Gamer HP Victus",
  "precioVenta": 1200.00,
  "tienePromocion": false,
  "porcentajeDescuento": null,
  "precioConDescuento": null,
  "montoDescuento": null,
  "promocionNombre": null,
  "promocionFechaInicio": null,
  "promocionFechaFin": null,
  "moneda": "GTQ"
}
```

### 2.3. Filtro y Ordenamiento en Catálogo (`GET /api/productos`)
- **Nuevo query param opcional:** `GET /api/productos?enPromocion=true` devuelve únicamente productos que tienen una promoción vigente en ese instante.
- **`precioMin` y `precioMax`:** Filtran sobre el **precio efectivo** (`precioConDescuento` si tiene promoción vigente; `precioVenta` si no).
- **`sort=precioVenta,asc|desc`:** Ordena utilizando el **precio efectivo vigente**.

### 2.4. Consistencia en Favoritos, Carrito y Checkout
- **Favoritos (`GET /api/favoritos`, `POST /api/favoritos/{id}`):** `DatosRespuestaFavorito` ahora incluye `tienePromocion`, `porcentajeDescuento`, `precioConDescuento` y `montoDescuento`.
- **Productos Admin (`GET /api/productos/admin`, `GET /api/productos/admin/{id}`):** `DatosRespuestaProductoAdmin` incluye `tienePromocion`, `porcentajeDescuento`, `precioConDescuento`, `montoDescuento` y `promocionNombre` (sin alterar `precioVenta`, `precioCosto` ni `margenPorcentaje`).
- **Carrito (`GET /api/carrito`, `POST /api/carrito/items`, etc.):**
  - El backend sincroniza dinámicamente `precioUnitario` al precio efectivo vigente en cada lectura/actualización del carrito.
  - Cada ítem en `DatosRespuestaCarritoItem` expone además `tienePromocion`, `precioOriginal` (`null` si no hay promo), `porcentajeDescuento` y `montoDescuentoUnitario`.
- **Checkout (`POST /api/ordenes`):** Recalcula y congela el precio efectivo vigente al instante de crear la orden (`OrdenItem`), asegurando consistencia con IVA, envío gratis por monto mínimo, QPayPro y Webpay Plus.

### 2.5. Endpoints del Módulo de Promociones (`/api/promociones`)

| Método y Ruta | Acceso | Descripción |
|---|---|---|
| `GET /api/promociones` | Público | Lista campañas vigentes en la fecha/hora actual |
| `GET /api/promociones/admin` | `ADMIN` | Lista todas las campañas (filtro opcional `?estado=VIGENTE\|PROGRAMADA\|EXPIRADA\|INACTIVA`) |
| `GET /api/promociones/admin/{id}` | `ADMIN` | Obtiene una campaña por ID para edición |
| `POST /api/promociones` | `ADMIN` | Crea una campaña (`201 Created`) |
| `PUT /api/promociones/{id}` | `ADMIN` | Actualiza una campaña (`200 OK`) |
| `PATCH /api/promociones/{id}/estado` | `ADMIN` | Pausa o reactiva (`activo` toggle) |
| `DELETE /api/promociones/{id}` | `ADMIN` | Elimina la campaña (`204 No Content`) |

#### Payload de Creación / Actualización (`POST` / `PUT`)
```json
{
  "nombre": "Oferta Navideña",
  "descripcion": "Descuento especial de temporada",
  "porcentajeDescuento": 20.00,
  "fechaInicio": "2026-12-20T00:00:00",
  "fechaFin": "2026-12-25T23:59:59",
  "activo": true,
  "productoIds": [1, 5, 12],
  "categoriaIds": [84]
}
```
- **Reglas de validación (`400 Bad Request`):**
  - `porcentajeDescuento`: obligatorio, `> 0` y `< 100` (`0.01` a `99.99`).
  - `fechaFin` debe ser posterior a `fechaInicio`.
  - Debe enviarse al menos un elemento en `productoIds` o en `categoriaIds`.

---

## 3. Recomendaciones para el Equipo de Frontend

### 3.1. Actualizar Schemas Zod y View Models
En `frontend/src/features/catalog/types/product.ts` (`productApiSchema`, `productAdminApiSchema`, `ProductCardView`) y `frontend/src/features/favorites/api/favoritesApi.ts` (`favoriteProductSchema`):
- Declarar los nuevos campos con valores por defecto defensivos para mantener retrocompatibilidad en tests/fixtures MSW:
  ```ts
  tienePromocion: z.boolean().optional().default(false),
  porcentajeDescuento: moneySchema.nullable().optional().default(null),
  precioConDescuento: moneySchema.nullable().optional().default(null),
  montoDescuento: moneySchema.nullable().optional().default(null),
  promocionNombre: z.string().nullable().optional().default(null),
  promocionFechaInicio: localDateTimeSchema.nullable().optional().default(null),
  promocionFechaFin: localDateTimeSchema.nullable().optional().default(null),
  ```
- En `mapProductApiToCard` (`frontend/src/features/catalog/lib/mappers.ts`), propagar estos campos al `ProductCardView`.

### 3.2. Renderizado en `ProductCard` y `ProductInfo`
1. **Usa siempre `formatCurrency` del proyecto** (conectado a `/api/config`), **nunca** hardcodees `Q`, `$` ni `.toFixed(2)`.
2. **Cuando `tienePromocion === true` y `precioConDescuento != null`**:
   - **Badge de porcentaje**: Mostrar `-15%` (o `-${Math.round(porcentajeDescuento)}%` / formato decimal solo si tiene decimales distintos de `.00`).
   - **Nuevo precio con descuento**: Mostrar `formatCurrency(precioConDescuento)` como precio principal destacado (`<ins>` o texto enfatizado).
   - **Precio normal tachado**: Mostrar `formatCurrency(precioVenta)` con `<del>` y `text-decoration: line-through` para indicar el precio anterior.
   - **Valor en dinero del descuento**: Mostrar una etiqueta clara de ahorro, por ejemplo: `Ahorras ${formatCurrency(montoDescuento)}`.
3. **Cuando `tienePromocion === false`**:
   - Renderizar exactamente el diseño actual con `formatCurrency(precioVenta)` sin badges de descuento ni tachado.
4. **Accesibilidad (`a11y`)**:
   - Incluir texto accesible para lectores de pantalla en precios tachados (ej. `<span className="sr-only">Precio anterior: </span><del>{formatCurrency(precioVenta)}</del>` y `<span className="sr-only">Precio con descuento: </span>`).

### 3.3. Carrito y Checkout
- En el resumen de ítems del carrito (`CartItem`), mostrar `precioUnitario` como precio final cobrado; si `item.tienePromocion` es `true`, mostrar `item.precioOriginal` tachado, el badge `-${item.porcentajeDescuento}%` y el ahorro unitario (`item.montoDescuentoUnitario`).
- No calcular precios promocionales localmente en el carrito ni en el checkout: confiar en los montos devueltos por `GET /api/carrito` y `POST /api/ordenes` (fuente única de verdad).

### 3.4. Vista de Administración y Home
- **Sección de Ofertas en Home / Catálogo**: Se puede consultar directamente `GET /api/productos?enPromocion=true&size=12` para poblar carruseles o vistas dedicadas de ofertas vigentes.
- **Panel Admin (`/admin/promociones`)**: Reutilizar la estructura visual de la gestión de Banners (`BannersView`), permitiendo seleccionar fecha/hora de inicio y fin (`datetime-local`), porcentaje de descuento y selector múltiple de productos y/o categorías.
