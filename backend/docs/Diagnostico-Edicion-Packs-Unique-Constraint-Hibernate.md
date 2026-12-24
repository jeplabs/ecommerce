# Diagnóstico: Error de Integridad al Editar un Pack Promocional (`PUT /api/packs/{id}`)

## 1. Síntoma

Al editar un pack promocional existente desde el panel de administración (`PUT /api/packs/{id}`) conservando al menos uno de los productos que ya formaban parte del pack (por ejemplo, para ajustar fechas de vigencia, nombre, descuento o cantidades), el backend rechaza la solicitud con un error de integridad de datos traducido por `GestorDeErrores` como:

> *"No se puede completar la operación porque el registro está vinculado a otros datos."*

---

## 2. Pasos para reproducir

1. Crear un pack promocional (`POST /api/packs`) con dos o más productos (ej. `productoId: 1` y `productoId: 2`).
2. Abrir la edición del pack y modificar cualquier campo de cabecera (ej. `fechaInicio` o `valorDescuento`) manteniendo los mismos productos en `items`.
3. Enviar `PUT /api/packs/{id}`.
4. PostgreSQL rechaza el `flush` por violación de clave única en `pack_promocion_items (pack_id, producto_id)` y el endpoint devuelve error en lugar de `200 OK`.

---

## 3. Causa raíz

En `PackPromocionService.actualizar(Long id, DatosActualizarPackPromocion datos)` (`backend/src/main/java/com/jeplabs/ecommerce/domain/pack/PackPromocionService.java`, líneas 127–139):

```java
@Transactional
public DatosRespuestaPackPromocion actualizar(Long id, DatosActualizarPackPromocion datos) {
    LocalDateTime ahora = ahoraActual();
    PackPromocion pack = buscarPackEntidad(id);
    validarCabecera(datos.tipoDescuento(), datos.valorDescuento(), datos.moneda(), datos.fechaInicio(), datos.fechaFin());
    Map<Long, Producto> productosPorId = validarYCargarProductos(datos.items());

    pack.actualizarCabecera(datos, ahora);
    List<PackPromocionItem> items = construirItemsEntidad(pack, datos.items(), productosPorId);
    pack.reemplazarItems(items);
    validarMontoDescuentoContraCombo(pack);

    return mapearRespuesta(pack, ahora);
}
```

1. `pack.reemplazarItems(items)` limpia la colección `OneToMany` (con `orphanRemoval = true`) y agrega inmediatamente instancias nuevas de `PackPromocionItem` que reutilizan el mismo par `(pack_id, producto_id)`.
2. En el `flush` de fin de transacción, **Hibernate ejecuta las sentencias `INSERT` antes que las sentencias `DELETE`** (orden estándar de la `ActionQueue` de Hibernate).
3. PostgreSQL evalúa la restricción `UNIQUE (pack_id, producto_id)` sobre `pack_promocion_items` antes de borrar los registros huérfanos, lanzando `DataIntegrityViolationException`.
4. `GestorDeErrores` captura `DataIntegrityViolationException` y devuelve el mensaje genérico de registro vinculado a otros datos.

---

## 4. Soluciones recomendadas

### Opción A — Reconciliar ítems en sitio (Recomendada)
En lugar de destruir y recrear toda la colección en cada `PUT`, actualizar en sitio la colección `pack.getItems()`:
- **Eliminar** solo los `PackPromocionItem` cuyo `producto.id` ya no viene en el payload.
- **Actualizar** `cantidadRequerida` en los ítems existentes cuyo `producto.id` se mantiene.
- **Insertar** únicamente los `producto.id` nuevos.

**Ventajas:** evita `DELETE` + `INSERT` innecesarios, preserva los IDs primarios de `pack_promocion_items` y no depende del orden de `flush` de Hibernate.

### Opción B — `flush()` intermedio tras limpiar la colección (Fix rápido)
Si se prefiere conservar `reemplazarItems`:

```java
pack.getItems().clear();
packRepositorio.flush();
List<PackPromocionItem> items = construirItemsEntidad(pack, datos.items(), productosPorId);
pack.reemplazarItems(items);
```

Esto fuerza a Hibernate a emitir los `DELETE` en PostgreSQL antes de los `INSERT` dentro de la misma transacción.

---

## 5. Criterio de verificación

Agregar un test de integración / servicio (`PackPromocionServiceTest` o `@DataJpaTest`) que:
1. Cree y persista (`saveAndFlush`) un `PackPromocion` con 2 productos.
2. Ejecute `actualizar(id, ...)` cambiando `fechaInicio`, `valorDescuento` y la `cantidadRequerida` de uno de los mismos productos, y haga `flush()`.
3. Verifique que la actualización finaliza con `200 OK`, sin `DataIntegrityViolationException`, y que los ítems y totales recalculados coincidan con lo esperado.
