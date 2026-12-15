# Guía para el Equipo de Frontend: Poda Jerárquica de Categorías Redundantes en Promociones

> **Objetivo:** Documentar el problema de redundancia jerárquica detectado en pruebas de API sobre `promocion_categorias`, la evidencia reproducida en Swagger UI, la solución implementada en el backend (`PromocionService`) y las recomendaciones de integración para el equipo de Frontend.

---

## 1. Resumen del Problema Inicial Detectado y Prueba Realizada

### 1.1. Contexto
En el modelo de promociones de **JEPLabs E-Commerce**, cuando una campaña se asocia a una categoría padre (por ejemplo, `1 = Computación`), el motor de resolución de precios (`PromocionService`) hereda automáticamente el descuento hacia todas sus subcategorías descendientes (hasta 5 niveles de profundidad).

Aunque el formulario administrativo del frontend (`PromotionModalForm.tsx`) ya aplicaba herencia visual y poda en el navegador (`pruneRedundantCategoryIds`) antes de enviar el formulario, **el backend únicamente filtraba IDs idénticos (`distinct()`) sin evaluar relaciones ancestro-descendiente**.

### 1.2. Prueba Reproducida en Swagger UI
Se ejecutó directamente desde Swagger UI la siguiente petición `POST /api/promociones` enviando tanto la categoría padre (`1 = Computación`) como su subcategoría hija (`7 = Laptops y portátiles`):

```json
{
  "nombre": "Test Poda Backend",
  "descripcion": "Prueba de redundancia padre + hija",
  "porcentajeDescuento": 10,
  "fechaInicio": "2026-12-01T00:00:00",
  "fechaFin": "2026-12-31T23:59:59",
  "activo": false,
  "productoIds": [],
  "categoriaIds": [1, 7]
}
```

**Resultado observado antes de la corrección:**
- En la tabla PostgreSQL `promocion_categorias` se insertaron **2 filas** (`categoria_id = 1` y `categoria_id = 7`).
- Si bien en lectura el cálculo del precio no duplicaba el porcentaje (por el uso de `Set<Long>` al expandir el árbol), persistir descendientes redundantes generaba **riesgos operativos y de integridad**:
  1. **Anomalía al editar vía API:** retirar la categoría padre `1` sin retirar explícitamente `7` dejaba a la subcategoría `7` activa con descuento cuando la intención era quitar toda la rama.
  2. **Anomalía al reorganizar el árbol de categorías:** si posteriormente la subcategoría `7` se movía bajo otra categoría raíz en `CategoriaService`, conservaba una asignación directa que ya no correspondía al alcance original.

---

## 2. Implementación Efectuada en el Backend

Se implementó **poda jerárquica server-side (defensa en profundidad)** en `PromocionService` tanto para la **creación** (`POST /api/promociones`) como para la **actualización** (`PUT /api/promociones/{id}`).

### 2.1. Flujo de Validación y Poda en `PromocionService`
1. **Sanitización inicial (`sanitizarIds`)**: Elimina valores `null` e IDs duplicados exactos (ej. `[1, 1]` -> `[1]`).
2. **Validación estricta de existencia (`obtenerCategorias`)**: Verifica en base de datos que **todos** los `categoriaIds` enviados existan **antes** de podar. Si se envía un ID inexistente junto con un padre válido (ej. `[1, 99999]`), el backend rechaza la petición con `400 Bad Request` (`"Una o más categorías indicadas no existen"`).
3. **Poda jerárquica ascendente (`podarCategoriasRedundantes`)**:
   - Para cada categoría seleccionada, recorre su cadena de ancestros (`categoria.getParent()`) hacia la raíz (soportando los 5 niveles de profundidad del catálogo y con guarda anticiclos `Set<Long> visitados`).
   - Si **cualquier ancestro** (padre directo, abuelo, bisabuelo, etc.) forma parte del conjunto de categorías enviadas en la misma promoción, la categoría descendiente se descarta antes de persistir.
   - Solo se guardan en `promocion_categorias` las **raíces mínimas del alcance**.

### 2.2. Resultado Actual para la Misma Prueba
Al enviar `"categoriaIds": [1, 7]` a `POST /api/promociones` o `PUT /api/promociones/{id}`:
- En `promocion_categorias` se persiste **únicamente 1 fila** (`categoria_id = 1`).
- La respuesta HTTP (`201 Created` / `200 OK`) devuelve en `categorias` únicamente la categoría raíz efectiva:

```json
{
  "id": 15,
  "nombre": "Test Poda Backend",
  "porcentajeDescuento": 10.00,
  "categorias": [
    {
      "id": 1,
      "nombre": "Computación",
      "slug": "computacion"
    }
  ],
  "productos": []
}
```

### 2.3. Comportamiento de `productoIds` Específicos
- **`productoIds` NO se poda automáticamente** aunque el producto pertenezca actualmente a una de las categorías seleccionadas:
  1. En la regla de desempate entre campañas con igual porcentaje, la asignación directa por producto tiene prioridad sobre la asignación por categoría.
  2. Si el producto cambia de categoría en el futuro, se respeta la selección explícita que hizo el administrador sobre ese SKU.

### 2.4. Script SQL Opcional para Limpiar Datos Previos en Entornos Locales
Si en alguna base de datos local quedaron filas redundantes creadas durante pruebas anteriores a este cambio, pueden limpiarse con:

```sql
WITH RECURSIVE ancestros AS (
    SELECT pc.promocion_id, pc.categoria_id AS origen_id, c.parent_id
    FROM promocion_categorias pc
    JOIN categorias c ON c.id = pc.categoria_id
    WHERE c.parent_id IS NOT NULL
    UNION ALL
    SELECT a.promocion_id, a.origen_id, c.parent_id
    FROM ancestros a
    JOIN categorias c ON c.id = a.parent_id
    WHERE c.parent_id IS NOT NULL
)
DELETE FROM promocion_categorias pc
USING ancestros a
JOIN promocion_categorias pc_ancestro
  ON pc_ancestro.promocion_id = a.promocion_id
 AND pc_ancestro.categoria_id = a.parent_id
WHERE pc.promocion_id = a.promocion_id
  AND pc.categoria_id = a.origen_id;
```

---

## 3. Recomendaciones para el Equipo de Frontend

1. **Mantener la herencia visual y poda en `PromotionModalForm.tsx`**:
   - **No eliminar** la lógica visual de subcategorías deshabilitadas (`Incluida por {NombrePadre}`) ni `pruneRedundantCategoryIds` en el cliente: siguen siendo esenciales para que el usuario entienda en tiempo real qué ramas están cubiertas antes de guardar.
   - Ahora frontend y backend operan alineados bajo la misma regla de negocio: el frontend previene la selección redundante en UX y el backend garantiza la invariante en persistencia.
2. **Usar siempre la respuesta del servidor como fuente de verdad post-mutación**:
   - Tras `POST /api/promociones` o `PUT /api/promociones/{id}`, invalidar `queryKeys.promotions` (como ya hace el flujo actual) o hidratar el estado con `response.categorias`, ya que el arreglo devuelto refleja exactamente las categorías raíz persistidas tras la poda.
3. **Actualizar estado en documentación de diagnóstico de Frontend**:
   - En `frontend/docs/proposals/diagnostico-arquitectura-promociones-y-descuentos-2026.md` (secciones *Parte 1 — Punto 1* y *Parte 4 — Punto 6*), el ítem **"Poda jerárquica en `PromocionService`"** puede marcarse como **completado en backend**.
