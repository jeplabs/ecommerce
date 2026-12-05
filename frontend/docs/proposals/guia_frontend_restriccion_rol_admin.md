# Guía para Equipo Frontend: Restricción de Carrito, Favoritos y Compra para `ROLE_ADMIN` [IMPLEMENTADO]

## 1. Resumen del Problema Encontrado

Aunque el enrutador (`AppRouter.tsx`) y la barra superior (`Navbar.tsx`) ya bloquean las rutas `/cart`, `/checkout/**` y `/profile/*` para `ROLE_ADMIN`, existía una inconsistencia entre la interfaz de tienda, los hooks globales y la API:

1. **Botones de compra y favoritos visibles para `ROLE_ADMIN`**:
   - En Home, Catálogo, Categorías y Detalle de Producto, el administrador veía y podía presionar `"Agregar"`, `"Añadir al Carrito"` y el botón de favoritos (`FavoriteButton`).
   - Esto creaba carritos y favoritos en BD para una cuenta que ni siquiera puede acceder a `/cart` ni a `/profile`, generando confusión y datos fantasma.
2. **Peticiones silenciosas en segundo plano al iniciar sesión como `ROLE_ADMIN`**:
   - `useCartLogic.ts` disparaba `GET /api/carrito` (en login y en cada evento `visibilitychange`) validando solo `isAuthenticated` sin comprobar `userRol === 'ROLE_CUSTOMER'`.
   - `AppProviders.tsx` (`FavoritesAuthSync`) disparaba `GET /api/favoritos/ids` y `GET /api/favoritos` para cualquier usuario autenticado, incluyendo `ROLE_ADMIN`.
3. **Permisos abiertos en backend**:
   - Los controladores de carrito, favoritos, direcciones personales, órdenes de cliente e inicio de pago solo exigían autenticación (`.authenticated()`), permitiendo que un JWT `ROLE_ADMIN` los consumiera.

---

## 2. Qué se Implementó en `/backend`

Se aplicó **separación estricta de roles (RBAC)** mediante `@PreAuthorize` en Spring Security. A partir de este cambio, cualquier llamada con un JWT `ROLE_ADMIN` a los siguientes endpoints responde **`403 Forbidden`** (gestionado por `JwtAccessDeniedHandler`):

| Controlador | Endpoints protegidos | Regla aplicada |
| :--- | :--- | :--- |
| `CarritoController` | Todos los endpoints `/api/carrito/**` | `@PreAuthorize("hasRole('CUSTOMER')")` (a nivel de clase) |
| `FavoritoController` | Todos los endpoints `/api/favoritos/**` | `@PreAuthorize("hasRole('CUSTOMER')")` (a nivel de clase) |
| `OrdenController` | `GET /api/ordenes`, `GET /api/ordenes/{id}`, `POST /api/ordenes`, `PATCH /{id}/cancelar`, `PATCH /{id}/metodo-pago`, `POST /{id}/comprobante` | `@PreAuthorize("hasRole('CUSTOMER')")` *(los endpoints `/api/ordenes/admin/**` mantienen `hasRole('ADMIN')`)* |
| `DireccionController` | `GET/POST /api/direcciones`, `PATCH /{id}`, `PATCH /{id}/principal`, `DELETE /{id}` | `@PreAuthorize("hasRole('CUSTOMER')")` *(el endpoint `GET /usuario/{usuarioId}` mantiene `hasRole('ADMIN')`)* |
| `WebpayController` | `POST /api/pagos/webpay/iniciar` | `@PreAuthorize("hasRole('CUSTOMER')")` |
| `WebpayController` | `POST /api/pagos/webpay/{ordenId}/reembolsar` | `@PreAuthorize("hasRole('ADMIN')")` *(brecha cerrada)* |
| `QPayProController` | `POST /api/pagos/qpaypro/{ordenId}/iniciar` | `@PreAuthorize("hasRole('CUSTOMER')")` |

> [!NOTE]
> Las rutas públicas de pasarelas (`/api/pagos/webpay/confirmar`, `/webhook`, `/estado/**`, `/api/pagos/qpaypro/retorno`, `/estado/**`) permanecen intactas y públicas.

> [!IMPORTANT]
> **Impacto inmediato en Frontend**: mientras el equipo de frontend no aplique los puntos 3.1 y 3.2 abajo, un usuario `ROLE_ADMIN` que inicie sesión generará llamadas `GET /api/carrito` y `GET /api/favoritos/ids` que ahora el backend responderá con **`403 Forbidden`**.

---

## 3. Cambios Requeridos en `/frontend`

### 3.1. Evitar peticiones de carrito para `ROLE_ADMIN`
**Archivo**: `frontend/src/features/cart/hooks/useCartLogic.ts`

1. Leer `userRol` de `useAuth()` y definir `const isCustomerSession = isAuthenticated && userRol === 'ROLE_CUSTOMER';`.
2. Reemplazar `isAuthenticated` por `isCustomerSession` en:
   - `useProducts({ enabled: isCustomerSession })` (línea 33)
   - Listener `visibilitychange` (línea 124)
   - `useEffect` de carga inicial/limpieza (línea 134)
   - `useEffect` dependiente de `catalog` (línea 148)
3. Agregar guarda defensiva al inicio de `addToCart`:
   ```ts
   if (userRol === 'ROLE_ADMIN') {
       return { success: false, error: 'Las cuentas administrativas no tienen carrito de compras' };
   }
   ```

```diff
 export function useCartLogic() {
-    const { isAuthenticated } = useAuth();
-    const { productos } = useProducts({ enabled: isAuthenticated });
+    const { isAuthenticated, userRol } = useAuth();
+    const isCustomerSession = isAuthenticated && userRol === 'ROLE_CUSTOMER';
+    const { productos } = useProducts({ enabled: isCustomerSession });
```

---

### 3.2. Evitar peticiones de favoritos para `ROLE_ADMIN`
**Archivo**: `frontend/src/app/providers/AppProviders.tsx` (líneas 22–31)

```diff
 function FavoritesAuthSync() {
-    const { isAuthenticated } = useAuth();
+    const { isAuthenticated, userRol } = useAuth();
     const setAuthenticated = useFavoritesStore((state) => state.setAuthenticated);
+    const canUseFavorites = isAuthenticated && userRol === 'ROLE_CUSTOMER';
 
     useEffect(() => {
-        setAuthenticated(isAuthenticated);
-    }, [isAuthenticated, setAuthenticated]);
+        setAuthenticated(canUseFavorites);
+    }, [canUseFavorites, setAuthenticated]);
 
     return null;
 }
```

---

### 3.3. Ocultar `FavoriteButton` globalmente para `ROLE_ADMIN`
**Archivo**: `frontend/src/features/favorites/components/FavoriteButton/FavoriteButton.tsx` (líneas 16–24)

Retornar `null` cuando `userRol === 'ROLE_ADMIN'` oculta el corazón automáticamente en **todas** las `ProductCard`, sliders del Home, Catálogo, Categorías y Detalle de Producto:

```diff
 export function FavoriteButton({ product, className, activeClassName }: FavoriteButtonProps) {
-    const { isAuthenticated } = useAuth();
+    const { isAuthenticated, userRol } = useAuth();
     const favorito = useIsProductFavorite(product.id);
     const toggleFavorite = useToggleFavorite();
     const { showSuccess, showError } = useToast();
     const navigate = useNavigate();
     const [toggling, setToggling] = useState(false);
 
+    if (userRol === 'ROLE_ADMIN') {
+        return null;
+    }
```

---

### 3.4. Ocultar botón `"Agregar"` en tarjetas de producto para `ROLE_ADMIN`
**Archivos**:
- `frontend/src/features/catalog/components/ProductCard/ProductCard.tsx`
- `frontend/src/app/routes/home/index.tsx`
- `frontend/src/features/catalog/components/ProductCatalog/ProductCatalog.tsx`

En `HomeRoute` (`home/index.tsx`) y `ProductCatalog.tsx`:
- Leer `userRol` de `useAuth()` (`const isAdmin = userRol === 'ROLE_ADMIN';`).
- No pasar `onAddToCart` (pasar `undefined`) cuando `isAdmin` es `true`, de modo que `ProductCard` solo muestre el botón `"Ver producto"` para inspección visual sin botón de compra.
- Como refuerzo en `ProductCard.tsx`: si `userRol === 'ROLE_ADMIN'`, forzar `showAddButton = false` y `canShowFavorite = false`.

---

### 3.5. Ocultar controles de compra en detalle de producto (`ProductInfo.tsx`)
**Archivo**: `frontend/src/features/catalog/components/ProductInfo/ProductInfo.tsx` (líneas 21 y 86–123)

- Leer `userRol` de `useAuth()` (`const isAdmin = userRol === 'ROLE_ADMIN';`).
- Cuando `isAdmin` sea `true`, **no renderizar** el selector de cantidad, el botón `"Añadir al Carrito"` ni `<FavoriteButton />`.

> [!IMPORTANT]
> **Decisión de UX abierta para el equipo de Frontend**:
> En la vista de detalle de producto (`/producto/:slug`) cuando el usuario es `ROLE_ADMIN`, al ocultar el bloque de compra y favoritos, definan qué experiencia prefieren mostrar en ese espacio:
> - **Alternativa 1 (Minimalista)**: dejar la ficha completamente limpia en modo solo lectura (solo título, SKU, stock, precio, características e imágenes).
> - **Alternativa 2 (Atajo operativo, estilo Shopify/WooCommerce)**: mostrar un botón discreto **`"Editar producto en panel Admin"`** (redirigiendo a `/admin/products/${producto.id}/edit` o `/admin/products`) y/o una insignia sutil `"Vista de administrador"`.

---

### 3.6. Limpieza menor en `Navbar.tsx`
**Archivo**: `frontend/src/components/layout/Navbar/Navbar.tsx` (líneas 136 y 175)

```diff
-{(userRol === 'ROLE_CUSTOMER' || userRol !== 'ROLE_ADMIN') && (
+{userRol !== 'ROLE_ADMIN' && (
```

Y evitar montar `<CartDrawer />` innecesariamente cuando el usuario es admin:

```diff
-{<CartDrawer isOpen={isCartOpen} onClose={closeCart} />}
+{userRol !== 'ROLE_ADMIN' && <CartDrawer isOpen={isCartOpen} onClose={closeCart} />}
```

---

## 4. Pruebas Recomendadas para el Equipo de Frontend

1. **`useCartLogic.test.tsx`**:
   - Con sesión `ROLE_ADMIN`, verificar que **no** se dispara `GET /api/carrito` al montar ni al disparar `visibilitychange`.
2. **`useFavoritesLogic.test.tsx`**:
   - Con sesión `ROLE_ADMIN`, verificar que **no** se dispara `GET /api/favoritos/ids` ni `GET /api/favoritos`.
3. **`ProductCard.test.tsx` y `ProductInfo.test.tsx`**:
   - Con `ROLE_ADMIN`: no se renderizan `"Agregar"`, `"Añadir al Carrito"` ni el botón de favoritos; `"Ver producto"` sí sigue visible.
   - Con visitante anónimo y `ROLE_CUSTOMER`: comportamiento sin regresiones (visitante ve botones y redirige a `/login`; cliente agrega y marca favoritos normalmente).

### Comandos de verificación
```powershell
cd frontend
pnpm run typecheck
pnpm test -- --run src/features/cart src/features/favorites src/features/catalog
```
