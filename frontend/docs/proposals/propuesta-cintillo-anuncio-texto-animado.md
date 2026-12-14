# Propuesta de Contrato Backend ↔ Frontend — Cintillo de Anuncio Animado (`ANUNCIO_CINTILLO`)

## 1. Contexto y Motivación

Actualmente el módulo de banners (`/api/banners`) soporta tres secciones en `SeccionBanner`:
- `HERO_CAROUSEL` (Carrusel principal del Home)
- `GRID_PROMO` (Grilla promocional del Home)
- `ANUNCIO_CINTILLO` (Cintillo superior sobre el Navbar en toda la tienda)

Hoy, tanto la entidad `Banner` como `DatosCrearBanner` / `DatosActualizarBanner` exigen `desktopUrl` obligatorio (`@NotBlank`, esquema `http://` o `https://`) para las tres secciones. Esto obliga a diseñar y subir una imagen panorámica cada vez que marketing/operaciones quiere publicar un anuncio rápido (ej. *"Envío gratis sobre \$50.000"*, *"Cyber Monday hasta 40% OFF"*).

Esta propuesta define una extensión **100% retrocompatible** del contrato actual para que `ANUNCIO_CINTILLO` soporte cintillos **HTML/CSS animados** (título, texto, color de fondo, color de texto y animación marquee), manteniendo el soporte para cintillos con imagen si `desktopUrl` viene informado.

---

## 2. Cambios Propuestos en Backend

### 2.1. Migración SQL (Flyway)

```sql
ALTER TABLE banners
    ALTER COLUMN desktop_url DROP NOT NULL,
    ADD COLUMN texto       VARCHAR(255),
    ADD COLUMN color_fondo VARCHAR(7),
    ADD COLUMN color_texto VARCHAR(7),
    ADD COLUMN animado     BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE banners
    ADD CONSTRAINT chk_banners_desktop_url_por_seccion
        CHECK (seccion = 'ANUNCIO_CINTILLO' OR (desktop_url IS NOT NULL AND length(trim(desktop_url)) > 0)),
    ADD CONSTRAINT chk_banners_color_fondo_hex
        CHECK (color_fondo IS NULL OR color_fondo ~ '^#[0-9A-Fa-f]{6}$'),
    ADD CONSTRAINT chk_banners_color_texto_hex
        CHECK (color_texto IS NULL OR color_texto ~ '^#[0-9A-Fa-f]{6}$');
```

### 2.2. Reglas de Validación en `BannerService` / DTOs

| Campo | Tipo | Regla de validación |
| :--- | :--- | :--- |
| `seccion` | `SeccionBanner` | Existente (`HERO_CAROUSEL`, `GRID_PROMO`, `ANUNCIO_CINTILLO`). |
| `titulo` | `String` | Obligatorio (`@NotBlank`, máx. 150 caracteres). En cintillo HTML actúa como título/encabezado destacado. |
| `desktopUrl` | `String` (nullable) | **Obligatorio** para `HERO_CAROUSEL` y `GRID_PROMO`. **Opcional** para `ANUNCIO_CINTILLO`. Si se envía no vacío, debe iniciar con `http://` o `https://`. |
| `mobileUrl` | `String` (nullable) | Sin cambios (opcional, `http://` o `https://`). |
| `texto` | `String` (nullable) | Opcional, máx. 255 caracteres. Cuerpo descriptivo del anuncio. |
| `colorFondo` | `String` (nullable) | Opcional. Si se envía, debe cumplir formato hexadecimal `#RRGGBB` (`^#[0-9A-Fa-f]{6}$`). |
| `colorTexto` | `String` (nullable) | Opcional. Si se envía, debe cumplir formato hexadecimal `#RRGGBB` (`^#[0-9A-Fa-f]{6}$`). |
| `animado` | `Boolean` | Opcional en request (default `true`). Controla si el cintillo se desplaza en bucle continuo (*marquee*) o se muestra centrado y fijo. |

> **Regla de limpieza en `PUT /api/banners/{id}`:** igual que con `mobileUrl`/`linkUrl`, enviar `""` o `null` en `desktopUrl` (solo en `ANUNCIO_CINTILLO`), `texto`, `colorFondo` o `colorTexto` limpia el campo a `null`.

### 2.3. Ejemplo de Respuesta JSON (`DatosRespuestaBanner`)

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

---

## 3. Comportamiento Esperado en Frontend (Retrocompatible)

### 3.1. Renderizado en Tienda Pública (`AnnouncementBanner`)
- **Ubicación:** sobre `<Navbar />` dentro de `ShopLayout`.
- **Retrocompatibilidad por modo:**
  - Si `banner.desktopUrl` está presente → renderiza la franja gráfica (`<picture>` con `desktopUrl`/`mobileUrl`), tal como funciona hoy.
  - Si `banner.desktopUrl` es `null` → renderiza el **cintillo HTML/CSS** usando `colorFondo` (fallback `#0f172a`) y `colorTexto` (fallback `#f8fafc`), mostrando `titulo` en negrita + `texto` (si existe).
- **Animación CSS (Marquee accesible):**
  - Cuando `animado !== false`: desplazamiento horizontal continuo y fluido en CSS (`@keyframes` sobre `transform: translateX(...)` duplicando pista para bucle sin saltos; la copia decorativa lleva `aria-hidden="true"` para no duplicar lectura en lectores de pantalla).
  - **Pausa obligatoria:** se pausa en `:hover` y `:focus-within` para facilitar lectura y clic.
  - **WCAG 2.1 AA (`prefers-reduced-motion: reduce`):** desactiva la animación y muestra el mensaje centrado estáticamente.
- **Cierre por sesión:** mantiene el botón `"Ocultar anuncio"` persistido por ID en `sessionStorage`.

### 3.2. Formulario en Admin (`BannerModalForm`)
Cuando la sección activa sea `ANUNCIO_CINTILLO`:
- Permitir elegir modo **"Texto animado (HTML/CSS)"** (por defecto) o **"Imagen panorámica"**.
- En modo texto animado:
  - Campos `titulo` (obligatorio), `texto` (opcional), `linkUrl` (opcional), `colorFondo` (`<input type="color">` + input hex), `colorTexto` (`<input type="color">` + input hex) y checkbox `animado`.
  - **Vista previa en vivo** del cintillo dentro del modal.
  - **Validación de contraste WCAG AA:** calcular ratio de contraste entre `colorFondo` y `colorTexto` y mostrar advertencia visual si es menor a `4.5:1`.

---

## 4. Plan de Adopción sin Breaking Changes

1. **Backend:** aplica migración SQL + ajustes en `Banner`, `DatosCrearBanner`, `DatosActualizarBanner`, `DatosRespuestaBanner` y `BannerService`. Los registros existentes de `HERO_CAROUSEL`, `GRID_PROMO` y `ANUNCIO_CINTILLO` con imagen siguen funcionando intactos.
2. **Frontend:** actualiza `bannerApiSchema` y `bannerFormSchema` en `src/features/banners/types/`, agrega soporte HTML/CSS animado en `AnnouncementBanner` y el editor de color/preview en `BannerModalForm`.
