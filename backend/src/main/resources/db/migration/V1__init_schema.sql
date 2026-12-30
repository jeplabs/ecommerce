-- =============================================================================
-- V1__init_schema.sql
-- Esquema consolidado de base de datos para JEPLabs E-Commerce (PostgreSQL)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Seguridad y Usuarios
-- -----------------------------------------------------------------------------
CREATE TABLE usuarios (
    id                      BIGSERIAL PRIMARY KEY,
    nombre                  VARCHAR(100) NOT NULL,
    apellido                VARCHAR(100) NOT NULL DEFAULT '',
    pais                    VARCHAR(100) NOT NULL DEFAULT '',
    email                   VARCHAR(255) NOT NULL UNIQUE,
    password                VARCHAR(255) NOT NULL,
    rol                     VARCHAR(20) NOT NULL DEFAULT 'ROLE_CUSTOMER',
    activo                  BOOLEAN NOT NULL DEFAULT TRUE,
    intentos_fallidos       INTEGER NOT NULL DEFAULT 0,
    bloqueado               BOOLEAN NOT NULL DEFAULT FALSE,
    ultimo_intento_fallido  TIMESTAMP
);

CREATE TABLE password_reset_tokens (
    id          BIGSERIAL PRIMARY KEY,
    usuario_id  BIGINT NOT NULL REFERENCES usuarios(id),
    token       VARCHAR(255) NOT NULL UNIQUE,
    expira_at   TIMESTAMP NOT NULL,
    usado       BOOLEAN NOT NULL DEFAULT FALSE,
    creado_at   TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE refresh_tokens (
    id              BIGSERIAL PRIMARY KEY,
    usuario_id      BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    token_hash      VARCHAR(64) NOT NULL UNIQUE,
    family_id       VARCHAR(36) NOT NULL,
    expira_at       TIMESTAMP NOT NULL,
    revocado        BOOLEAN NOT NULL DEFAULT FALSE,
    reemplazado_por BIGINT REFERENCES refresh_tokens(id),
    creado_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    ip_address      VARCHAR(45),
    user_agent      VARCHAR(512)
);

CREATE INDEX idx_refresh_tokens_usuario_id ON refresh_tokens(usuario_id);
CREATE INDEX idx_refresh_tokens_family_id  ON refresh_tokens(family_id);
CREATE INDEX idx_refresh_tokens_expira_at  ON refresh_tokens(expira_at);

-- -----------------------------------------------------------------------------
-- 2. Catálogo y Favoritos
-- -----------------------------------------------------------------------------
CREATE TABLE categorias (
    id          BIGSERIAL PRIMARY KEY,
    nombre      VARCHAR(100) NOT NULL,
    slug        VARCHAR(100) NOT NULL UNIQUE,
    parent_id   BIGINT REFERENCES categorias(id),
    CONSTRAINT chk_categorias_no_self_parent CHECK (parent_id IS NULL OR parent_id <> id)
);

CREATE INDEX idx_categorias_parent_id ON categorias(parent_id);

CREATE TABLE productos (
    id          BIGSERIAL PRIMARY KEY,
    sku         VARCHAR(100) NOT NULL UNIQUE,
    nombre      VARCHAR(255) NOT NULL,
    slug        VARCHAR(255) NOT NULL UNIQUE,
    descripcion TEXT,
    specs       JSONB,
    stock       INTEGER NOT NULL DEFAULT 0,
    estado      VARCHAR(20) NOT NULL DEFAULT 'DISPONIBLE',
    version     INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_productos_estado ON productos(estado);

CREATE TABLE precio_historial (
    id              BIGSERIAL PRIMARY KEY,
    producto_id     BIGINT NOT NULL REFERENCES productos(id),
    precio_venta    NUMERIC(10,2) NOT NULL,
    precio_costo    NUMERIC(10,2) NOT NULL,
    moneda          VARCHAR(10) NOT NULL DEFAULT 'USD',
    fecha_inicio    TIMESTAMP NOT NULL DEFAULT NOW(),
    fecha_fin       TIMESTAMP
);

CREATE TABLE producto_categorias (
    producto_id     BIGINT NOT NULL REFERENCES productos(id),
    categoria_id    BIGINT NOT NULL REFERENCES categorias(id),
    PRIMARY KEY (producto_id, categoria_id)
);

CREATE INDEX idx_producto_categorias_categoria_id ON producto_categorias(categoria_id);

CREATE TABLE producto_imagenes (
    id          BIGSERIAL PRIMARY KEY,
    producto_id BIGINT NOT NULL REFERENCES productos(id),
    url         VARCHAR(500) NOT NULL,
    principal   BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE favoritos (
    usuario_id  BIGINT NOT NULL,
    producto_id BIGINT NOT NULL,
    creado_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (usuario_id, producto_id),
    CONSTRAINT fk_favoritos_usuario  FOREIGN KEY (usuario_id)  REFERENCES usuarios(id)  ON DELETE CASCADE,
    CONSTRAINT fk_favoritos_producto FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE
);

-- -----------------------------------------------------------------------------
-- 3. Ubicaciones, Envíos y Configuración de Pagos
-- -----------------------------------------------------------------------------
CREATE TABLE direcciones (
    id              BIGSERIAL PRIMARY KEY,
    usuario_id      BIGINT NOT NULL REFERENCES usuarios(id),
    alias           VARCHAR(50) NOT NULL,
    direccion       VARCHAR(255) NOT NULL,
    ciudad          VARCHAR(100) NOT NULL,
    estado          VARCHAR(100),
    codigo_postal   VARCHAR(20),
    pais            VARCHAR(100) NOT NULL,
    telefono        VARCHAR(20) NOT NULL,
    referencias     VARCHAR(500),
    principal       BOOLEAN NOT NULL DEFAULT FALSE,
    activo          BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE sucursales (
    id                  BIGSERIAL PRIMARY KEY,
    nombre              VARCHAR(100) NOT NULL,
    direccion           VARCHAR(255) NOT NULL,
    ciudad              VARCHAR(100) NOT NULL,
    estado              VARCHAR(100),
    codigo_postal       VARCHAR(20),
    pais                VARCHAR(100) NOT NULL DEFAULT 'GT',
    telefono            VARCHAR(30) NOT NULL,
    horario             VARCHAR(255) NOT NULL,
    referencias         VARCHAR(500),
    mapa_url            VARCHAR(500),
    activo              BOOLEAN NOT NULL DEFAULT TRUE,
    orden_visualizacion INTEGER NOT NULL DEFAULT 1,
    creado_at           TIMESTAMP NOT NULL DEFAULT NOW(),
    actualizado_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE servicios_envio (
    id                      BIGSERIAL PRIMARY KEY,
    nombre                  VARCHAR(100) NOT NULL,
    descripcion             VARCHAR(255),
    tarifa                  NUMERIC(10,2) NOT NULL DEFAULT 0,
    recargo_contra_entrega  NUMERIC(10,2) NOT NULL DEFAULT 0,
    activo                  BOOLEAN NOT NULL DEFAULT TRUE,
    logo_url                VARCHAR(500),
    sin_contra_entrega      BOOLEAN NOT NULL DEFAULT FALSE,
    retiro_tienda           BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE cuentas_bancarias (
    id                  BIGSERIAL PRIMARY KEY,
    banco               VARCHAR(100) NOT NULL,
    titular             VARCHAR(150) NOT NULL,
    tipo_cuenta         VARCHAR(50) NOT NULL,
    numero_cuenta       VARCHAR(50) NOT NULL,
    moneda              VARCHAR(10) NOT NULL DEFAULT 'GTQ',
    activo              BOOLEAN NOT NULL DEFAULT TRUE,
    orden_visualizacion INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE metodos_pago (
    id                  BIGSERIAL PRIMARY KEY,
    codigo              VARCHAR(50) NOT NULL UNIQUE,
    nombre              VARCHAR(100) NOT NULL,
    descripcion         VARCHAR(255),
    tipo                VARCHAR(30) NOT NULL,
    activo              BOOLEAN NOT NULL DEFAULT TRUE,
    orden_visualizacion INTEGER NOT NULL DEFAULT 1,
    configuracion       JSONB
);

-- -----------------------------------------------------------------------------
-- 4. Cupones, Carrito, Órdenes y Pasarelas de Pago
-- -----------------------------------------------------------------------------
CREATE TABLE cupones (
    id                      BIGSERIAL PRIMARY KEY,
    codigo                  VARCHAR(50) UNIQUE,
    aplicacion_automatica   BOOLEAN NOT NULL DEFAULT FALSE,
    nombre                  VARCHAR(150) NOT NULL,
    descripcion             VARCHAR(500),
    tipo_beneficio          VARCHAR(30) NOT NULL,
    valor                   NUMERIC(10,2),
    moneda                  VARCHAR(10),
    monto_minimo_compra     NUMERIC(10,2),
    monto_maximo_descuento  NUMERIC(10,2),
    aplica_sobre_ofertas    BOOLEAN NOT NULL DEFAULT FALSE,
    incluye_envio_express   BOOLEAN NOT NULL DEFAULT FALSE,
    solo_primera_compra     BOOLEAN NOT NULL DEFAULT FALSE,
    restringido_a_usuarios  BOOLEAN NOT NULL DEFAULT FALSE,
    max_usos_totales        INTEGER,
    usos_actuales           INTEGER NOT NULL DEFAULT 0,
    max_usos_por_usuario    INTEGER DEFAULT 1,
    fecha_inicio            TIMESTAMP NOT NULL,
    fecha_fin               TIMESTAMP NOT NULL,
    activo                  BOOLEAN NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_cupones_fechas CHECK (fecha_fin > fecha_inicio),
    CONSTRAINT chk_cupones_codigo_o_auto CHECK (
        (aplicacion_automatica = TRUE AND codigo IS NULL)
        OR (aplicacion_automatica = FALSE AND codigo IS NOT NULL)
    )
);

CREATE INDEX idx_cupones_vigencia ON cupones (activo, aplicacion_automatica, fecha_inicio, fecha_fin);

CREATE TABLE cupon_productos (
    cupon_id    BIGINT NOT NULL REFERENCES cupones(id) ON DELETE CASCADE,
    producto_id BIGINT NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
    PRIMARY KEY (cupon_id, producto_id)
);

CREATE TABLE cupon_categorias (
    cupon_id     BIGINT NOT NULL REFERENCES cupones(id) ON DELETE CASCADE,
    categoria_id BIGINT NOT NULL REFERENCES categorias(id) ON DELETE CASCADE,
    PRIMARY KEY (cupon_id, categoria_id)
);

CREATE TABLE cupon_emails_permitidos (
    cupon_id BIGINT NOT NULL REFERENCES cupones(id) ON DELETE CASCADE,
    email    VARCHAR(255) NOT NULL,
    PRIMARY KEY (cupon_id, email)
);

CREATE TABLE carritos (
    id                      BIGSERIAL PRIMARY KEY,
    usuario_id              BIGINT NOT NULL REFERENCES usuarios(id),
    cupon_id                BIGINT REFERENCES cupones(id) ON DELETE SET NULL,
    estado                  VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',
    expira_at               TIMESTAMP NOT NULL DEFAULT NOW() + INTERVAL '72 hours',
    notificacion_enviada    BOOLEAN NOT NULL DEFAULT FALSE,
    creado_at               TIMESTAMP NOT NULL DEFAULT NOW(),
    actualizado_at          TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_carritos_estado_expira_at ON carritos(estado, expira_at);
CREATE INDEX idx_carritos_estado_actualizado_at ON carritos(estado, actualizado_at);

CREATE TABLE carrito_items (
    id              BIGSERIAL PRIMARY KEY,
    carrito_id      BIGINT NOT NULL REFERENCES carritos(id),
    producto_id     BIGINT NOT NULL REFERENCES productos(id),
    cantidad        INTEGER NOT NULL DEFAULT 1,
    precio_unitario NUMERIC(10,2) NOT NULL,
    agregado_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    actualizado_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE(carrito_id, producto_id)
);

CREATE TABLE ordenes (
    id                      BIGSERIAL PRIMARY KEY,
    usuario_id              BIGINT NOT NULL REFERENCES usuarios(id),
    direccion_id            BIGINT REFERENCES direcciones(id) ON DELETE SET NULL,
    sucursal_id             BIGINT REFERENCES sucursales(id) ON DELETE SET NULL,
    servicio_envio_id       BIGINT REFERENCES servicios_envio(id) ON DELETE SET NULL,
    forma_pago_envio        VARCHAR(20) NOT NULL DEFAULT 'CONTRA_ENTREGA',
    costo_envio             NUMERIC(10,2) NOT NULL DEFAULT 0,
    estado                  VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',
    metodo_pago             VARCHAR(50),
    comprobante_url         VARCHAR(500),
    comprobante_nombre      VARCHAR(255),
    comprobante_fecha       TIMESTAMP,
    nota_envio              VARCHAR(255),

    -- Snapshot inmutable de dirección de entrega o sucursal de retiro
    direccion_alias         VARCHAR(50) NOT NULL,
    direccion_calle         VARCHAR(255) NOT NULL,
    direccion_ciudad        VARCHAR(100) NOT NULL,
    direccion_estado        VARCHAR(100),
    direccion_codigo_postal VARCHAR(20),
    direccion_pais          VARCHAR(100) NOT NULL,
    direccion_telefono      VARCHAR(20) NOT NULL,
    direccion_referencias   VARCHAR(500),
    sucursal_horario        VARCHAR(255),

    -- Promociones y descuentos aplicados (Snapshot)
    cupon_id                 BIGINT REFERENCES cupones(id) ON DELETE SET NULL,
    cupon_codigo             VARCHAR(50),
    descuento_carrito        NUMERIC(10,2) NOT NULL DEFAULT 0,
    descuento_medio_pago     NUMERIC(10,2) NOT NULL DEFAULT 0,
    promocion_pago_nombre    VARCHAR(150),
    envio_gratis_promocional BOOLEAN NOT NULL DEFAULT FALSE,

    -- Totales
    subtotal                NUMERIC(10,2) NOT NULL,
    iva                     NUMERIC(10,2) NOT NULL,
    total                   NUMERIC(10,2) NOT NULL,

    notas                   TEXT,
    creado_at               TIMESTAMP NOT NULL DEFAULT NOW(),
    actualizado_at          TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ordenes_estado_creado_at ON ordenes(estado, creado_at);

CREATE TABLE orden_items (
    id              BIGSERIAL PRIMARY KEY,
    orden_id        BIGINT NOT NULL REFERENCES ordenes(id),
    producto_id     BIGINT NOT NULL REFERENCES productos(id),

    -- Snapshot del producto al momento de la compra
    sku             VARCHAR(100) NOT NULL,
    nombre_producto VARCHAR(255) NOT NULL,

    cantidad              INTEGER NOT NULL,
    precio_original       NUMERIC(10,2),
    precio_pre_medio_pago NUMERIC(10,2),
    descuento_unitario    NUMERIC(10,2) NOT NULL DEFAULT 0,
    etiqueta_promocion    VARCHAR(150),
    precio_unitario       NUMERIC(10,2) NOT NULL,
    precio_base           NUMERIC(10,2) NOT NULL,
    iva_unitario          NUMERIC(10,2) NOT NULL,
    subtotal              NUMERIC(10,2) NOT NULL
);

CREATE TABLE webpay_transacciones (
    id                  BIGSERIAL PRIMARY KEY,
    orden_id            BIGINT NOT NULL REFERENCES ordenes(id),
    token               VARCHAR(255) NOT NULL UNIQUE,
    buy_order           VARCHAR(50) NOT NULL UNIQUE,
    session_id          VARCHAR(50) NOT NULL,
    monto               NUMERIC(10,2) NOT NULL,
    estado              VARCHAR(20) NOT NULL DEFAULT 'INICIADA',
    motivo              VARCHAR(20),
    response_code       SMALLINT,
    authorization_code  VARCHAR(50),
    transaction_id      VARCHAR(100),
    card_number         VARCHAR(10),
    payment_type_code   VARCHAR(10),
    installments        SMALLINT,
    url                 VARCHAR(500),
    creado_at           TIMESTAMP NOT NULL DEFAULT NOW(),
    actualizado_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_webpay_transacciones_estado_creado_at ON webpay_transacciones(estado, creado_at);

CREATE TABLE qpaypro_transacciones (
    id                  BIGSERIAL PRIMARY KEY,
    orden_id            BIGINT NOT NULL,
    token               VARCHAR(255),
    transaction_id      VARCHAR(255),
    estado              VARCHAR(50) NOT NULL,
    monto               NUMERIC(10,2) NOT NULL,
    md5_hash_response   VARCHAR(255),
    cuotas              INTEGER,
    fel_uuid            VARCHAR(255),
    fel_serie           VARCHAR(100),
    fel_numero          VARCHAR(100),
    creado_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_at      TIMESTAMP,
    CONSTRAINT fk_qpaypro_orden FOREIGN KEY (orden_id) REFERENCES ordenes(id) ON DELETE CASCADE
);

CREATE INDEX idx_qpaypro_transacciones_orden_estado ON qpaypro_transacciones(orden_id, estado);

-- -----------------------------------------------------------------------------
-- 5. Contenido Visual y Búsqueda (Banners y Sinónimos)
-- -----------------------------------------------------------------------------
CREATE TABLE banners (
    id           BIGSERIAL PRIMARY KEY,
    seccion      VARCHAR(50) NOT NULL DEFAULT 'HERO_CAROUSEL',
    titulo       VARCHAR(150) NOT NULL,
    texto        VARCHAR(255),
    desktop_url  VARCHAR(500),
    mobile_url   VARCHAR(500),
    link_url     VARCHAR(500),
    color_fondo  VARCHAR(7),
    color_texto  VARCHAR(7),
    animado      BOOLEAN NOT NULL DEFAULT TRUE,
    orden        INTEGER NOT NULL DEFAULT 1,
    activo       BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_inicio TIMESTAMP,
    fecha_fin    TIMESTAMP,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_banners_desktop_url_por_seccion
        CHECK (seccion = 'ANUNCIO_CINTILLO' OR (desktop_url IS NOT NULL AND length(trim(desktop_url)) > 0)),
    CONSTRAINT chk_banners_color_fondo_hex
        CHECK (color_fondo IS NULL OR color_fondo ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT chk_banners_color_texto_hex
        CHECK (color_texto IS NULL OR color_texto ~ '^#[0-9A-Fa-f]{6}$')
);

CREATE INDEX idx_banners_seccion_activo_orden ON banners (seccion, activo, orden, id);

CREATE TABLE busqueda_sinonimos (
    id           BIGSERIAL PRIMARY KEY,
    nombre_grupo VARCHAR(100) NOT NULL UNIQUE,
    terminos     VARCHAR(500) NOT NULL,
    activo       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_busqueda_sinonimos_activo ON busqueda_sinonimos (activo);

-- -----------------------------------------------------------------------------
-- 6. Promociones y Descuentos por Fecha / Rango de Fechas
-- -----------------------------------------------------------------------------
CREATE TABLE promociones (
    id                   BIGSERIAL PRIMARY KEY,
    nombre               VARCHAR(150) NOT NULL,
    descripcion          VARCHAR(500),
    porcentaje_descuento NUMERIC(5,2) NOT NULL,
    fecha_inicio         TIMESTAMP NOT NULL,
    fecha_fin            TIMESTAMP NOT NULL,
    activo               BOOLEAN NOT NULL DEFAULT TRUE,
    created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_promociones_porcentaje
        CHECK (porcentaje_descuento > 0 AND porcentaje_descuento < 100),
    CONSTRAINT chk_promociones_fechas
        CHECK (fecha_fin > fecha_inicio)
);

CREATE INDEX idx_promociones_vigencia
    ON promociones (activo, fecha_inicio, fecha_fin);

CREATE TABLE promocion_productos (
    promocion_id BIGINT NOT NULL REFERENCES promociones(id) ON DELETE CASCADE,
    producto_id  BIGINT NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
    PRIMARY KEY (promocion_id, producto_id)
);

CREATE INDEX idx_promocion_productos_producto_id
    ON promocion_productos (producto_id);

CREATE TABLE promocion_categorias (
    promocion_id BIGINT NOT NULL REFERENCES promociones(id) ON DELETE CASCADE,
    categoria_id BIGINT NOT NULL REFERENCES categorias(id) ON DELETE CASCADE,
    PRIMARY KEY (promocion_id, categoria_id)
);

CREATE INDEX idx_promocion_categorias_categoria_id
    ON promocion_categorias (categoria_id);

-- -----------------------------------------------------------------------------
-- 7. Packs Promocionales (2C), Redenciones de Cupones (3A/3C/4B) y Medio de Pago (5A)
-- -----------------------------------------------------------------------------
CREATE TABLE packs_promocionales (
    id                  BIGSERIAL PRIMARY KEY,
    nombre              VARCHAR(150) NOT NULL,
    descripcion         VARCHAR(500),
    imagen_url          VARCHAR(500),
    tipo_descuento      VARCHAR(20) NOT NULL,
    valor_descuento     NUMERIC(10,2) NOT NULL,
    moneda              VARCHAR(10),
    max_packs_por_orden INTEGER,
    fecha_inicio        TIMESTAMP NOT NULL,
    fecha_fin           TIMESTAMP NOT NULL,
    activo              BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_packs_valor CHECK (valor_descuento > 0),
    CONSTRAINT chk_packs_fechas CHECK (fecha_fin > fecha_inicio)
);

CREATE INDEX idx_packs_promocionales_vigencia
    ON packs_promocionales (activo, fecha_inicio, fecha_fin);

CREATE TABLE pack_promocional_items (
    id                 BIGSERIAL PRIMARY KEY,
    pack_id            BIGINT NOT NULL REFERENCES packs_promocionales(id) ON DELETE CASCADE,
    producto_id        BIGINT NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
    cantidad_requerida INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT chk_pack_item_cantidad CHECK (cantidad_requerida >= 1),
    UNIQUE (pack_id, producto_id)
);

CREATE INDEX idx_pack_promocional_items_producto_id
    ON pack_promocional_items (producto_id);

CREATE TABLE cupon_redenciones (
    id              BIGSERIAL PRIMARY KEY,
    cupon_id        BIGINT NOT NULL REFERENCES cupones(id) ON DELETE CASCADE,
    usuario_id      BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    orden_id        BIGINT NOT NULL REFERENCES ordenes(id) ON DELETE CASCADE,
    codigo_snapshot VARCHAR(50),
    monto_descuento NUMERIC(10,2) NOT NULL DEFAULT 0,
    estado          VARCHAR(20) NOT NULL DEFAULT 'APLICADO',
    creado_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (cupon_id, orden_id)
);

CREATE INDEX idx_cupon_redenciones_usuario_estado
    ON cupon_redenciones (cupon_id, usuario_id, estado);
CREATE INDEX idx_cupon_redenciones_orden_id
    ON cupon_redenciones (orden_id);

CREATE TABLE promociones_medio_pago (
    id                     BIGSERIAL PRIMARY KEY,
    nombre                 VARCHAR(150) NOT NULL,
    descripcion            VARCHAR(500),
    metodo_pago_codigo     VARCHAR(50) NOT NULL,
    porcentaje_descuento   NUMERIC(5,2) NOT NULL,
    moneda                 VARCHAR(10),
    monto_minimo_compra    NUMERIC(10,2),
    monto_maximo_descuento NUMERIC(10,2),
    aplica_sobre_ofertas   BOOLEAN NOT NULL DEFAULT TRUE,
    aplica_con_cupon       BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_inicio           TIMESTAMP NOT NULL,
    fecha_fin              TIMESTAMP NOT NULL,
    activo                 BOOLEAN NOT NULL DEFAULT TRUE,
    created_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_promo_pago_porcentaje CHECK (porcentaje_descuento > 0 AND porcentaje_descuento < 100),
    CONSTRAINT chk_promo_pago_fechas CHECK (fecha_fin > fecha_inicio)
);

CREATE INDEX idx_promociones_medio_pago_vigencia
    ON promociones_medio_pago (metodo_pago_codigo, activo, fecha_inicio, fecha_fin);
