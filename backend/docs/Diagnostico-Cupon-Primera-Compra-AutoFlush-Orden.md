# Diagnóstico: Rechazo de Cupón «Solo Primera Compra» al Confirmar la Primera Orden (`POST /api/ordenes`)

## 1. Síntoma

Un usuario nuevo sin órdenes previas puede aplicar correctamente un cupón (o regla automática) con `soloPrimeraCompra = true` en el carrito (`POST /api/carrito/cupon`) y ver el descuento calculado en `GET /api/carrito` y `GET /api/carrito/preview-checkout`.

Sin embargo, al confirmar la compra (`POST /api/ordenes`), el backend rechaza la creación de la orden devolviendo:

> *"Este beneficio es exclusivo para tu primera compra"*

---

## 2. Pasos para reproducir

1. Registrar una cuenta de cliente nueva (`ROLE_CUSTOMER`) sin órdenes en la tabla `ordenes`.
2. Crear un cupón activo con `soloPrimeraCompra = true` (ej. `BIENVENIDO10`).
3. Agregar productos al carrito y aplicar el cupón (`POST /api/carrito/cupon`) → responde `200 OK` con el descuento aplicado.
4. Avanzar a `/checkout` y confirmar el pedido (`POST /api/ordenes`) → el backend rechaza la orden indicando que el beneficio es exclusivo para la primera compra.

---

## 3. Causa raíz

En `OrdenService.crearOrden(...)` (`backend/src/main/java/com/jeplabs/ecommerce/domain/orden/OrdenService.java`, líneas 236–258):

1. En la **línea 236**, se persiste la nueva entidad `Orden` en estado `PENDIENTE` **antes** de evaluar el motor de promociones:
   ```java
   ordenRepositorio.save(orden);
   ```
2. En la **línea 257**, se invoca `motorPromociones.evaluarPipeline(carrito, usuario, datos.metodoPagoCodigo(), true, false)`.
3. Internamente, `CuponService` (`backend/src/main/java/com/jeplabs/ecommerce/domain/cupon/CuponService.java`, línea 468) valida la elegibilidad de primera compra ejecutando:
   ```java
   if (cupon.isSoloPrimeraCompra() && ordenRepositorio.tieneOrdenesEfectivasOPendientes(usuario.getId())) {
       return "Este beneficio es exclusivo para tu primera compra";
   }
   ```
4. La consulta JPQL `OrdenRepository.tieneOrdenesEfectivasOPendientes` (`backend/src/main/java/com/jeplabs/ecommerce/domain/orden/OrdenRepository.java`, líneas 31–39):
   ```sql
   SELECT COUNT(o) > 0 FROM Orden o
   WHERE o.usuario.id = :usuarioId
     AND o.estado NOT IN (EstadoOrden.CANCELADA, EstadoOrden.REEMBOLSADO)
   ```
   dispara el **auto-flush** de Hibernate sobre la tabla `ordenes` antes de ejecutar el `SELECT`. Como la `orden` recién creada en la línea 236 ya está en estado `PENDIENTE` en la misma transacción, **la consulta cuenta la propia orden en curso** como una compra previa y rechaza el cupón.

---

## 4. Soluciones recomendadas

### Opción A — Evaluar el pipeline de promociones antes de persistir `Orden` (Recomendada)
Mover la validación de productos y la llamada a `motorPromociones.evaluarPipeline(...)` **antes** de ejecutar `ordenRepositorio.save(orden)`:

1. Validar productos frescos y stock.
2. Ejecutar `motorPromociones.evaluarPipeline(...)` (en este punto la nueva orden aún no existe en el contexto de persistencia ni en BD).
3. Instanciar y guardar `orden` (`ordenRepositorio.save(orden)`), registrar la redención (`cuponService.registrarRedencionEnOrden(...)`), adjuntar los `OrdenItem` y actualizar totales.

**Ventajas:** mantiene la semántica limpia (no se persiste una orden vacía antes de validar las reglas de negocio y promociones) y evita un `INSERT` + rollback innecesario cuando falla stock o cupón.

### Opción B — Excluir el ID de la orden actual en `tieneOrdenesEfectivasOPendientes`
Si por diseño se requiere mantener `ordenRepositorio.save(orden)` antes del pipeline, propagar el `ordenIdExcluido` (opcional) hacia `evaluarPipeline` → `CuponService` → `OrdenRepository` para filtrar `AND (:ordenIdExcluido IS NULL OR o.id <> :ordenIdExcluido)`.

---

## 5. Criterio de verificación

Agregar un test de integración (`OrdenServiceTest` / `@SpringBootTest`) que:
1. Cree un usuario nuevo sin órdenes y un cupón con `soloPrimeraCompra = true`.
2. Aplique el cupón al carrito y ejecute `POST /api/ordenes` (primera compra).
3. Verifique que la primera orden se crea con `201 Created` y registra correctamente `cuponCodigo`, `descuentoCarrito` y la redención en `cupon_redenciones`.
4. Intente aplicar o crear una **segunda orden** con el mismo usuario y cupón, verificando que recién en la segunda compra se rechaza con `"Este beneficio es exclusivo para tu primera compra"`.
