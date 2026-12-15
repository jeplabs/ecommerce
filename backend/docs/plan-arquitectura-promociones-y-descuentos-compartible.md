# Estrategia, Arquitectura y Plan de Evolución de Promociones y Descuentos (2026)

## Objetivo y Contexto

Este documento consolida toda la información técnica y de negocio necesaria para decidir **hasta qué nivel evolucionar el sistema de promociones y descuentos** de **JEPLabs E-Commerce** (multipaís Guatemala `GTQ` / Chile `CLP`), cubriendo:

1. **Mapa completo de tipos y estrategias de promociones**, dónde aplican, qué condición las dispara, cómo se posiciona frente a las 3 arquitecturas de la industria y **en qué categoría exacta entra lo que ya implementamos**.
2. **Arquitectura y mejores prácticas** (fuente única de verdad, pipeline de evaluación, no acumulación vs. *stacking*, poda jerárquica, exclusiones, prorrateo contable por línea e inmutabilidad).
3. **Casos borde críticos** cruzados directamente contra los componentes del backend (`PromocionService.java`, `QPayProService.java`, `WebpayService.java`, `EnvioCalculator.java`, `IvaCalculator.java` y `PrecioHistorial.java`).
4. **Factores relevantes en 2026** (regulación de precios tachados SERNAC/Omnibus, *anti-coupon scraping*, topes de presupuesto, descuentos por medio de pago y *cart upsell hints*).
5. **Plan de implementación escalonado por fases** para definir el alcance de evolución.

> [!TIP]
> **Bitácora de Integración con el Diagnóstico de Arquitectura (`frontend/docs/proposals/diagnostico-arquitectura-promociones-y-descuentos-2026.md`):**
> Todas las adiciones o precisiones incorporadas tras contrastar ese diagnóstico están señalizadas en el texto con etiquetas **`[AGREGADO DESDE DIAGNÓSTICO]`** o **`[COMPLEMENTADO DESDE DIAGNÓSTICO]`**:
> - **`[AGREGADO]` Fase 1.1 (Prioridad Inmediata):** Poda jerárquica de `categoriaIds` redundantes en `PromocionService`.
> - **`[AGREGADO]` Sección 2.1:** Comparativa de los 3 modelos de industria (Precio directo en Producto vs. Reglas de Campaña estilo Shopify vs. *Price Lists* B2B) y patrón **Estrategias 1 + 2 Unificadas** en una sola fuente de verdad (sincronizado con el atajo UX ya creado en `AdminProductEditView`).
> - **`[AGREGADO]` Sección 3.9 y Fase 1.5:** **Exclusiones de productos (`Blacklist`)** dentro de promociones por categoría (*"20% en Smartphones, excepto iPhone 16 Pro Max"*).
> - **`[COMPLEMENTADO]` Sección 2.1 y Fase 3:** Evaluación de **`porcentaje_override`** por SKU frente a campañas simples `1 promoción = 1 %` y su interacción con la poda jerárquica.
> - **`[COMPLEMENTADO]` Sección 3.3, 3.4 y Fase 1.5:** Saneamiento de `precio_costo < precio_venta` en los seeds de desarrollo (`V7`), precisión entre `ZoneId` por perfil vs. `TIMESTAMPTZ`, y resolución de conflictos (`Mayor %` + Exclusiones).

---

## 1. Taxonomía de Estrategias y Tipos de Promociones

En e-commerce moderno, toda promoción se clasifica por **3 ejes**: **Dónde impacta (Target)**, **Cómo se activa (Trigger / Condición)** y **Cómo calcula el beneficio (Acción)**.

> [!NOTE]
> **¿Dónde entra lo que YA implementamos?**
> Lo implementado en `PromocionService.java` corresponde al **Tipo 1A: Promoción Automática de Catálogo por Vigencia Temporal (`Time-Bound Catalog Markdown — Porcentaje`)** bajo el patrón de **Reglas de Promoción Simples (estilo Shopify / MedusaJS)**.
> - **Dónde aplica:** Directamente sobre el precio unitario del producto en tarjetas de catálogo, ficha de producto, favoritos, carrito y orden.
> - **Qué la dispara:** Condición puramente temporal (`fechaInicio <= ahora <= fechaFin` + `activo = true`) y pertenencia del producto a la lista de productos o árbol jerárquico de categorías de la campaña. No requiere acción del usuario ni cantidad mínima.

### Matriz Completa de Tipos de Promociones y Descuentos

| # | Estrategia / Tipo | Dónde Aplica (Target) | Condición que la Dispara (Trigger) | Beneficio / Cálculo | Estado en JEPLabs |
|---|---|---|---|---|---|
| **1A** | **Rebaja automática por fechas (`%`)** *(Flash Sale, CyberDay, Black Friday, Liquidación)* | Tarjeta de producto, detalle, favoritos, línea de carrito | Fecha/hora actual dentro de ventana + producto o categoría asociada | `%` sobre `precioVenta` unitario | **YA IMPLEMENTADO** |
| **1B** | **Rebaja automática por monto fijo o precio fijo** *(Ej. "Q100 de descuento" o "Todo a $9.990")* | Tarjeta de producto, detalle, línea de carrito | Fecha/hora vigente + producto/categoría | Resta monto fijo en moneda local o fija precio final | Pendiente (extensión natural de 1A) |
| **2A** | **Descuento escalonado por volumen (`Tiered / Volume Pricing`)** *(Ej. "Lleva 3+ y obtén 15% OFF")* | Línea del carrito (con *badge* informativo en tarjeta/ficha) | `cantidad >= N` de un mismo SKU o misma categoría en el carrito | `%` o precio unitario reducido al alcanzar el escalón | Pendiente |
| **2B** | **Multicompra `NxM` / `BOGO`** *(Ej. `2x1`, `3x2`, "2da unidad al 50%")* | Líneas del carrito (mismo SKU o categoría combinable) | Agrupación de $N$ unidades elegibles en el carrito | Las $N-M$ unidades de menor precio reciben `100%` (o `X%`) de descuento | Pendiente |
| **2C** | **Bundles / Packs y Kits** *(Ej. Laptop + Mouse + Mochila con 20% pack)* | Conjunto de SKUs en ficha de producto / carrito | Presencia simultánea de todos los SKUs del kit en el carrito con stock disponible | Descuento fijo o `%` sobre los componentes del kit *(ideal para la categoría `85: Packs y Kits`)* | Pendiente |
| **3A** | **Cupón / Código Promocional (`Promo Code`)** *(Ej. `BIENVENIDO10`, `NAVIDAD50`)* | Subtotal del carrito o productos/categorías elegibles | El cliente ingresa manualmente un código válido en carrito/checkout + cumple restricciones (vigencia, monto mínimo, usos disponibles) | `%` (con tope opcional), monto fijo o envío gratis | Pendiente |
| **3B** | **Descuento automático por umbral de carrito (`Spend & Save`)** *(Ej. "10% OFF en compras mayores a Q1,000 / $100.000")* | Subtotal del carrito | `subtotalElegible >= montoMinimo` de forma automática sin cupón | `%` o monto fijo prorrateado en las líneas | Pendiente |
| **3C** | **Promoción segmentada por cliente / Primera compra** | Carrito / Checkout | Usuario autenticado con `0` órdenes previas confirmadas, o segmento/lista VIP | `%` o monto fijo en su primera orden | Pendiente |
| **4A** | **Envío Gratis por umbral global** | Costo de envío en checkout | `subtotal >= api.envio.monto-minimo-gratis` + envío normal + pago no contra entrega | `costoEnvio = 0` | **YA IMPLEMENTADO** (`EnvioCalculator.java`) |
| **4B** | **Campaña o Cupón de Envío Gratis** *(Ej. "Free Shipping Weekend")* | Costo de envío en checkout | Fecha especial, cupón `ENVIOGRATIS` o compra de un producto ancla | `costoEnvio = 0` (aunque no llegue al mínimo general) | Pendiente |
| **5A** | **Descuento por Medio de Pago** *(Ej. "5% extra pagando con Transferencia Bancaria")* | Total de la orden en checkout | Selección de `metodoPagoCodigo == 'TRANSFERENCIA'` en checkout | `%` adicional (ahorra comisión de pasarela de tarjeta) | Pendiente |
| **5B** | **Regalo por compra (`Gift With Purchase — GWP`)** | Carrito | Superar monto mínimo o comprar SKU específico (ej. iPhone -> Case gratis) | Agrega SKU promocional con `precioUnitario = 0` (o descuento `100%`) si hay stock | Pendiente |

---

## 2. Arquitectura y Mejores Prácticas de Industria

### 2.1. `[AGREGADO DESDE DIAGNÓSTICO]` Elección del Modelo de Dominio: Fuente Única de Verdad (Estrategias 1 + 2 Unificadas vs. *Price Lists*)

En la industria existen 3 modelos para administrar descuentos de catálogo:
1. **Precio de oferta en la tabla `productos` *(WooCommerce / Tiendanube)*:** Intuitivo para 1 producto puntual, pero inmanejable para campañas masivas por categoría y **peligroso si coexiste con una tabla `promociones`** (crea dos fuentes de verdad que compiten entre sí).
2. **Reglas de Promoción con alcance por Categoría/Producto *(Shopify / MedusaJS — arquitectura actual de JEPLabs)*:** Cada campaña define vigencia, porcentaje y alcance. Para eventos con distintos porcentajes (*Black Friday: 15% Notebooks, 30% Audio*), se crean campañas independientes simples y fáciles de encender/apagar.
3. **Listas de Precios / Tablas tipo Excel por Campaña *(VTEX / SAP / B2B)*:** Útil para pricing B2B o miles de precios pactados por cliente/canal, pero introduce alta complejidad de resolución y mantenimiento si se monta como motor separado.

**Mejor práctica adoptada para JEPLabs (Estrategias 1 + 2 Unificadas en un solo motor):**
- **Prohibido duplicar `precio_oferta` en la tabla `productos`**: `promociones` es la **única fuente de verdad** de descuentos de catálogo.
- La comodidad UX de la Estrategia 1 se resuelve mediante un **atajo en la edición del producto** (`AdminProductEditView`, ya implementado en frontend) que crea por debajo una `Promocion` estándar asociada a ese `productoId`.
- **`[COMPLEMENTADO DESDE DIAGNÓSTICO]` ¿Qué pasa si en el futuro se requiere variar el `%` de un SKU específico dentro de una misma campaña sin crear *Price Lists*?** En vez de un tercer sistema, el modelo actual soporta crecer opcionalmente añadiendo `porcentaje_override NUMERIC(5,2) NULL` en `promocion_productos` (`COALESCE(override, promocion.porcentaje_descuento)`). Por simplicidad operativa y claridad de UX, **en Fase 1 y 1.5 se recomienda mantener `1 promoción = 1 porcentaje`** (lo cual además mantiene limpia y sin excepciones la poda jerárquica de categorías).

### 2.2. Pipeline Determinístico de Evaluación por Capas

Para evitar lógica dispersa entre `ProductoService`, `CarritoService`, `OrdenService` y `EnvioCalculator`, la evaluación sigue un pipeline por capas con **Prorrateo Contable a Nivel de Línea**:

```mermaid
flowchart LR
    P0["Precio Base\n(PrecioHistorial)"] --> P1["Capa 1: Catálogo\n(Rebaja automática por fecha\nProducto / Categoría - Exclusiones)"]
    P1 --> P2["Capa 2: Cantidad / Pack\n(2x1, 3x2, Volumen,\nBundles)"]
    P2 --> P3["Capa 3: Carrito / Cupón\n(Código promo, Primera compra,\nUmbral Spend & Save)"]
    P3 --> P4["Capa 4: Prorrateo Exacto\npor Línea + Ajuste Residual\n(GTQ 2 dec / CLP 0 dec)"]
    P4 --> P5["Capa 5: Envío e IVA\n(EnvioCalculator +\nIvaCalculator + Snapshot Orden)"]
```

### 2.3. Pilares Arquitectónicos Recomendados

1. **Separación entre *Catalog Pricing* y *Cart/Order Promotions***:
   - Las tarjetas de producto (`GET /api/productos`) **solo** evalúan la **Capa 1** (y muestran etiquetas informativas si participa en un `3x2` o `Pack`), respondiendo en milisegundos sin depender de la sesión.
   - Las **Capas 2, 3, 4 y 5** se evalúan únicamente sobre el carrito (`CarritoService`) y al cerrar la orden (`OrdenService`).
2. **`[COMPLEMENTADO DESDE DIAGNÓSTICO]` Política de Conflictos, Exclusiones y No Acumulación (*Stacking Policy*)**:
   - **Dentro de Capa 1 (promociones superpuestas):** Gana siempre el **mayor porcentaje de descuento** (política pro-cliente ya comunicada en la UI del modal admin), desempatando por `asignación directa a producto > categoría > id más reciente`. Si el negocio desea que un producto puntual dentro de una categoría con `25%` tenga **solo `10%` (o `0%`)**, se resuelve excluyendo ese SKU de la campaña del `25%` mediante **Exclusiones (`promocion_productos_excluidos`)** en lugar de introducir niveles numéricos de prioridad difíciles de auditar.
   - **Entre Capa 1 (oferta de catálogo) y Capa 3 (cupón):** Por defecto **no acumulable** (`aplicaSobreOfertas = false` en el cupón), evitando doble descuento accidental.
3. **`[AGREGADO DESDE DIAGNÓSTICO]` Poda Jerárquica Server-Side (Defensa en Profundidad)**:
   - Al guardar `promocion_categorias`, el backend debe podar cualquier categoría descendiente cuyo ancestro (en cualquiera de los 5 niveles de profundidad) ya esté incluido en la misma promoción, persistiendo únicamente las raíces mínimas del alcance aunque la petición venga directo desde Swagger o scripts externos.
4. **Prorrateo Contable por Línea (`Line-Item Proration`) — Indispensable en esta Arquitectura**:
   - Un descuento de carrito (ej. cupón de `Q100.00` sobre dos productos de `Q300.00` y `Q700.00`) **nunca debe guardarse solo como una resta suelta al final de `orden.total`**.
   - Debe distribuirse proporcionalmente al peso de cada `OrdenItem`, asignando cualquier centavo (`Q0.01`) o peso (`$1 CLP`) residual al último ítem elegible para que `Σ(orden_items.subtotal) === orden.subtotal` siempre cuadre.
5. **Snapshots Inmutables de Auditoría en `orden_items` y `ordenes`**:
   - Guardar en `orden_items` el `precio_original`, `descuento_unitario`, `precio_unitario` (final cobrado) y `promocion_id` / `promocion_nombre`. Nunca recalcular órdenes históricas leyendo `promociones`.
6. **Reloj Centralizado por País (`Clock` / `ZoneId`)**:
   - Evaluar vigencias contra la zona horaria explícita del país activo (`America/Guatemala` o `America/Santiago`), nunca contra el reloj `UTC` por defecto del contenedor cloud.

---

## 3. Casos Borde Críticos en JEPLabs E-Commerce

> [!CAUTION]
> **Estos 9 casos borde impactan directamente integridad de datos, dinero real, pasarelas de pago o facturación:**

### 3.1. Descuadre Fatal en QPayPro (`502 Bad Gateway`) y Factura FEL (Guatemala)
- **Qué ocurre hoy:** En `QPayProService.java`, QPayPro/CyberSource valida `Σ(products[price * qty]) + x_freight + x_tax == x_amount`, y `emitirFacturaFel` factura línea por línea usando `item.getPrecioUnitario()`.
- **Consecuencia:** Con Capa 1 funciona perfecto porque `OrdenItem.precioUnitario` ya está rebajado. **Pero si se agregan cupones o descuentos por carrito/medio de pago sin prorratearlos en `OrdenItem`**, `x_amount` será menor que `Σ(products) + x_freight` y **QPayPro rechazará el pago**.
- **Solución:** Todo descuento de carrito debe prorratearse a nivel de `OrdenItem` antes de enviar a pasarela y FEL.

### 3.2. Decimales Prohibidos en Chile (`CLP` + Transbank Webpay Plus)
- **Qué ocurre:** Si se aplica un cupón o un `3x2` sobre 3 unidades de `$10.000 CLP` (`$10.000 / 3 = $3.333,333...`), cualquier decimal que escape hacia `Orden` provoca rechazo `HTTP 400` en Transbank (*"Commerce is CHILEAN_PESO so decimal amounts are not allowed"*).
- **Solución:** Normalizar cada paso con `MonedaConfig.normalizarMonto(...)` (`scale = 0` en `CLP`) y absorber el residuo entero en la línea de ajuste para que `OrdenItem.subtotal` y `Orden.total` sean siempre enteros exactos.

### 3.3. `[COMPLEMENTADO DESDE DIAGNÓSTICO]` Venta Bajo Costo / Erosión de Margen (`Margin Floor`) y Datos Seed en `dev`
- **Qué ocurre:** `PrecioHistorial.java` almacena `precioCosto`. Si un administrador aplica `30%` a toda una categoría donde ciertos SKUs tienen margen de `15%`, la tienda vende a pérdida. Además, el frontend ya incorporó la alerta visual `⚠ Bajo costo` en `PromotionModalForm`, pero en los seeds de desarrollo (`V7__seed_producto_precios_dev.sql`) existen productos con `precio_costo == precio_venta`, disparando la alerta con cualquier porcentaje.
- **Solución:**
  1. Agregar guardrail configurable en `Promocion` (`respetarCostoMinimo = true` por defecto) para bloquear o limitar descuentos que dejen `precioConDescuento < precioCosto`.
  2. Ajustar `precio_costo < precio_venta` con márgenes realistas en los seeds de desarrollo (`V7`) para que las alertas de margen sean fidedignas.

### 3.4. `[COMPLEMENTADO DESDE DIAGNÓSTICO]` Desfase de Zona Horaria en Cloud (`UTC` vs `GT` / `CL` y `ZoneId` vs `TIMESTAMPTZ`)
- **Qué ocurre:** `PromocionService` y `BannerService` llaman `LocalDateTime.now()` sobre columnas `TIMESTAMP`. En servidores cloud (JVM en `UTC`), una promoción con fin `23:59` se apaga a las **17:59 en Guatemala** (`UTC-6`) o **20:59 en Chile** (`UTC-3`), o arranca horas antes de medianoche.
- **Solución pragmática vs. migración `TIMESTAMPTZ`:**
  - Como cada despliegue de JEPLabs corre bajo un perfil de país específico (`prod,gt` o `prod,cl`) y el frontend envía inputs `datetime-local` (`YYYY-MM-DDTHH:mm:ss` como hora civil del país de la tienda), evaluar con `LocalDateTime.now(ZoneId.of(api.pais.timezone))` (`America/Guatemala` o `America/Santiago`) corrige inmediatamente el desfase en cloud **sin romper contratos JSON ni reescribir `banners`, `carritos`, `ordenes` y `promociones`**. Si en el futuro una única instancia sirviera múltiples países simultáneamente en la misma BD, se migran las columnas de vigencia a `TIMESTAMPTZ` (`OffsetDateTime` en UTC).

### 3.5. Efecto "Acantilado" en Envío Gratis (`EnvioCalculator`)
- **Qué ocurre:** `EnvioCalculator.java` exige `subtotal >= Q500` (`$50.000 CLP`). Un producto de `Q550` con `15%` baja a `Q467.50` y pierde el envío gratis (+`Q35`).
- **Solución:** Evaluar envío gratis sobre el subtotal neto real y exponer `montoFaltanteEnvioGratis` en `DatosRespuestaCarrito` para incentivar al cliente a completar el umbral.

### 3.6. Condición de Carrera (*Race Condition*) en Cupones con Cupo Limitado y Liberación al Expirar Orden
- **Qué ocurre:** Requests concurrentes pueden exceder `maxUsos`, y órdenes no pagadas que expiran vía `OrdenExpiracionScheduler` quemarían cupos si no se liberan.
- **Solución:** `UPDATE` atómico condicional en BD + tabla `cupon_redenciones` vinculada a `orden_id` que libera el cupo cuando la orden pasa a `CANCELADA`.

### 3.7. Promoción que Vence Mientras el Cliente Está en la Pasarela de Pago
- **Cómo está hoy y por qué es correcto:** `POST /api/ordenes` congela el snapshot en `orden_items` y `OrdenExpiracionScheduler` acota la reserva a 10 minutos, evitando cobros distintos durante 3DS sin dejar reservas abiertas indefinidamente.

### 3.8. Multimoneda en la Base de Datos para Montos Fijos
- **Solución:** Toda regla con montos fijos (`montoMaximoDescuento`, `montoMinimoCompra`, `valor` fijo) almacena su columna `moneda` y solo aplica si coincide con `monedaConfig.getCodigo()`.

### 3.9. `[AGREGADO DESDE DIAGNÓSTICO]` Redundancia Ancestro + Descendiente en Categorías y Falta de Exclusiones por SKU
- **Redundancia jerárquica:** Enviar padre e hija (`[1, 7]`) desde Swagger persiste ambas filas en `promocion_categorias`, creando anomalías al editar o reorganizar el árbol. Se resuelve de inmediato en **Fase 1.1** con poda jerárquica en `PromocionService`.
- **Excepciones comerciales en categorías amplias:** Hoy no es posible aplicar *"20% en toda la categoría Smartphones excepto el nuevo iPhone 16 Pro Max"* sin marcar decenas de SKUs a mano. Se resuelve en **Fase 1.5** con `promocion_productos_excluidos`.

---

## 4. Aspectos Relevantes y Tendencias Actuales en 2026

1. **Cumplimiento Legal de "Precio Anterior Honesto" (SERNAC Chile / Regla de los 30 días)**:
   - Aprovechar la tabla `precio_historial` para advertir o impedir precios tachados cuyo `precioVenta` haya sido inflado dentro de los últimos 30 días previos a la promoción.
2. **Tope Máximo de Descuento (`Max Discount Cap`) y Presupuesto de Campaña (`Kill-Switch`)**:
   - *"20% OFF con tope de Q300 / $30.000 CLP"* y pausa automática al agotar presupuesto máximo de campaña.
3. **Protección contra Extensiones *Coupon-Scraping* (Honey / Bots)**:
   - Códigos atados a reglas verificables en backend (`soloPrimeraCompra`, usuario específico o códigos únicos de alta entropía) + *rate limiting*.
4. **Descuento por Medio de Pago de Bajo Costo (`TRANSFERENCIA`)**:
   - Incentivar pago por transferencia bancaria ahorrando comisión de pasarela de tarjeta.
5. **Mensajes Dinámicos de Aumento de Ticket en Carrito (*Smart Cart Upsell Hints*)**:
   - Exponer desde `GET /api/carrito` cuánto falta para envío gratis o siguiente escalón de descuento.

---

## 5. Plan de Implementación por Fases

| Fase | Nombre | Valor de Negocio | Complejidad | Estado |
|---|---|---|---|---|
| **Fase 1** | **Promociones Automáticas de Catálogo (`%` por fecha/rango en Producto y Categoría + UI Admin con herencia/atajo)** | Tarjetas con `%`, precio nuevo, ahorro y precio tachado + sincronización carrito/orden + Dual-Pane Admin | Media | **COMPLETADA** |
| **Fase 1.1** `[NUEVA]` | **Poda Jerárquica de Categorías Redundantes en Backend (`PromocionService`)** | Elimina filas redundantes padre+hija en `promocion_categorias` ante cualquier cliente/Swagger | Muy Baja | **Prioridad 1 inmediata** |
| **Fase 1.5** `[AMPLIADA]` | **Exclusiones por SKU (`Blacklist`) + Blindaje de Zona Horaria, Margen, Topes y Auditoría ROI** | Excluir productos puntuales de ofertas de categoría, hora exacta `GT`/`CL`, piso `precioCosto` (+ ajuste seeds `V7`), tope máximo de descuento, snapshot ROI en `orden_items` y regla 30 días | Baja–Media | **Recomendada tras Fase 1.1** |
| **Fase 2** | **Motor de Cupones y Descuentos de Carrito (`%`, Monto Fijo, Envío Gratis, Primera Compra)** | Campañas con código, influencers y recuperación de carrito con prorrateo exacto compatible con QPayPro/FEL y Webpay CLP | Media–Alta | Siguiente etapa |
| **Fase 3** | **Volumen (`NxM` / `3x2`), Packs/Bundles, Medio de Pago y `porcentaje_override` opcional** | Subir unidades por pedido (`Packs y Kits`), descuento por `TRANSFERENCIA` y overrides por SKU si el negocio lo requiere | Alta | Etapa avanzada |

---

## Detalle Técnico de los Cambios Propuestos por Fase

### Fase 1.1 `[AGREGADO DESDE DIAGNÓSTICO]`: Poda Jerárquica de Categorías en Backend
- En `PromocionService.crear` y `PromocionService.actualizar` (`backend/src/main/java/com/jeplabs/ecommerce/domain/promocion/PromocionService.java`), validar primero que todos los `categoriaIds` existan en BD y luego podar aquellos cuyo recorrido de ancestros (`getParent()` recursivo hasta nivel 5 con guarda anticiclos) intersecte con el conjunto seleccionado, persistiendo únicamente las raíces mínimas del alcance.

---

### Fase 1.5 `[COMPLEMENTADO DESDE DIAGNÓSTICO]`: Exclusiones, Zona Horaria, Margen, Topes y Auditoría

#### `V1__init_schema.sql`, `Promocion.java`, DTOs de `promocion` y `PromocionService.java`
- **`[AGREGADO DESDE DIAGNÓSTICO]` Exclusiones de productos (`Blacklist`)**:
  - Nueva tabla `promocion_productos_excluidos (promocion_id, producto_id)`.
  - Campo opcional `List<Long> productoExcluidoIds` en `DatosCrearPromocion` / `DatosActualizarPromocion` y `productosExcluidos` en `DatosRespuestaPromocion`.
  - Validación: un mismo `productoId` no puede enviarse simultáneamente en `productoIds` y `productoExcluidoIds` (`400 Bad Request`).
  - Resolución en `ContextoPromocionesVigentes`: si `item.productosExcluidosIds().contains(producto.getId())`, esa campaña se descarta para ese producto aunque su categoría esté incluida.
- **Topes y protección de margen en `promociones`**:
  - `moneda VARCHAR(10)` y `monto_maximo_descuento NUMERIC(12,2)` (tope opcional en dinero por unidad).
  - `respetar_costo_minimo BOOLEAN NOT NULL DEFAULT TRUE` (impide o limita descuentos donde `precioConDescuento < precioCosto`).
- **`[COMPLEMENTADO DESDE DIAGNÓSTICO]` Ajuste de `precio_costo` en `V7__seed_producto_precios_dev.sql`**:
  - Asegurar que los datos semilla de desarrollo tengan `precio_costo < precio_venta` realista para que las alertas `⚠ Bajo costo` del modal admin representen erosión real de margen.
- **Zona horaria explícita por perfil de país (`GT` / `CL`)**:
  - `api.pais.timezone=America/Guatemala` en `application-gt.properties` y `api.pais.timezone=America/Santiago` en `application-cl.properties`, centralizando la hora actual del país en `PromocionService` y `BannerService`.
- **Snapshot de auditoría promocional en `orden_items` (`OrdenItem.java`) y validación de precio honesto (30 días)**:
  - Columnas `precio_original`, `descuento_unitario`, `promocion_id` y `promocion_nombre` en `orden_items`.
  - Verificación contra `precio_historial` de los últimos 30 días.

---

### Fase 2: Cupones, Umbral de Carrito, Primera Compra y Prorrateo QPayPro/Webpay

#### `V1__init_schema.sql` y Nuevo Dominio `com.jeplabs.ecommerce.domain.cupon`
- Tablas `cupones` (`PORCENTAJE`, `MONTO_FIJO`, `ENVIO_GRATIS`, `aplica_sobre_ofertas`, `solo_primera_compra`, límites de uso y vigencia), `cupon_categorias`, `cupon_productos` y `cupon_redenciones`.
- Endpoints cliente (`POST /api/carrito/cupon`, `DELETE /api/carrito/cupon`) y CRUD Admin (`/api/cupones/admin/**`).

#### `CarritoService.java`, `OrdenService.java`, `Orden.java` y `EnvioCalculator.java`
- **`ProrrateadorDescuentoCalculator`**: distribuye descuentos de carrito entre los ítems elegibles normalizando con `MonedaConfig` (`GTQ` 2 dec / `CLP` 0 dec) para preservar `Σ(products) + x_freight == x_amount` en QPayPro/FEL y enteros estrictos en Webpay Plus.
- Liberación automática de cupos de cupón al cancelar o expirar órdenes, y campo `montoFaltanteEnvioGratis` en `DatosRespuestaCarrito`.

---

### Fase 3: Reglas por Cantidad (`NxM` / Escalones), Packs, Medio de Pago y Overrides Opcionales

#### Dominio `promocion`, `CarritoService.java` y `OrdenService.java`
- Extender `TipoReglaPromocion` (`PORCENTAJE_CATALOGO`, `CANTIDAD_ESCALONADA`, `MULTICOMPRA_NXM`, `PACK_BUNDLE`, `MEDIO_PAGO` para `TRANSFERENCIA`) y exponer `etiquetaPromocionCarrito` en `DatosRespuestaProducto`.
- **`[COMPLEMENTADO DESDE DIAGNÓSTICO]` Override opcional por SKU**: si el negocio llegara a requerir porcentajes distintos por SKU dentro de una misma campaña sin abrir múltiples promociones, incorporar `porcentaje_override NUMERIC(5,2) NULL` en `promocion_productos`.

---

## Plan de Verificación

### Pruebas Automatizadas
```powershell
cd backend; .\mvnw.cmd test
```
- Tests unitarios para poda jerárquica multinivel (`PromocionServiceTest`), exclusiones de SKU dentro de categorías promocionadas, zona horaria (`America/Guatemala` vs `America/Santiago`), piso de costo (`precioConDescuento >= precioCosto`), tope máximo de descuento, prorrateo exacto sin pérdida de centavos en `GTQ` ni decimales en `CLP`, cuadratura del payload de `QPayProService` y liberación de cupos de cupones al expirar órdenes.
