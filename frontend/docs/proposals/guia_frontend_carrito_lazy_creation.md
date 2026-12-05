# Guía de Adaptación Frontend: Carrito Vacío Virtual (Creación Perezosa) [IMPLEMENTADO]

## Contexto del Cambio en Backend

A partir del ajuste en el backend (`CarritoService.verOCrearCarrito`), cuando un usuario autenticado **no tiene un carrito `ACTIVO` en base de datos**, el endpoint `GET /api/carrito` **ya no inserta filas vacías** en la tabla `carritos`. En su lugar retorna un carrito vacío virtual:

```json
{
  "id": null,
  "estado": "ACTIVO",
  "expiraAt": null,
  "items": [],
  "total": 0,
  "totalItems": 0,
  "expiracion": {
    "expiraAt": null,
    "segundosRestantes": 0,
    "ttlTotalSegundos": 1800,
    "avisoSegundosAntes": 600,
    "carritoAnteriorExpirado": false
  }
}
```

- Cuando el usuario agrega su primer producto (`POST /api/carrito/items`) o restaura un carrito anterior (`POST /api/carrito/restaurar`), el backend crea el registro real y devuelve un `id` numérico positivo y `expiraAt` real.
- **Motivo de este ajuste en frontend**: actualmente `cartApiSchema` exige `id: positiveIntSchema` (entero `> 0`), por lo que recibir `id: null` provocaría un error de validación Zod al iniciar sesión sin productos en el carrito.

---

## Cambios Requeridos en `/frontend`

### 1. Permitir `id` nulo/opcional en el schema Zod de la API

**Archivo**: `frontend/src/features/cart/types/schemas/api.ts` (línea 45–53)

```diff
 /** {@code DatosRespuestaCarrito}. */
 export const cartApiSchema = z.object({
-    id: positiveIntSchema,
+    id: positiveIntSchema.nullable().optional(),
     estado: cartStatusSchema,
     expiraAt: localDateTimeSchema.nullable().optional(),
     items: z.array(cartItemApiSchema).default([]),
     total: moneySchema,
     totalItems: z.number().int().nonnegative(),
     expiracion: cartExpirationSchema.optional(),
 });
```

---

### 2. Actualizar el tipo `CartSummaryView`

**Archivo**: `frontend/src/features/cart/types/types.ts` (línea 47–53)

```diff
 export type CartSummaryView = {
-    id: number;
+    id: number | null;
     total: number;
     totalItems: number;
     items: CartLineView[];
     expiraAt?: string | null;
 };
```

---

### 3. Normalizar `id` en el mapper del resumen

**Archivo**: `frontend/src/features/cart/hooks/mappers.ts` (línea 21–29)

```diff
 export function mapCartApiToSummary(cart: CartApi): CartSummaryView {
     return {
-        id: cart.id,
+        id: cart.id ?? null,
         total: cart.total,
         totalItems: cart.totalItems,
         expiraAt: cart.expiraAt ?? null,
         items: cart.items.map((item) => mapCartItemApiToLineView(item)),
     };
 }
```

---

### 4. Evitar `setInterval` innecesario en carritos vacíos (`useCartLogic.ts`)

**Archivo**: `frontend/src/features/cart/hooks/useCartLogic.ts`

#### 4.1. En `applyCartData` (líneas 47–60)
Solo calcular `deadlineMsRef` cuando el carrito tiene ítems y `segundosRestantes > 0`:

```diff
     const applyCartData = useCallback((data: CartApi, catalogProducts: ProductApi[]) => {
-        setItems(mapCartApiToUiItems(data, catalogProducts));
+        const mappedItems = mapCartApiToUiItems(data, catalogProducts);
+        setItems(mappedItems);
         setError(null);
 
         if (data.expiracion) {
             setExpiracion(data.expiracion);
-            deadlineMsRef.current = performance.now() + data.expiracion.segundosRestantes * 1000;
-            setSegundosRestantes(data.expiracion.segundosRestantes);
+            if (mappedItems.length > 0 && data.expiracion.segundosRestantes > 0) {
+                deadlineMsRef.current = performance.now() + data.expiracion.segundosRestantes * 1000;
+                setSegundosRestantes(data.expiracion.segundosRestantes);
+            } else {
+                deadlineMsRef.current = null;
+                setSegundosRestantes(0);
+            }
 
             if (data.expiracion.carritoAnteriorExpirado) {
                 setShowExpiredModal(true);
             }
         }
     }, []);
```

#### 4.2. En el `useEffect` del temporizador (líneas 97–119)
No arrancar el intervalo de 1 segundo si el carrito está vacío:

```diff
     // Reloj/Temporizador monótono de cuenta regresiva basado en performance.now()
     useEffect(() => {
-        if (deadlineMsRef.current === null || segundosRestantes === null || segundosRestantes <= 0) {
+        if (
+            items.length === 0 ||
+            deadlineMsRef.current === null ||
+            segundosRestantes === null ||
+            segundosRestantes <= 0
+        ) {
             return;
         }
```

---

### 5. Prueba Unitaria Recomendada (`cartApi.test.ts`)

**Archivo**: `frontend/src/features/cart/api/cartApi.test.ts`

Agregar un caso verificando que `cartApi.getCart()` (y `cartApiSchema`) aceptan correctamente un carrito vacío virtual con `id: null`:

```ts
it('acepta carrito vacío virtual con id null devuelto por creación perezosa', async () => {
    server.use(
        http.get(`${API_URL}/api/carrito`, () =>
            HttpResponse.json({
                id: null,
                estado: 'ACTIVO',
                expiraAt: null,
                items: [],
                total: 0,
                totalItems: 0,
                expiracion: {
                    expiraAt: null,
                    segundosRestantes: 0,
                    ttlTotalSegundos: 1800,
                    avisoSegundosAntes: 600,
                    carritoAnteriorExpirado: false,
                },
            })
        )
    );

    const cart = await cartApi.getCart();

    expect(cart.id).toBeNull();
    expect(cart.items).toEqual([]);
    expect(cart.totalItems).toBe(0);
    expect(cart.expiracion?.carritoAnteriorExpirado).toBe(false);
});
```

---

## Verificación después de aplicar los cambios en `/frontend`

1. Ejecutar pruebas unitarias del módulo de carrito y chequeo de tipos:
   ```powershell
   cd frontend
   pnpm run typecheck
   pnpm test -- --run src/features/cart
   ```
2. Prueba manual en navegador:
   - Iniciar sesión con un usuario sin productos → verificar en la pestaña Network que `GET /api/carrito` responde `200 OK` con `id: null` y no aparece ningún error de Zod ni modal de expiración.
   - Cambiar de pestaña y regresar (`visibilitychange`) → no se crean filas nuevas en la tabla `carritos` de PostgreSQL.
   - Agregar 1 producto → `POST /api/carrito/items` devuelve un `id` numérico real y el temporizador funciona normalmente.
