# Guía Técnica Frontend — Cintillo de Anuncio Animado (`ANUNCIO_CINTILLO`)

Esta guía detalla todo lo que el equipo de frontend debe implementar para integrar la nueva extensión **100% retrocompatible** del backend para cintillos de anuncio (`ANUNCIO_CINTILLO`) en modo **texto animado (HTML/CSS)**, manteniendo soporte para cintillos con imagen panorámica.

> **Estado del Backend:** Ya implementado y probado. Las columnas nuevas se agregaron directamente en `backend/src/main/resources/db/migration/V1__init_schema.sql` (es necesario recrear la BD local).

---

## 1. Contrato Backend Actualizado (`/api/banners`)

### Nuevos campos y cambios en `DatosRespuestaBanner`
| Campo | Tipo JSON | Nullable | Default | Regla |
| :--- | :--- | :---: | :---: | :--- |
| `desktopUrl` | `string \| null` | **Sí** (solo `ANUNCIO_CINTILLO`) | `null` | **Obligatorio** para `HERO_CAROUSEL` y `GRID_PROMO`. Si viene no vacío, debe iniciar con `http://` o `https://`. |
| `texto` | `string \| null` | Sí | `null` | Máx. 255 caracteres. Cuerpo descriptivo del anuncio. |
| `colorFondo` | `string \| null` | Sí | `null` | Formato `#RRGGBB`. El backend lo normaliza a minúsculas. |
| `colorTexto` | `string \| null` | Sí | `null` | Formato `#RRGGBB`. El backend lo normaliza a minúsculas. |
| `animado` | `boolean` | No (en response) | `true` | Si se omite en `POST`, el backend asigna `true`. En `PUT`, si se envía `null`, conserva el valor actual. |

### Reglas de limpieza en `PUT /api/banners/{id}`
- Enviar `""` (cadena vacía) o `null` en `desktopUrl` (solo en `ANUNCIO_CINTILLO`), `texto`, `mobileUrl`, `linkUrl`, `colorFondo` o `colorTexto` **limpia el campo a `null`**.
- **Regla de seguridad al cambiar `seccion`:** si en `PUT` se cambia un `ANUNCIO_CINTILLO` (sin imagen) a `HERO_CAROUSEL` o `GRID_PROMO` sin enviar `desktopUrl`, el backend responderá **`400 Bad Request`**.

### Ejemplo de respuesta JSON (`ANUNCIO_CINTILLO` en modo texto)
```json
{
  "id": 12,
  "seccion": "ANUNCIO_CINTILLO",
  "titulo": "Cyber Week 2026",
  "texto": "Hasta 40% OFF en Computación y despacho gratis sobre $50.000",
  "desktopUrl": null,
  "mobileUrl": null,
  "linkUrl": "/catalogo?enPromocion=true",
  "colorFondo": "#0f172a",
  "colorTexto": "#f8fafc",
  "animado": true,
  "orden": 1,
  "activo": true,
  "fechaInicio": "2026-11-23T00:00:00",
  "fechaFin": "2026-11-30T23:59:59",
  "createdAt": "2026-11-20T14:00:00",
  "updatedAt": "2026-11-20T14:00:00"
}
```

### Errores de validación (`400 Bad Request`)
- `HERO_CAROUSEL` / `GRID_PROMO` sin `desktopUrl`: `"La URL de imagen desktop es obligatoria para esta sección"`.
- `colorFondo` o `colorTexto` inválido (`"red"`, `"#fff"`, `"#GGGGGG"`): `"El color de fondo/texto debe tener formato hexadecimal #RRGGBB"`.
- `linkUrl` con esquema peligroso (`javascript:`, `data:`, `vbscript:`): `"El enlace de destino contiene un esquema no permitido"`.

---

## 2. Archivos a Modificar / Crear en Frontend

### 2.1. Tipos y Esquemas Zod

#### `src/features/banners/types/api.ts`
- Cambiar `desktopUrl` a nullable:
  ```ts
  desktopUrl: z.string().nullable(),
  texto: z.string().nullable().optional(),
  colorFondo: z.string().nullable().optional(),
  colorTexto: z.string().nullable().optional(),
  animado: z.boolean().optional().default(true),
  ```
- Actualizar `CreateBannerRequest` / `UpdateBannerRequest` para que `desktopUrl?: string | null` sea opcional e incluir `texto?`, `colorFondo?`, `colorTexto?`, `animado?`.

#### `src/features/banners/types/forms.ts`
- Agregar `modo: z.enum(['texto', 'imagen']).default('imagen')`.
- Agregar `texto` (opcional, máx. 255), `colorFondo` (opcional), `colorTexto` (opcional) y `animado` (boolean, default `true`).
- Reemplazar la obligatoriedad fija de `desktopUrl` por un `.superRefine(...)`:
  - Si `data.seccion !== 'ANUNCIO_CINTILLO'` o `data.modo === 'imagen'`, exigir `desktopUrl` no vacía y válida (`http://` o `https://`).
  - Validar `colorFondo` y `colorTexto` con `/^#[0-9A-Fa-f]{6}$/` cuando no estén vacíos.

---

### 2.2. Helper de Contraste WCAG 2.1 AA

#### [NEW] `src/features/banners/lib/banner-contrast.ts`
- Implementar una función pura `getContrastRatio(hexBg: string, hexFg: string): number` usando luminancia relativa WCAG 2.1.
- Exportar `WCAG_AA_MIN_RATIO = 4.5`.
- Usar los colores por defecto acordados:
  - `DEFAULT_ANNOUNCEMENT_BG = '#0f172a'`
  - `DEFAULT_ANNOUNCEMENT_TEXT = '#f8fafc'`

*(Nota: `#0f172a` sobre `#f8fafc` tiene contraste `~17.4:1`, cumpliendo ampliamente WCAG AA.)*

---

### 2.3. Tienda Pública: `AnnouncementBanner`

#### `src/features/banners/components/AnnouncementBanner/AnnouncementBanner.tsx` & `.module.css`
- **Discriminador de modo:**
  - Si `activeBanner.desktopUrl` existe → renderizar `<picture>` con `desktopUrl` / `mobileUrl` exactamente como hoy.
  - Si `activeBanner.desktopUrl` es `null` → renderizar **cintillo HTML/CSS** con `backgroundColor: activeBanner.colorFondo || '#0f172a'` y `color: activeBanner.colorTexto || '#f8fafc'`.
- **Seguridad XSS (obligatorio):**
  - Renderizar `activeBanner.titulo` (`<strong>`) y `activeBanner.texto` (`<span>`) **estrictamente como nodos de texto React**. Nunca usar `dangerouslySetInnerHTML`.
- **Animación *marquee* accesible:**
  - Cuando `activeBanner.animado !== false`: desplazar una pista duplicada con `@keyframes` usando `transform: translateX(-50%)` (`linear infinite`, duración recomendada `25s–35s` para lectura cómoda).
  - La copia duplicada debe llevar `aria-hidden="true"` para que los lectores de pantalla no lean el anuncio dos veces.
  - Pausar obligatoriamente en `:hover` y `:focus-within` (`animation-play-state: paused`).
  - Bajo `@media (prefers-reduced-motion: reduce)`: desactivar la animación, ocultar la pista duplicada y mostrar el mensaje centrado y estático.
- **Colisión con botón de cierre (`×`):**
  - En `AnnouncementBanner.module.css`, `.closeBtn` usa `position: absolute; right: 0.75rem`. En modo texto (especialmente estático o en móvil), agregar `padding-inline: 1rem 3rem` para que el texto nunca quede tapado por el botón `"Ocultar anuncio"`.
- **Persistencia de cierre:** mantener `sessionStorage` (`jeplabs_dismissed_announcements`) por `activeBanner.id`.

---

### 2.4. Admin: `AdminBannersTable` *(Punto crítico omitido en la propuesta original)*

#### `src/features/banners/components/AdminBannersTable/AdminBannersTable.tsx` & `.module.css`
Actualmente la tabla renderiza:
```tsx
<img src={banner.desktopUrl} alt="" aria-hidden="true" className={styles.thumbImg} />
```
Si `banner.desktopUrl` es `null`, esto mostrará una **imagen rota**.

**Recomendación:**
- Cuando `banner.desktopUrl` sea `null`, renderizar una mini-previsualización del cintillo usando `backgroundColor: banner.colorFondo || '#0f172a'` y `color: banner.colorTexto || '#f8fafc'`, mostrando texto corto (ej. `"Aa"` o `banner.titulo`) y un pequeño badge (`Texto` / `Animado` o `Fijo`).
- Mantener el renderizado `<img>` actual cuando `banner.desktopUrl` esté presente.

---

### 2.5. Admin: `BannerModalForm`

#### `src/features/banners/components/BannerModalForm/BannerModalForm.tsx` & `.module.css`
Decisiones de UX acordadas:
- **Cuando `activeSection === 'ANUNCIO_CINTILLO'`:**
  - Mostrar selector de modo: **"Texto animado (HTML/CSS)"** vs **"Imagen panorámica"**.
  - Al **crear** un nuevo `ANUNCIO_CINTILLO`, iniciar por defecto en modo **`texto`**.
  - Al **editar** un `ANUNCIO_CINTILLO` existente, detectar el modo automáticamente: `bannerToEdit.desktopUrl ? 'imagen' : 'texto'`.
- **Campos en modo texto:**
  - `titulo` (obligatorio, máx. 150).
  - `texto` (opcional, máx. 255, ideal con contador `X/255`).
  - `linkUrl` (opcional).
  - `colorFondo` (`<input type="color">` sincronizado con input de texto `#RRGGBB`, default `#0f172a`).
  - `colorTexto` (`<input type="color">` sincronizado con input de texto `#RRGGBB`, default `#f8fafc`).
  - Checkbox `animado` (default `true`).
- **Vista previa en vivo:** mostrar cómo quedará el cintillo dentro del modal con los colores, texto y enlace actuales.
- **Advertencia WCAG AA:** si `getContrastRatio(colorFondo, colorTexto) < 4.5`, mostrar una advertencia visual clara (no necesariamente bloqueante, o según criterio de producto) indicando el ratio calculado.
- **Payload al guardar en modo texto:** enviar `desktopUrl: null` y `mobileUrl: null` explícitamente para asegurar limpieza si el admin cambió de modo imagen → texto.

---

### 2.6. Mocks MSW y Pruebas

- **`src/test/msw/fixtures/banners-registry.ts` y `banners.ts`:**
  - Actualizar validaciones y tipos del mock para aceptar `ANUNCIO_CINTILLO` con `desktopUrl: null`, `texto`, `colorFondo`, `colorTexto`, `animado`.
  - Rechazar con `400` cuando `HERO_CAROUSEL` o `GRID_PROMO` no traigan `desktopUrl`.
- **Tests Vitest a actualizar/crear:**
  - `banner-contrast.test.ts` (pares de alto y bajo contraste).
  - `AnnouncementBanner.test.tsx` (modo imagen sin regresión, modo texto estático, modo texto animado con copia `aria-hidden="true"`, fallback de colores `#0f172a`/`#f8fafc`).
  - `AdminBannersTable.test.tsx` (mini-previsualización cuando `desktopUrl` es `null`).
  - `BannerModalForm.test.tsx` (modo inicial `texto` al crear `ANUNCIO_CINTILLO`, autodetección al editar, advertencia de contraste `< 4.5:1`, envío de `desktopUrl: null` en modo texto).

---

## 3. Verificación Recomendada para Frontend

Antes de cerrar la PR de frontend, ejecutar:
```bash
pnpm --dir frontend exec tsc --noEmit
pnpm --dir frontend build
pnpm --dir frontend test
```

Checklist manual mínimo:
1. Crear un `ANUNCIO_CINTILLO` en modo **Texto animado** y verificar la vista previa y advertencia de contraste.
2. Confirmar que en la tienda pública se anima suavemente, se pausa al hacer hover/focus, se oculta al pulsar `×` y se muestra fijo/centrado con `prefers-reduced-motion: reduce`.
3. Confirmar que `/admin/banners/cintillos` muestra la mini-previsualización de color/texto sin imagen rota.
4. Confirmar que un `ANUNCIO_CINTILLO` existente con imagen panorámica sigue funcionando igual.
