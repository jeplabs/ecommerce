# Guía Operativa y Técnica: Gestión de Sinónimos y Lematización del Buscador de Catálogo

> **Alcance**: Módulo de búsqueda multicampo en `/backend` ([ProductoBuscador.java](../src/main/java/com/jeplabs/ecommerce/domain/producto/ProductoBuscador.java), [BusquedaSinonimoService.java](../src/main/java/com/jeplabs/ecommerce/domain/producto/BusquedaSinonimoService.java), [BusquedaSinonimoController.java](../src/main/java/com/jeplabs/ecommerce/controller/BusquedaSinonimoController.java)).  
> **Objetivo**: Explicar cómo definir y mantener grupos de sinónimos (`nombre_grupo` y `terminos`) a medida que evoluciona el catálogo, y aclarar el rol real de `INVARIABLES_PLURAL` dentro del lematizador.

---

## 1. ¿Cómo funciona la gestión dinámica de sinónimos?

Los grupos de sinónimos se almacenan en la tabla `busqueda_sinonimos` de PostgreSQL (semilla base en [V2__seed_initial_data.sql](../src/main/resources/db/migration/V2__seed_initial_data.sql)) y se cargan en una caché inmutable en RAM (`volatile`, TTL de 5 minutos) dentro de `BusquedaSinonimoService`.

- **Actualización en caliente**: Cualquier operación realizada vía la API administrativa `/api/admin/busqueda/sinonimos` (`POST`, `PUT`, `PATCH /{id}/estado`, `DELETE`) invalida la caché de inmediato, por lo que los cambios aplican **sin reiniciar ni redesplegar el servidor**.
- **Si editas directamente en PostgreSQL**: El cambio se reflejará automáticamente al vencer el TTL de 5 minutos de la caché (o de inmediato tras reiniciar).

---

## 2. Cómo determinar `nombre_grupo`

`nombre_grupo` es únicamente una **etiqueta administrativa única** para identificar, ordenar y mantener cada fila en la base de datos o en el panel `/admin`.

- **No participa en la búsqueda**: El buscador solo indexa los elementos dentro de `terminos`.
- **Convención recomendada**:
  - Sustantivo corto, descriptivo, en minúsculas y único (case-insensitive), entre `2` y `100` caracteres.
  - Ejemplos actuales: `laptops`, `monitores`, `audifonos`, `altavoces`, `ratones`, `smartphones`, `consolas`.
  - Ejemplos para futuros rubros: `impresoras`, `mochilas`, `smartwatches`, `chaquetas`, `bicicletas`.

---

## 3. Cómo determinar los `terminos` de un grupo

Los términos se diseñan cruzando **3 fuentes de vocabulario**:
1. **Títulos y categorías reales del catálogo**: Cómo están escritos los productos en BD (ej. `"Notebook Dell..."`, `"All-In-One..."`, `"Altavoces"`).
2. **Equivalencias Español ↔ Inglés técnico y siglas**: `raton` ↔ `mouse`, `teclado` ↔ `keyboard`, `pantalla` ↔ `monitor`, `grafica` ↔ `gpu`, `procesador` ↔ `cpu`.
3. **Modismos regionales (Guatemala `gt` ↔ Chile `cl`)**:
   - `bocina` (GT) ↔ `parlante` (CL) ↔ `altavoz` (catálogo)
   - `celular` (GT) ↔ `celu` (CL) ↔ `smartphone` / `movil`
   - `usb` (GT) ↔ `pendrive` (CL)

### Reglas técnicas que aplica automáticamente el backend

1. **Simetría automática (todos contra todos)**:
   - Un grupo `["impresora", "printer", "multifuncional"]` relaciona automáticamente cada palabra con las otras dos en todas las direcciones. No hace falta duplicar pares ni crear filas inversas.
2. **Escribe siempre en singular (sin preocuparte por tildes ni mayúsculas)**:
   - Al guardar, `BusquedaSinonimoService` elimina tildes/`ñ` y convierte a minúsculas (`"Ratón"` → `"raton"`, `"Portátil"` → `"portatil"`).
   - `ProductoBuscador.reducirPlural()` ya normaliza plurales regulares (`ratones` → `raton`, `monitores` → `monitor`, `altavoces` → `altavoz`, `impresoras` → `impresora`). No incluyas singular y plural del mismo término en el grupo.
3. **Usa palabras individuales (sin frases con espacios)**:
   - `normalizarTerminoSinonimo()` elimina espacios y símbolos (`"smart tv"` → `"smarttv"`, `"wi-fi"` → `"wifi"`).
   - Eso sirve para palabras compuestas cortas (`smarttv`, `minipc`), pero **no** ingreses frases largas con espacios como `"disco duro externo"` (se concatenaría en `"discoduroexterno"` y no coincidiría con las palabras sueltas). Las búsquedas multi-palabra ya se resuelven automáticamente con lógica **AND** token por token.
4. **Restricciones de validación**:
   - Mínimo **2 términos alfanuméricos distintos** de al menos **2 caracteres** cada uno.
   - Máximo `500` caracteres en total al serializar la lista separada por comas.

### Buenas prácticas de negocio: qué agrupar y qué evitar

| ✅ Sí conviene agrupar | ❌ Mejor evitar |
|---|---|
| Sinónimos directos, traducciones ES/EN, siglas y regionalismos `gt`/`cl`. | **Palabras ambiguas o demasiado genéricas** (ej. unir `fuente` con `cargador`, o mezclar `ram`/`memoria` con `usb`/`pendrive`). |
| Ejemplo oficina: `impresoras` → `["impresora", "printer", "multifuncional"]`. | **Frases con espacios** (ej. `"disco duro externo"`). |
| Ejemplo accesorios: `mochilas` → `["mochila", "morral", "maletin", "backpack"]`. | **Productos complementarios distintos** (ej. unir `celular` con `funda` provocaría que buscar `"celular"` devuelva fundas). |
| Ejemplo vestuario: `chaquetas` → `["chaqueta", "chumpa", "casaca", "campera", "jacket"]`. | **Marcas competidoras** en el mismo grupo (ej. `samsung` con `iphone`). |

> **Cómo descubrir nuevos sinónimos en producción**: Revisa periódicamente las búsquedas que devuelven **0 resultados** y los términos que usan los clientes de Guatemala y Chile en soporte o WhatsApp.

### Ejemplo rápido vía API (`ROLE_ADMIN`)

```http
POST /api/admin/busqueda/sinonimos
Authorization: Bearer <token_admin>
Content-Type: application/json

{
  "nombreGrupo": "impresoras",
  "terminos": ["impresora", "printer", "multifuncional"],
  "activo": true
}
```

---

## 4. ¿Qué es `INVARIABLES_PLURAL` y qué debe ir dentro de él?

En `ProductoBuscador.java` existe la constante:

```java
private static final Set<String> INVARIABLES_PLURAL = Set.of(
        "asus", "bios", "bus", "dos", "focus", "freedos", "ios", "ips",
        "macos", "nas", "plus", "stylus", "tws", "victus", "windows"
);
```

### Lo que **NO** es
- **No es una lista blanca de marcas ni de líneas de productos.**
- Marcas como `Dell`, `Nvidia`, `HP`, `Lenovo`, `Kingston`, `Logitech`, `iPhone`, `ZBook` o `IdeaCentre` **no necesitan aparecer ahí**: el buscador las encuentra directamente desde `sku`, `nombre`, `categorias`, valores de `specs` y `descripcion`.

### Lo que **SÍ** es
- Es únicamente una **lista de excepciones gramaticales** para `reducirPlural(String token)`.
- Su único propósito es evitar que el lematizador recorte la letra `s` final de una palabra que **termina en `s` pero no es un plural** (por ejemplo, evitar que `bios` se reduzca a `bio`, `macos` a `maco` o `freedos` a `freedo`).
- **¿Por qué `Dell` o `Nvidia` no están en el `Set`?** Porque no terminan en `s` (`dell` termina en `l`, `nvidia` en `a`); `reducirPlural()` nunca las toca.
- **¿Por qué varias entradas como `asus`, `victus` o `ips` tampoco fallarían si no estuvieran?**
  1. `reducirPlural()` ya excluye automáticamente tokens de **menos de 4 letras** (`ips`, `tws`, `ios`, `dos`, `nas`, `bus`), tokens con **dígitos** (`rtx4050`, `ps5`, `16gb`) y palabras terminadas en **`-ss`, `-us`, `-is`, `-ws`** (`asus`, `victus`, `stylus`, `focus`, `plus`, `windows`).
  2. Además, el motor siempre indexa y busca **tanto la palabra exacta original (`palabrasExactas`) como la reducida (`palabrasSingular`)**. Por eso, si mañana agregas marcas nuevas terminadas en `s` (ej. `Philips`, `Beats`, `Adidas`), buscar `"philips"` hará **match exacto inmediato** sin necesidad de modificar `ProductoBuscador.java`.

### Regla para saber cuándo agregar una palabra a `INVARIABLES_PLURAL`

Solo tiene sentido añadir una palabra si cumple las **3 condiciones simultáneamente**:
1. Tiene **4 o más letras** y termina en `s` (sin terminar en `-ss`, `-us`, `-is`, `-ws`, que ya están protegidas).
2. **No es un plural** (ej. `bios`, `macos`, `freedos`, `lunes`, `martes`, `viernes`, `paraguas`).
3. Al quitarle la `s` podría **colisionar por accidente con otra palabra real distinta** (ej. `bios` → `bio`).

En la práctica, **nunca debes mantener marcas ni modelos en `INVARIABLES_PLURAL`**; es una tabla gramatical estable que casi nunca requiere cambios aunque el catálogo cambie de rubro por completo.
