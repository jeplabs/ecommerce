# Guía de Resumen y Frontend: Motor Completo de Promociones (`2C`, `3A`, `3C`, `4B` y `5A`)

> **Objetivo:** Documentar el resumen funcional y arquitectónico de todas las estrategias promocionales implementadas en el backend de **JEPLabs E-Commerce**, sus contratos REST/JSON, el script SQL de referencia y las recomendaciones de integración para el desarrollador de **Frontend** (`React 19 + TypeScript 6 + Zod + TanStack Query + Bulletproof React`).

---

## 1. Resumen de los Casos y Estrategias Implementados

Sobre la base previa de **1A** (*Rebajas automáticas de catálogo por fechas en Producto/Categoría con poda jerárquica*) y **4A** (*Envío gratis al superar el monto mínimo global*), el backend ahora ejecuta un **Pipeline Determinístico de 5 Etapas** (`MotorPromocionesCarritoService`) compatible con **Guatemala (`GTQ`, 2 decimales, QPayPro + Factura FEL)** y **Chile (`CLP`, 0 decimales enteros estrictos, Transbank Webpay Plus)**, utilizando la zona horaria real del país activo (`America/Guatemala` / `America/Santiago`).

| Etapa | Código | Estrategia Implementada | Cómo Funciona y Qué la Dispara | Regla de Acumulación (*Stacking*) |
|---|---|---|---|---|
| **1** | **1A** | **Rebaja automática en Catálogo** *(Ya existente)* | Fecha/hora vigente en el país activo + producto o categoría (con herencia y poda jerárquica). | Base de catálogo: gana el mayor `%` vigente para el SKU. |
| **2** | **2C** | **Packs Predeterminados Virtuales (*Virtual Fixed Bundles*)** | El ADMIN define combos fijos de 2+ SKUs (ej. *1× Laptop + 1× Mouse*). Comprable en **1 clic** (`POST /api/carrito/packs/{packId}`) o detectado automáticamente al reunir sus SKUs en el carrito. Stock calculado en vivo (`min(stock_i / req_i)`). | **No se suma encima de `1A`**: el pack solo se aplica si mejora el precio combinado de `1A`; las unidades sobrantes fuera del combo conservan su precio individual. |
| **3** | **3A** | **Cupones / Códigos Promocionales** | El cliente aplica un código (`POST /api/carrito/cupon`), validando vigencia, moneda, alcance de productos/categorías, monto mínimo, cupos globales/por usuario y protección anti-fuerza bruta (`CuponAttemptService`). | `aplicaSobreOfertas = false` por defecto (no descuenta sobre unidades ya rebajadas por `1A`/`2C`, configurable por el ADMIN). Máx. 1 cupón por carrito. |
| **3** | **3C** | **Segmentación por Cliente / Primera Compra** | Funciona tanto en cupones con código (`BIENVENIDO10`) como en **reglas automáticas sin código** (`aplicacionAutomatica = true`): valida **`soloPrimeraCompra`** (`0` órdenes previas no canceladas/reembolsadas, incluyendo bloqueo si ya tiene una `PENDIENTE`) y/o lista cerrada de **`emailsPermitidos`** (VIP). | Si no hay cupón manual en el carrito, se aplica automáticamente la mejor regla `3C` elegible para el usuario. |
| **4** | **5A** | **Descuento por Medio de Pago** | Aplica `%` (con mínimo y tope opcionales) al elegir un método incentivado en checkout (ej. `TRANSFERENCIA`). Si una orden `PENDIENTE` cambia de método de pago (`PATCH /api/ordenes/{id}/metodo-pago`), el backend **recalcula o revierte** automáticamente el descuento antes de cobrar en pasarela. | `aplicaConCupon = false` por defecto (configurable) y `aplicaSobreOfertas = true` por defecto (configurable). |
| **5** | **4B** | **Campaña o Cupón de Envío Gratis** | Activable por **cupón** (`tipoBeneficio = "ENVIO_GRATIS"`) o por **campaña automática temporal** (`aplicacionAutomatica = true` + `ENVIO_GRATIS`, con mínimo o productos ancla opcionales). | **Sí coexiste** con descuentos de producto (`1A`, `2C`, `3A`, `3C`, `5A`). Respeta invariantes: nunca aplica a `CONTRA_ENTREGA` y solo incluye envío express si `incluyeEnvioExpress = true` (`false` por defecto). |

### Garantía Contable Multipaís (`ProrrateadorDescuentoCalculator`)
Todo descuento global (`2C` monto fijo, `3A`, `3C` y `5A`) se prorratea proporcionalmente en los `OrdenItem` elegibles. Si una línea con `cantidad > 1` tiene un centavo (`Q0.01`) o peso (`$1 CLP`) residual indivisible, el motor la desglosa automáticamente en 2 filas exactas para que **`precioUnitario * cantidad === subtotal`** se cumpla en el 100% de las filas (evitando errores `502` en QPayPro/CyberSource, descuadres en SAT FEL y rechazos `400` por decimales en Webpay Plus).

---

## 2. Contratos de API y Ejemplos JSON para Frontend

### 2.1. Packs Predeterminados Virtuales (`2C`)

#### Endpoints Públicos (Vitrina y Ficha de Producto)
- `GET /api/packs` — Lista todos los packs vigentes en la moneda activa (ideal para la vista de la categoría `Packs y Kits` o carrusel en Home).
- `GET /api/packs/producto/{productoId}` — Lista los packs vigentes donde participa ese producto (ideal para el bloque *"Cómpralo en Pack y ahorra"* dentro de `ProductDetailView`).

```json
[
  {
    "id": 1,
    "nombre": "Pack Pro Gamer Logitech",
    "descripcion": "Teclado TKL + Mouse Superlight 2 con 15% de ahorro",
    "imagenUrl": null,
    "tipoDescuento": "PORCENTAJE",
    "valorDescuento": 15.00,
    "moneda": null,
    "maxPacksPorOrden": 2,
    "fechaInicio": "2026-12-01T00:00:00",
    "fechaFin": "2026-12-31T23:59:59",
    "activo": true,
    "estadoVigencia": "VIGENTE",
    "disponible": true,
    "stockDisponiblePack": 4,
    "precioNormalTotal": 2200.00,
    "precioPackFinal": 1870.00,
    "montoAhorro": 330.00,
    "items": [
      {
        "productoId": 14,
        "sku": "PER-LOG-GPRO-TKL",
        "nombre": "Teclado Gamer Logitech G PRO X TKL",
        "slug": "teclado-gamer-logitech-g-pro-x-tkl",
        "imagenPrincipalUrl": "https://cdn.example.com/teclado.jpg",
        "cantidadRequerida": 1,
        "precioUnitarioNormal": 1200.00,
        "stockIndividual": 8
      },
      {
        "productoId": 24,
        "sku": "PER-LOG-SUPERLIGHT2",
        "nombre": "Mouse Gamer Logitech G PRO X Superlight 2",
        "slug": "mouse-gamer-logitech-g-pro-x-superlight-2",
        "imagenPrincipalUrl": "https://cdn.example.com/mouse.jpg",
        "cantidadRequerida": 1,
        "precioUnitarioNormal": 1000.00,
        "stockIndividual": 4
      }
    ]
  }
]
```

#### Compra de Pack en 1 Clic (Cliente `ROLE_CUSTOMER`)
- `POST /api/carrito/packs/{packId}`
- Body opcional: `{ "cantidad": 1 }` (si se omite el body, agrega `1` pack completo).
- Valida atómicamente el stock de todos los integrantes antes de modificar el carrito y devuelve `DatosRespuestaCarrito` con el pack ya aplicado.

#### Endpoints ADMIN de Packs (`ROLE_ADMIN`)
- `GET /api/packs/admin?estado=VIGENTE|PROGRAMADA|EXPIRADA|INACTIVA`
- `GET /api/packs/admin/{id}`
- `POST /api/packs` / `PUT /api/packs/{id}`:
  ```json
  {
    "nombre": "Pack Pro Gamer Logitech",
    "descripcion": "Teclado + Mouse",
    "imagenUrl": null,
    "tipoDescuento": "PORCENTAJE",
    "valorDescuento": 15.00,
    "moneda": null,
    "maxPacksPorOrden": 2,
    "fechaInicio": "2026-12-01T00:00:00",
    "fechaFin": "2026-12-31T23:59:59",
    "activo": true,
    "items": [
      { "productoId": 14, "cantidadRequerida": 1 },
      { "productoId": 24, "cantidadRequerida": 1 }
    ]
  }
  ```
- `PATCH /api/packs/{id}/estado` y `DELETE /api/packs/{id}`.

---

### 2.2. Carrito Enriquecido, Cupones (`3A`), Primera Compra/VIP (`3C`) y Envío Gratis (`4B`)

#### Endpoints de Cupones en Carrito (`ROLE_CUSTOMER`)
- **Aplicar cupón:** `POST /api/carrito/cupon` -> Body: `{ "codigo": "BIENVENIDO10" }`
- **Quitar cupón:** `DELETE /api/carrito/cupon`

#### Contrato Actualizado de `DatosRespuestaCarrito` (`GET /api/carrito` y mutaciones)
Mantiene todos los campos previos (`id`, `estado`, `expiraAt`, `items`, `total`, `totalItems`, `expiracion`) y añade el desglose promocional completo:

```json
{
  "id": 42,
  "estado": "ACTIVO",
  "items": [ ... ],
  "subtotalSinDescuentos": 2700.00,
  "descuentoCatalogo": 0.00,
  "descuentoPacks": 330.00,
  "packsAplicados": [
    {
      "packId": 1,
      "nombre": "Pack Pro Gamer Logitech",
      "combosAplicados": 1,
      "montoAhorro": 330.00
    }
  ],
  "beneficioAplicado": {
    "cuponId": 5,
    "codigo": "BIENVENIDO10",
    "nombre": "10% Primera Compra",
    "automatico": false,
    "tipoBeneficio": "PORCENTAJE",
    "valor": 10.00,
    "montoDescuento": 50.00,
    "otorgaEnvioGratis": false,
    "incluyeEnvioExpress": false
  },
  "descuentoCupon": 50.00,
  "tieneEnvioGratisPromocional": false,
  "motivoEnvioGratis": "Compra alcanza el mínimo para envío gratis",
  "montoFaltanteEnvioGratis": 0.00,
  "avisoPromocion": null,
  "total": 2320.00,
  "totalItems": 3,
  "expiracion": { ... }
}
```

> **Comportamiento importante de `avisoPromocion`:** Si el cliente tenía un cupón con mínimo de compra `Q600.00` y elimina un producto bajando a `Q350.00`, `GET/DELETE /api/carrito` **no falla**: retira automáticamente el cupón y rellena `avisoPromocion` (ej. `"El cupón NAVIDAD20 ya no aplica: Se requiere una compra mínima elegible de 600.00"`). Muestra ese texto en un `Toast` o alerta informativa en el carrito.

#### Endpoints ADMIN de Cupones y Reglas Automáticas (`ROLE_ADMIN`)
Base: `/api/cupones` (`GET /admin`, `GET /admin/{id}`, `POST`, `PUT /{id}`, `PATCH /{id}/estado`, `DELETE /{id}`).
Con este mismo endpoint el ADMIN crea los 3 casos:
1. **Cupón clásico (`3A`):** `aplicacionAutomatica: false`, `codigo: "NAVIDAD20"`, `tipoBeneficio: "PORCENTAJE" | "MONTO_FIJO"`.
2. **Primera compra o VIP (`3C`):** `soloPrimeraCompra: true` y/o `restringidoAUsuarios: true` con `emailsPermitidos: ["vip@correo.com"]`. Si `aplicacionAutomatica: true` (`codigo: null`), se aplica sin pedir código al cliente.
3. **Cupón o Campaña de Envío Gratis (`4B`):** `tipoBeneficio: "ENVIO_GRATIS"`, con código (`aplicacionAutomatica: false`, `codigo: "ENVIOGRATIS"`) o campaña de fin de semana (`aplicacionAutomatica: true`, `codigo: null`).

#### Opciones de Envío (`GET /api/envio/opciones`)
`DatosRespuestaOpcionesEnvio` ahora incluye `envioGratisPromocional` (`boolean`) y `motivoEnvioGratis` (`string | null`) para mostrar la etiqueta de campaña activa junto al selector de envío.

---

### 2.3. Descuento por Medio de Pago (`5A`) y Simulación de Checkout

#### 1. Métodos de Pago con Badge Promocional (`GET /api/pagos/metodos`)
Cada elemento de `DatosRespuestaMetodoPago` ahora incluye:
```json
{
  "id": 4,
  "codigo": "TRANSFERENCIA",
  "nombre": "Transferencia bancaria",
  "tipo": "TRANSFERENCIA",
  "activo": true,
  "tienePromocionPago": true,
  "porcentajeDescuentoPago": 5.00,
  "promocionPagoNombre": "5% OFF pagando con Transferencia",
  "montoMaximoDescuentoPago": 250.00
}
```

#### 2. Simulación en Vivo en Pantalla de Checkout (`GET /api/carrito/preview-checkout`)
Llamar cada vez que el cliente seleccione o cambie `servicioEnvioId`, `formaPagoEnvio` o `metodoPagoCodigo` en el Checkout:
`GET /api/carrito/preview-checkout?servicioEnvioId=2&formaPagoEnvio=EN_LINEA&metodoPagoCodigo=TRANSFERENCIA`

```json
{
  "subtotalSinDescuentos": 2000.00,
  "descuentoCatalogo": 0.00,
  "descuentoPacks": 0.00,
  "packsAplicados": [],
  "beneficioCarrito": null,
  "descuentoCupon": 0.00,
  "metodoPagoCodigo": "TRANSFERENCIA",
  "promocionPagoNombre": "5% OFF pagando con Transferencia",
  "porcentajeDescuentoPago": 5.00,
  "descuentoMedioPago": 100.00,
  "subtotalNetoProductos": 1900.00,
  "costoEnvio": 0.00,
  "envioGratisAplicado": true,
  "envioGratisPromocional": false,
  "motivoEnvioGratis": "Compra alcanza el mínimo para envío gratis",
  "montoFaltanteEnvioGratis": 0.00,
  "ivaTotal": 203.57,
  "totalPagar": 1900.00
}
```

#### 3. Snapshot en `DatosRespuestaOrden` y Cambio de Método de Pago
- `DatosRespuestaOrden` expone `cuponCodigo`, `descuentoCarrito`, `descuentoMedioPago`, `promocionPagoNombre` y `envioGratisPromocional`.
- `DatosRespuestaOrdenItem` expone `precioOriginal`, `descuentoUnitario` y `etiquetaPromocion`.
- Si una orden en estado `PENDIENTE` cambia de método de pago vía `PATCH /api/ordenes/{id}/metodo-pago`, el backend recalcula o revierte automáticamente `descuentoMedioPago` y devuelve la orden actualizada con el nuevo `total` exacto antes de redirigir a QPayPro o Webpay Plus.

#### 4. Endpoints ADMIN de Medio de Pago (`5A`)
- Público: `GET /api/pagos/promociones`
- Admin (`ROLE_ADMIN`): `GET /api/pagos/promociones/admin`, `GET /api/pagos/promociones/admin/{id}`, `POST /api/pagos/promociones`, `PUT /api/pagos/promociones/{id}`, `PATCH /api/pagos/promociones/{id}/estado`, `DELETE /api/pagos/promociones/{id}`.

---

## 3. Recomendaciones de Implementación para el Desarrollador de Frontend

1. **Nunca calcular ni redondear descuentos en el cliente:**
   - Consumir siempre los totales calculados por `GET /api/carrito` y `GET /api/carrito/preview-checkout`, formateando únicamente con `formatCurrency(...)` conectado a `/api/config` (`GTQ` 2 decimales / `CLP` 0 decimales).
2. **UX en Catálogo y Ficha de Producto (`2C` Packs):**
   - En la ruta de la categoría **`Packs y Kits`**, renderizar las tarjetas de `GET /api/packs` mostrando las miniaturas de sus componentes (`items`), `precioNormalTotal` tachado, `precioPackFinal`, badge de ahorro (`montoAhorro`) y botón **"Agregar Pack"** -> `POST /api/carrito/packs/{id}` (deshabilitado si `!disponible` o `stockDisponiblePack === 0`).
   - En `ProductDetailView`, consultar `GET /api/packs/producto/{productoId}` con TanStack Query; si retorna resultados, mostrar una sección **"Ahorra comprando en Pack"** debajo del botón principal de compra.
3. **UX en Carrito (`3A`, `3C`, `4B`):**
   - Mostrar barra de progreso hacia envío gratis usando `montoFaltanteEnvioGratis`:
     - Si `montoFaltanteEnvioGratis > 0`: *"Agrega {formatCurrency(montoFaltanteEnvioGratis)} más para obtener Envío Gratis"*.
     - Si `montoFaltanteEnvioGratis === 0` o `tieneEnvioGratisPromocional`: *"¡Tienes Envío Gratis estándar! ({motivoEnvioGratis})"*.
   - Agregar un input colapsable **"¿Tienes un código de descuento?"**:
     - Si `beneficioAplicado` existe y `beneficioAplicado.automatico === false`, mostrar chip activo `{beneficioAplicado.codigo} (-{formatCurrency(descuentoCupon)})` con botón `×` (`DELETE /api/carrito/cupon`).
     - Si `beneficioAplicado.automatico === true`, mostrar etiqueta automática *"Beneficio aplicado: {beneficioAplicado.nombre}"* (permitiendo igualmente ingresar un código manual si el cliente prefiere reemplazarlo).
   - Si `avisoPromocion` viene distinto de `null`, disparar un `toast.info(avisoPromocion)`.
4. **UX en Checkout (`5A` + `preview-checkout`):**
   - En la lista de `PaymentMethodInfoCard` (`GET /api/pagos/metodos`), si `metodo.tienePromocionPago === true`, renderizar un badge destacado `-{metodo.porcentajeDescuentoPago}%` (y leyenda de tope si `montoMaximoDescuentoPago != null`).
   - Sincronizar el panel lateral de resumen del pedido en Checkout con `useQuery` hacia `GET /api/carrito/preview-checkout` usando como `queryKey` `[servicioEnvioId, formaPagoEnvio, metodoPagoCodigo]` para que el total refleje al instante el ahorro por Transferencia Bancaria.
   - Si en la vista de detalle de una orden `PENDIENTE` el cliente cambia el método de pago (`PATCH /api/ordenes/{id}/metodo-pago`), refrescar los datos de la orden antes de iniciar pago con `QPayPro` o `Webpay` para mostrar el monto actualizado.

---

## 4. Referencia: Script SQL Incremental (Para Bases de Datos Locales Existentes)

El esquema consolidado ya está actualizado en `backend/src/main/resources/db/migration/V1__init_schema.sql`. Si deseas aplicar únicamente los cambios nuevos sobre una base de datos PostgreSQL local sin recrear el esquema desde cero, ejecuta el bloque correspondiente de creación de `cupones`, `cupon_productos`, `cupon_categorias`, `cupon_emails_permitidos`, `cupon_redenciones`, `packs_promocionales`, `pack_promocional_items`, `promociones_medio_pago` y las columnas adicionales en `carritos`, `ordenes` y `orden_items`:

```sql
ALTER TABLE carritos
    ADD COLUMN IF NOT EXISTS cupon_id BIGINT REFERENCES cupones(id) ON DELETE SET NULL;

ALTER TABLE ordenes
    ADD COLUMN IF NOT EXISTS cupon_id BIGINT REFERENCES cupones(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS cupon_codigo VARCHAR(50),
    ADD COLUMN IF NOT EXISTS descuento_carrito NUMERIC(10,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS descuento_medio_pago NUMERIC(10,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS promocion_pago_nombre VARCHAR(150),
    ADD COLUMN IF NOT EXISTS envio_gratis_promocional BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE orden_items
    ADD COLUMN IF NOT EXISTS precio_original NUMERIC(10,2),
    ADD COLUMN IF NOT EXISTS precio_pre_medio_pago NUMERIC(10,2),
    ADD COLUMN IF NOT EXISTS descuento_unitario NUMERIC(10,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS etiqueta_promocion VARCHAR(150);
```
*(Ejecutando previamente las sentencias `CREATE TABLE` de `cupones`, `packs_promocionales` y `promociones_medio_pago` definidas en `V1__init_schema.sql`).*
