# Diagnóstico y Propuestas de Arquitectura: Promociones y Descuentos (Estándares 2026)

## Parte 1 — Diagnóstico del modelo actual y casos borde

Tu intuición es muy buena: el diseño actual cumple bien para el caso base (**campañas con porcentaje único por rango de fechas**), y tiene aciertos sólidos en [PromocionService.java](file:///d:/Programación/ecommerce/backend/src/main/java/com/jeplabs/ecommerce/domain/promocion/PromocionService.java) (cálculo 100% server-side, normalización `GTQ`/`CLP`, herencia recursiva de subcategorías y no acumulación accidental).

Sin embargo, al compararlo con estándares de e-commerce actuales (Shopify, VTEX, MedusaJS), **sí existen los casos borde que detectaste**. Aquí tienes el diagnóstico punto por punto y cómo se resuelven profesionalmente:

---

### 1. Categoría padre + subcategoría: redundancia en SQL y confusión en UI

**Qué ocurre hoy exactamente:**
- En [PromocionService.java](file:///d:/Programación/ecommerce/backend/src/main/java/com/jeplabs/ecommerce/domain/promocion/PromocionService.java#L136-L144), solo se hace `distinct()` sobre `categoriaIds`. Si el admin marca *"Computación"* y también *"Notebooks"* (hija), **ambas filas se guardan en `promocion_categorias`**.
- Aunque en tiempo de lectura `recolectarCategoriaYSubcategorias()` usa un `Set<Long>` (no aplica doble descuento), **sí genera redundancia semántica y anomalías operativas**:
  1. **Anomalía al editar:** si luego desmarcas *"Computación"* creyendo que quitaste toda la rama, *"Notebooks"* sigue guardada y con descuento.
  2. **Anomalía al reorganizar el árbol:** si mueves *"Notebooks"* bajo otra categoría raíz, conservará un descuento que ya no corresponde.
  3. **Confusión en la UI:** en [PromotionModalForm.tsx](file:///d:/Programación/ecommerce/frontend/src/features/promotions/components/PromotionModalForm/PromotionModalForm.tsx#L278-L292) los checkboxes son planos/independientes; al marcar el padre, las hijas se ven **desmarcadas** aunque en el backend **sí** reciben el descuento.

**Solución estándar 2026:**
- **Frontend (UI de árbol con herencia visual):** al marcar un padre, sus descendientes se muestran marcados y deshabilitados con una etiqueta sutil (`"Incluida por Computación"`). Así el admin ve el alcance real y no puede seleccionar redundantemente una hija ya cubierta.
- **Backend (poda jerárquica al guardar):** antes de persistir `promocion_categorias`, filtrar cualquier categoría que ya tenga un ancestro en el mismo conjunto (`podarCategoriasRedundantes`), guardando solo las raíces mínimas del alcance.

---

### 2. Descuentos variables dentro de una misma campaña (ej. Black Friday)

**Qué ocurre hoy:**
- `porcentaje_descuento` vive solo en la cabecera `promociones` ([V1__init_schema.sql](file:///d:/Programación/ecommerce/backend/src/main/resources/db/migration/V1__init_schema.sql#L338-L352)). Es decir: **1 campaña = 1 porcentaje fijo**.
- Para hacer un Black Friday con 15% en Notebooks, 30% en Audio y 10% en Smartphones, hoy debes crear 3 promociones separadas.

**Solución estándar 2026:**
Separar la **Campaña** (nombre, vigencia, estado, banner) del **Valor del descuento**:
- **Enfoque pragmático (evolución limpia de tu modelo actual):** mantener `porcentaje_descuento` en `promociones` como **valor por defecto** de la campaña, y añadir una columna opcional `porcentaje_override NUMERIC(5,2) NULL` en `promocion_productos` y `promocion_categorias`.
  - Al calcular: `COALESCE(override_producto, override_categoria_mas_especifica, promocion.porcentaje_descuento)`.
  - Nota importante: en este escenario, guardar una subcategoría junto con su padre **solo** se permite si tiene un `porcentaje_override` distinto al del padre (ya no sería redundancia, sino una regla más específica).
- **Enfoque enterprise (motor de reglas):** añadir `tipo_descuento` (`PORCENTAJE`, `MONTO_FIJO`, `PRECIO_FINAL`) y un `tope_descuento_maximo` (muy usado en retail: *"20% off con tope de \$50.000"*).

---

### 3. Otros casos borde reales en e-commerce 2026 que hoy no cubre el modelo

1. **Exclusiones (Blacklist dentro de una categoría):**
   - Caso muy común: *"20% en toda la categoría Smartphones, excepto iPhone 16 Pro Max"*.
   - Hoy no puedes hacerlo sin seleccionar manualmente todos los demás productos uno por uno.
   - *Estándar:* columna `tipo_regla ('INCLUIR' | 'EXCLUIR')` en `promocion_productos` / `promocion_categorias` (o tabla `promocion_exclusiones`).

2. **Regla de conflicto entre promociones superpuestas:**
   - Hoy en [PromocionService.java](file:///d:/Programación/ecommerce/backend/src/main/java/com/jeplabs/ecommerce/domain/promocion/PromocionService.java#L303-L318) gana siempre el **mayor porcentaje**, y solo desempata por `directa > categoría` si los porcentajes son iguales.
   - Ejemplo: si una categoría tiene 25% y a un producto específico le pones 10% directo, gana el 25%. Esto es válido si la política comercial es *"siempre el mejor precio para el cliente"*, pero en muchos negocios **una regla específica de producto debe pisar la regla general de categoría** (o definirse mediante un campo `prioridad`). Conviene decidir esa regla de negocio y dejarla explícita en la UI.

3. **Protección de margen (`precioConDescuento < precioCosto`):**
   - Hoy el constraint SQL solo valida `0 < porcentaje < 100`. Un error humano (poner 50% a toda una categoría con 15% de margen) vende a pérdida.
   - *Estándar:* advertencia en el panel admin (o bloqueo configurable) cuando una campaña deja productos bajo costo.

4. **Zonas horarias en plataforma multipaís (`GT` / `CL`):**
   - [V1__init_schema.sql](file:///d:/Programación/ecommerce/backend/src/main/resources/db/migration/V1__init_schema.sql#L343-L344) usa `TIMESTAMP` sin zona horaria comparado con `LocalDateTime.now()` del servidor. Si el backend corre en cloud (UTC), una campaña programada para las `00:00` en Chile o Guatemala arrancará 3 a 6 horas antes.
   - *Estándar:* almacenar `TIMESTAMPTZ` (UTC) y evaluar/mostrar en la zona horaria del país activo (`America/Guatemala`, `America/Santiago`).

---

### Recomendación pragmática (hoja de ruta)

Si buscas el mejor equilibrio entre **arquitectura profesional defendible ante reclutadores** y **no sobre-ingenierizar**:

- **Prioridad Alta (Quick Wins — corrige bugs de UX y redundancia real):**
  1. **Herencia visual en el árbol de categorías de `PromotionModalForm`** *(✅ Implementado en frontend, incluyendo poda en cliente antes de enviar)* + **poda de categorías redundantes en `PromocionService`** *(✅ Completado en backend — ver `Guia-Frontend-Poda-Jerarquica-Categorias-Promociones.md`)*.
  2. **Nota clara en la UI** explicando la política de resolución de conflictos (*"Si un producto entra en varias promociones vigentes, aplica automáticamente el mayor descuento"*) *(✅ Implementado en frontend)*.
- **Prioridad Media (v2 del motor de promociones):**
  3. **Exclusiones** (`EXCLUIR` productos específicos de una promo por categoría) y **`porcentaje_override` opcional** por producto/categoría dentro de la misma campaña *(⏳ Pendiente en backend)*.
  4. **Migración de vigencias a `TIMESTAMPTZ`** alineada al perfil de país (`GT`/`CL`) *(⏳ Pendiente en backend)*.

Con solo implementar los puntos 1 y 2 ya eliminas los problemas de redundancia y UX; y tener los puntos 3 y 4 documentados como evolución de arquitectura (o implementados en v2) demuestra criterio real de diseño de sistemas e-commerce.

---

## Parte 2 — Estrategias de descuentos más usadas en e-commerce 2026

No, no son las únicas — y es súper normal que meter overrides + exclusiones + herencias dentro de un solo modal se sienta poco intuitivo. En la industria e-commerce en 2026 existen **3 estrategias principales**, y cada plataforma elige la que mejor calza con su escala:

---

### 1. Precio de oferta directo en el producto *(WooCommerce, Tiendanube, Shopify básico)*
- **Cómo funciona:** en la ficha del propio producto pones `Precio normal` + `Precio oferta` (y fechas opcionales).
- **Ventaja:** es la más intuitiva del mundo cuando rebajas productos puntuales.
- **Límite:** se vuelve inmanejable en campañas masivas (*"20% en todo Audio este fin de semana"*), porque tendrías que editar 50 productos uno a uno y no puedes pausar la campaña con un clic.

### 2. Reglas de Promoción simples *(Shopify Discounts, MedusaJS — **la que tienes hoy**)*
- **Cómo funciona:** cada promoción tiene **1 solo descuento** y un alcance (categorías o productos).
- **Cómo resuelven el "Black Friday con porcentajes distintos" en Shopify:** **no** meten porcentajes variables dentro de una misma regla (justamente porque vuelve la UI confusa). En vez de eso, crean **reglas separadas y simples**:
  - `Black Friday - Notebooks (15%)`
  - `Black Friday - Audio (30%)`
  - `Black Friday - Smartphones (10%)`
- **Ventaja:** es la **más usada en e-commerce moderno** porque cada pantalla es simple, cualquier producto nuevo que agregues a *"Audio"* entra solo a la oferta, y prendes/apagas cada bloque con un clic.

### 3. Lista de Precios / Tabla de Campaña *(MercadoLibre, Falabella, VTEX, B2B)*
- **Cómo funciona:** creas una campaña con fechas (*"Black Friday 2026"*) y adentro ves una **tabla tipo Excel** con filas por producto: `Producto | Precio normal | % Desc. | Precio final | Margen`, editable fila por fila (e incluso cargable por CSV).
- **Ventaja:** es la más intuitiva para retail grande donde cada SKU tiene un margen distinto y quieres ver el precio final exacto antes de publicar.
- **Límite:** no aplica automáticamente a productos nuevos por categoría y requiere más desarrollo de UI.

---

### ¿Qué te conviene en JEPLabs para que sea profesional **e intuitivo**?

Tu base actual (**Estrategia 2 — estilo Shopify**) es justamente el estándar más común y limpio. Para que se sienta **100% intuitiva** sin complicarla con sub-reglas anidadas:

1. **Mantén la regla simple:** `1 promoción = 1 porcentaje` (si hay distintos porcentajes en Black Friday, se crean 2 o 3 promociones claras).
2. **Haz visible la herencia en el árbol de categorías + poda redundancias en backend:** así al marcar *"Computación"*, el admin ve de inmediato que *"Notebooks"* quedó incluida automáticamente (sin confusión ni filas duplicadas en SQL).
3. **Conecta la ficha del producto con sus promociones (UX):** en el listado/edición admin del producto, mostrar qué promociones vigentes le están aplicando (esto ya casi lo tienes con el precio tachado en `AdminProductsTable`).

Con solo eso tienes una implementación **limpia, intuitiva y fiel al patrón Shopify/MedusaJS**, sin sobre-ingenierizar el modal con overrides complejos. ¿Qué parte de todo esto es la que todavía te hace ruido?

---

## Parte 3 — Combinación complementaria de estrategias (1 + 2 vs. las 3)

Excelente pregunta. La respuesta corta es:

- **Combinar Estrategia 1 + Estrategia 2 (con exclusiones):** **NO es engorroso** si se diseña con **una sola fuente de verdad**, y de hecho es el punto dulce profesional que cubre ~95% de los casos reales.
- **Meter las 3 juntas (agregando Price Lists independientes tipo SAP/VTEX):** **sí es engorroso y sobre-ingeniería** salvo que manejes pricing B2B o miles de SKUs con precios fijos por cliente/canal.

---

### Por qué 1 + 2 (con exclusiones) es limpia y fácil si evitas la trampa clásica

**La trampa que NO hay que cometer:** agregar una columna `precio_oferta` aparte en la tabla `productos` mientras también existe `promociones`. Eso crea **dos fuentes de verdad** que compiten entre sí y genera bugs clásicos (*"¿por qué este producto tiene descuento si pausé todas las promociones?"*).

**Cómo se hace bien (arquitectura unificada en 3 piezas pequeñas):**

1. **Una sola fuente de verdad en BD (`promociones`) + Exclusiones:**
   - Agregar `promocion_productos_excluidos (promocion_id, producto_id)` (o una columna `tipo_regla: 'INCLUIR' | 'EXCLUIR'` en `promocion_productos`).
   - En `PromocionService` son ~15 líneas: si el producto está excluido de esa promoción, se salta aunque pertenezca a una categoría incluida.
   - En la UI del modal, la sección **"Excluir productos"** solo aparece si el admin eligió al menos una categoría (así no ensucia la pantalla cuando no hace falta).

2. **Herencia visual + poda en categorías:** *(✅ Implementado en frontend y backend — ver `Guia-Frontend-Poda-Jerarquica-Categorias-Promociones.md`)*
   - Al marcar *"Computación"*, sus subcategorías se muestran incluidas por herencia en la UI y el backend poda duplicados en `promocion_categorias`.

3. **Estrategia 1 como "atajo UX" desde la ficha del producto (sin duplicar tablas):** *(✅ Implementado en frontend en `AdminProductEditView`)*
   - En la edición de producto (`AdminProductEditView`), agregas un bloque **"Promociones y descuento"**:
     - Muestra qué promociones vigentes le aplican hoy (por categoría o directas) y cuál gana.
     - Permite crear un **"Descuento puntual para este producto"** (`%` + fechas) que por debajo crea una `Promocion` normal apuntando solo a ese `productoId`.
   - **Resultado:** el admin tiene la comodidad intuitiva de bajar el precio desde la ficha del producto, pero todo vive auditado en el mismo motor (`PromocionService`), con fechas, historial y control centralizado.

---

### ¿Y dónde entra la Estrategia 3 (descuento distinto por producto dentro de la misma campaña)?

En lugar de crear un tercer sistema separado de *Price Lists* (que obligaría a resolver conflictos entre 3 motores distintos en `GTQ` y `CLP`), si algún día lo necesitas se resuelve como una **extensión natural del mismo modelo**:
- Agregar `porcentaje_override NUMERIC(5,2) NULL` en `promocion_productos`.
- Si está `NULL`, hereda el `%` de la campaña; si tiene valor, usa ese `%` para ese SKU.
- En la UI, debajo de los chips seleccionados, cada producto elegido puede mostrar un input opcional de `%` junto a su `Precio normal → Precio final` calculado.

---

### Resumen comparativo

| Combinación | Esfuerzo | Complejidad UX / Mantención | Casos cubiertos |
| :--- | :---: | :---: | :--- |
| **Solo Estrategia 2 actual** | Ya hecho | Muy baja | Campañas simples con `%` fijo |
| **1 + 2 unificadas (herencia + exclusiones + atajo en producto)** | **Bajo–Medio** | **Baja (1 fuente de verdad)** | **~95% del retail real** (campañas, excepciones, ofertas puntuales) |
| **1 + 2 + override por SKU en la misma promo** | Medio | Media | ~99% (incluye Black Friday con `%` variable por SKU en 1 campaña) |
| **Las 3 como sistemas separados (con Price Lists B2B)** | Alto | Alta (conflictos entre 3 motores) | Enterprise B2B / marketplaces masivos |

**Veredicto:** Ir por **1 + 2 unificadas (herencia/poda + exclusiones + atajo en ficha del producto)** —y opcionalmente `porcentaje_override` si quieres descuentos variables dentro de una misma campaña— es la arquitectura más limpia, intuitiva y defendible en 2026 porque mantiene **un único motor de precios** y cubre todos los casos borde reales sin sobre-ingeniería.

---

## Parte 4 — Resumen de lo implementado en Frontend

Todo lo que era realizable 100% desde el frontend (usando los contratos actuales del backend sin modificar el servidor) ya quedó implementado y cubierto por pruebas automatizadas:

### 1. Selector de productos server-side, paginación y Dual-Pane (`PromotionModalForm`)
- **Archivo:** `frontend/src/features/promotions/components/PromotionModalForm/PromotionModalForm.tsx` y `PromotionModalForm.module.css`.
- **Problema resuelto:** el selector ya no usa `useProducts()` (que limitaba la carga a 100 productos en memoria), sino `useQuery` + `keepPreviousData` contra `productApi.getAdminPage({ nombre, page, size: 25, sort: 'nombre,asc' })` (`GET /api/productos/admin`).
- **UX implementada:**
  - Búsqueda server-side con debounce de `250ms` por nombre o SKU sobre todo el catálogo (incluyendo productos `DISPONIBLE`, `SIN_STOCK` y `OCULTO`).
  - Paginación (`Anterior / Siguiente` + contador de resultados totales).
  - **Layout Dual-Pane (Transfer List):** Fila 1 a ancho completo para **Categorías** y Fila 2 en 2 columnas (**Catálogo de productos** a la izquierda + **Productos específicos seleccionados** a la derecha con botón `×` para quitar cada ítem), además de formulario superior simétrico en grilla `2×2`.

### 2. Herencia visual de categorías, buscador y poda en cliente (`PromotionModalForm`)
- **Herencia visual:** al seleccionar una categoría padre, todas sus subcategorías descendientes (hasta nivel 5) se muestran marcadas y deshabilitadas con la etiqueta `Incluida por {NombrePadre}`.
- **Poda automática antes de enviar (`pruneRedundantCategoryIds`):** si se selecciona un padre después de haber marcado una hija (o al editar una campaña existente), el frontend elimina los IDs descendientes redundantes del payload enviado a `POST/PUT /api/promociones`.
- **Buscador rápido de categorías:** filtro instantáneo insensible a mayúsculas y tildes.
- **Herencia en el listado de productos:** los productos cuyo árbol de categorías ya está cubierto por alguna categoría marcada muestran la etiqueta `Incluido por categoría` para evitar selecciones redundantes, y el contador especifica explícitamente `Productos específicos (N)` con un hint contextual cuando hay categorías activas.

### 3. Vista previa de precio final, alerta de margen y nota de conflictos (`PromotionModalForm`)
- **Vista previa en tiempo real:** usando `precioVenta` de `GET /api/productos/admin` y `moneda.decimales` de `useConfig()`, cada producto muestra `precioVenta → precioConDescuento` (respetando `GTQ` 2 decimales y `CLP` 0 decimales).
- **Alerta de margen (`⚠ Bajo costo`):** cuando el descuento ingresado deja `precioConDescuento < precioCosto`, se muestra una advertencia visual inmediata junto al producto.
- **Regla de conflicto visible:** nota informativa en el modal explicando que, ante múltiples promociones vigentes sobre un mismo producto, aplica automáticamente el mayor descuento.

### 4. Atajo UX desde la ficha de producto (`AdminProductEditView`)
- **Archivo:** `frontend/src/features/admin/components/AdminProductEditView/AdminProductEditView.tsx` y `AdminProductEditView.module.css`.
- **Tarjeta "Promociones de este producto":** muestra si el producto tiene una promoción vigente (porcentaje, nombre de campaña y precio promocional) o estado sin promociones.
- **Botón `+ Crear descuento`:** reutiliza `PromotionModalForm` mediante la prop `initialProduct`, precargando el nombre sugerido (`Oferta - {nombre}`) y el producto ya seleccionado. Al guardar, crea la promoción vía `promotionApi.crearAdmin`, invalida las cachés de `promotions` y `products` en TanStack Query y refresca el producto en pantalla.
- **Acceso directo `Ver promociones`:** navega a `/admin/promociones`.

### 5. Cobertura de pruebas unitarias
- **`AdminPromotionsView.test.tsx`:** valida paginación server-side del modal, persistencia/remoción en el panel de seleccionados, herencia visual y poda de categorías hijas, buscador de categorías y alerta `⚠ Bajo costo`.
- **`AdminProductEditView.test.tsx`:** valida la tarjeta de promociones del producto y el flujo completo de creación de descuento puntual precargado desde la ficha de edición.

### 6. Estado de puntos dependientes del equipo Backend (para v2)
- ~~**Poda jerárquica en `PromocionService`:**~~ ✅ **Completado en backend** (`podarCategoriasRedundantes` en creación y actualización; detalle en [Guia-Frontend-Poda-Jerarquica-Categorias-Promociones.md](./Guia-Frontend-Poda-Jerarquica-Categorias-Promociones.md)).
- **Exclusiones (`EXCLUIR`):** soporte en BD y `PromocionService` para excluir productos específicos dentro de una promoción aplicada a una categoría completa.
- **Descuento variable dentro de una campaña (`porcentaje_override`):** columna opcional en `promocion_productos` / `promocion_categorias`.
- **Vigencias con zona horaria (`TIMESTAMPTZ`):** alinear `fecha_inicio`/`fecha_fin` al perfil de país (`America/Guatemala`, `America/Santiago`) en despliegues cloud UTC.
- **Datos de seed (`precio_costo`):** ajustar `precio_costo < precio_venta` en los datos de desarrollo para que la alerta `⚠ Bajo costo` solo se active en descuentos que realmente erosionen el margen.

