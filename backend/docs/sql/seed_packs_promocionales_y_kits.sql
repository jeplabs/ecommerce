-- =============================================================================
-- Script de carga de Packs Promocionales (16 packs curados) y limpieza de
-- categoría "Packs y Kits" (id = 85) para dejar solo kits físicos de fábrica.
--
-- Seguro de re-ejecutar (idempotente):
--   - No colisiona con IDs existentes en packs_promocionales.
--   - Compatible con perfiles GT (GTQ) y CL (CLP) usando tipo_descuento='PORCENTAJE' y moneda=NULL.
--   - Vigencia activa inmediata independientemente de la zona horaria (-1 día a +1 año).
--
-- Uso:
--   psql -U postgres -d ecommerce_db -f backend/docs/sql/seed_packs_promocionales_y_kits.sql
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Limpiar categoría "Packs y Kits" (categoria_id = 85) y dejar únicamente
--    los 4 kits físicos de fábrica existentes en el catálogo.
-- -----------------------------------------------------------------------------
DELETE FROM producto_categorias
WHERE categoria_id = 85;

INSERT INTO producto_categorias (producto_id, categoria_id)
SELECT p.id, 85
FROM productos p
WHERE p.id IN (
    25, -- DJI Mini 4 Pro Fly More Combo
    28, -- Kit Philips Hue 3 Bulbos + Bridge
    29, -- Sistema Mesh TP-Link Deco X55 3-Pack
    46  -- Kit Ring Alarm 5 Piezas
)
AND EXISTS (SELECT 1 FROM categorias c WHERE c.id = 85)
ON CONFLICT (producto_id, categoria_id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. Insertar 16 packs promocionales curados (idempotente por nombre)
-- -----------------------------------------------------------------------------
WITH seed_packs (nombre, descripcion, tipo_descuento, valor_descuento, max_packs_por_orden) AS (
    VALUES
        -- Computación y Productividad
        (
            'Pack Productividad Ultrabook Pro',
            'Estación de trabajo portátil lista para producir: MacBook Pro 14" M3 Pro, SSD portátil 2TB, cargador GaN 100W y cable USB-C 240W.',
            'PORCENTAJE', 10.00, 1
        ),
        (
            'Pack PC Torre Upgrade & Velocidad',
            'Actualiza el núcleo de tu PC de escritorio: procesador Ryzen 9 7950X, 32GB RAM DDR5 6000MHz y SSD NVMe Gen4 de 2TB.',
            'PORCENTAJE', 12.00, 2
        ),
        -- Telefonía y Tablets
        (
            'Pack Smartphone Premium Protección Total',
            'Equipa tu iPhone 16 Pro Max desde el primer día con funda MagSafe de silicona, cargador GaN 100W y cable USB-C 240W.',
            'PORCENTAJE', 10.00, 2
        ),
        (
            'Pack Smartphone Básico Día a Día',
            'Combo práctico y económico: Samsung Galaxy A55 5G acompañado de cargador rápido GaN 100W y tarjeta MicroSD 512GB.',
            'PORCENTAJE', 12.00, 2
        ),
        (
            'Pack Estudio y Creatividad',
            'Todo lo necesario para estudiar, diseñar y concentrarte: iPad Air M2 11", audífonos Sony WH-1000XM5 ANC y cargador GaN 100W.',
            'PORCENTAJE', 10.00, 2
        ),
        -- Gaming
        (
            'Pack Gamer Pro eSports',
            'Periféricos competitivos de precisión: teclado Logitech G Pro X TKL, mouse inalámbrico Superlight 2, headset SteelSeries Arctis Nova Pro y webcam 4K.',
            'PORCENTAJE', 15.00, 2
        ),
        (
            'Pack Gamer Inicial Portátil',
            'Arranca a jugar desde el primer minuto: laptop HP Victus 16 RTX 4060, mouse inalámbrico Superlight 2 y headset Arctis Nova Pro.',
            'PORCENTAJE', 12.00, 1
        ),
        (
            'Pack Consola PS5 Slim + Almacenamiento 2TB',
            'Amplía tu biblioteca sin borrar juegos: PlayStation 5 Slim 1TB, SSD NVMe Gen4 2TB compatible y headset SteelSeries Arctis Nova Pro.',
            'PORCENTAJE', 10.00, 1
        ),
        (
            'Pack Battlestation Ergonómico',
            'Eleva tu setup de juego o trabajo: monitor curvo Samsung Odyssey G9 49", silla ergonómica Secretlab Titan Evo y webcam Logitech Brio 4K.',
            'PORCENTAJE', 12.00, 1
        ),
        -- TV, Audio y Creación de Contenido
        (
            'Pack Cine en Casa OLED 4K',
            'Experiencia cinematográfica real en tu sala: LG OLED C4 65" 4K, barra de sonido Sonos Arc Dolby Atmos y Apple TV 4K 128GB.',
            'PORCENTAJE', 12.00, 1
        ),
        (
            'Pack Creador Pro Foto & Video',
            'Equipo profesional para rodajes y producción: Sony Alpha A7 IV, micrófono Rode VideoMic Pro+, estabilizador DJI RS 4 y SSD portátil 2TB.',
            'PORCENTAJE', 12.00, 1
        ),
        (
            'Pack Fotografía Inicial DSLR',
            'Ideal para comenzar en foto y video: cámara Canon EOS Rebel T7, micrófono Rode VideoMic Pro+ y 2 tarjetas MicroSD de 512GB.',
            'PORCENTAJE', 10.00, 2
        ),
        -- Hogar Inteligente
        (
            'Pack Seguridad Inteligente Total',
            'Protege cada acceso de tu hogar: Kit Ring Alarm 5 Piezas, cerradura inteligente August Wi-Fi y 2 cámaras exteriores Arlo Pro 5S 2K.',
            'PORCENTAJE', 15.00, 2
        ),
        (
            'Pack Hogar Conectado & Ambiente',
            'Automatiza tu casa con control por voz: Echo Show 8, Kit Philips Hue 3 Bulbos + Bridge, termostato Nest y foco inteligente WiZ.',
            'PORCENTAJE', 12.00, 2
        ),
        -- Redes y Almacenamiento
        (
            'Pack Red Profesional Oficina UniFi',
            'Conectividad empresarial estable y sin cortes: Router Ubiquiti UniFi Dream Machine Pro, 2 Access Points Wi-Fi 6 Pro y Switch PoE 24 puertos.',
            'PORCENTAJE', 12.00, 2
        ),
        (
            'Pack Respaldo y Almacenamiento Pro',
            'Respaldo 3-2-1 para creadores y oficinas: NAS Synology DS923+ 4 bahías, SSD portátil Samsung T9 2TB y HDD Seagate IronWolf 8TB.',
            'PORCENTAJE', 10.00, 2
        )
)
INSERT INTO packs_promocionales (
    nombre,
    descripcion,
    imagen_url,
    tipo_descuento,
    valor_descuento,
    moneda,
    max_packs_por_orden,
    fecha_inicio,
    fecha_fin,
    activo,
    created_at,
    updated_at
)
SELECT
    sp.nombre,
    sp.descripcion,
    NULL,
    sp.tipo_descuento,
    sp.valor_descuento,
    NULL,
    sp.max_packs_por_orden,
    CURRENT_TIMESTAMP - INTERVAL '1 day',
    CURRENT_TIMESTAMP + INTERVAL '1 year',
    TRUE,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM seed_packs sp
WHERE NOT EXISTS (
    SELECT 1
    FROM packs_promocionales existing
    WHERE existing.nombre = sp.nombre
);

-- -----------------------------------------------------------------------------
-- 3. Asociar los ítems de cada pack en pack_promocional_items (idempotente)
-- -----------------------------------------------------------------------------
WITH seed_pack_items (pack_nombre, producto_id, cantidad_requerida) AS (
    VALUES
        -- 1. Pack Productividad Ultrabook Pro
        ('Pack Productividad Ultrabook Pro', 1, 1),
        ('Pack Productividad Ultrabook Pro', 34, 1),
        ('Pack Productividad Ultrabook Pro', 35, 1),
        ('Pack Productividad Ultrabook Pro', 30, 1),

        -- 2. Pack PC Torre Upgrade & Velocidad
        ('Pack PC Torre Upgrade & Velocidad', 5, 1),
        ('Pack PC Torre Upgrade & Velocidad', 8, 1),
        ('Pack PC Torre Upgrade & Velocidad', 10, 1),

        -- 3. Pack Smartphone Premium Protección Total
        ('Pack Smartphone Premium Protección Total', 11, 1),
        ('Pack Smartphone Premium Protección Total', 33, 1),
        ('Pack Smartphone Premium Protección Total', 34, 1),
        ('Pack Smartphone Premium Protección Total', 35, 1),

        -- 4. Pack Smartphone Básico Día a Día
        ('Pack Smartphone Básico Día a Día', 31, 1),
        ('Pack Smartphone Básico Día a Día', 34, 1),
        ('Pack Smartphone Básico Día a Día', 56, 1),

        -- 5. Pack Estudio y Creatividad
        ('Pack Estudio y Creatividad', 12, 1),
        ('Pack Estudio y Creatividad', 34, 1),
        ('Pack Estudio y Creatividad', 16, 1),

        -- 6. Pack Gamer Pro eSports
        ('Pack Gamer Pro eSports', 14, 1),
        ('Pack Gamer Pro eSports', 24, 1),
        ('Pack Gamer Pro eSports', 37, 1),
        ('Pack Gamer Pro eSports', 39, 1),

        -- 7. Pack Gamer Inicial Portátil
        ('Pack Gamer Inicial Portátil', 2, 1),
        ('Pack Gamer Inicial Portátil', 24, 1),
        ('Pack Gamer Inicial Portátil', 37, 1),

        -- 8. Pack Consola PS5 Slim + Almacenamiento 2TB
        ('Pack Consola PS5 Slim + Almacenamiento 2TB', 13, 1),
        ('Pack Consola PS5 Slim + Almacenamiento 2TB', 10, 1),
        ('Pack Consola PS5 Slim + Almacenamiento 2TB', 37, 1),

        -- 9. Pack Battlestation Ergonómico
        ('Pack Battlestation Ergonómico', 15, 1),
        ('Pack Battlestation Ergonómico', 38, 1),
        ('Pack Battlestation Ergonómico', 39, 1),

        -- 10. Pack Cine en Casa OLED 4K
        ('Pack Cine en Casa OLED 4K', 17, 1),
        ('Pack Cine en Casa OLED 4K', 26, 1),
        ('Pack Cine en Casa OLED 4K', 51, 1),

        -- 11. Pack Creador Pro Foto & Video
        ('Pack Creador Pro Foto & Video', 41, 1),
        ('Pack Creador Pro Foto & Video', 42, 1),
        ('Pack Creador Pro Foto & Video', 43, 1),
        ('Pack Creador Pro Foto & Video', 30, 1),

        -- 12. Pack Fotografía Inicial DSLR
        ('Pack Fotografía Inicial DSLR', 40, 1),
        ('Pack Fotografía Inicial DSLR', 42, 1),
        ('Pack Fotografía Inicial DSLR', 56, 2),

        -- 13. Pack Seguridad Inteligente Total
        ('Pack Seguridad Inteligente Total', 46, 1),
        ('Pack Seguridad Inteligente Total', 47, 1),
        ('Pack Seguridad Inteligente Total', 18, 2),

        -- 14. Pack Hogar Conectado & Ambiente
        ('Pack Hogar Conectado & Ambiente', 52, 1),
        ('Pack Hogar Conectado & Ambiente', 28, 1),
        ('Pack Hogar Conectado & Ambiente', 45, 1),
        ('Pack Hogar Conectado & Ambiente', 19, 1),

        -- 15. Pack Red Profesional Oficina UniFi
        ('Pack Red Profesional Oficina UniFi', 49, 1),
        ('Pack Red Profesional Oficina UniFi', 53, 2),
        ('Pack Red Profesional Oficina UniFi', 55, 1),

        -- 16. Pack Respaldo y Almacenamiento Pro
        ('Pack Respaldo y Almacenamiento Pro', 6, 1),
        ('Pack Respaldo y Almacenamiento Pro', 30, 1),
        ('Pack Respaldo y Almacenamiento Pro', 50, 1)
)
INSERT INTO pack_promocional_items (pack_id, producto_id, cantidad_requerida)
SELECT
    pp.id,
    spi.producto_id,
    spi.cantidad_requerida
FROM seed_pack_items spi
JOIN packs_promocionales pp ON pp.nombre = spi.pack_nombre
JOIN productos prod ON prod.id = spi.producto_id
ON CONFLICT (pack_id, producto_id) DO UPDATE
SET cantidad_requerida = EXCLUDED.cantidad_requerida;

-- -----------------------------------------------------------------------------
-- 4. Sincronizar secuencias de PostgreSQL
-- -----------------------------------------------------------------------------
SELECT setval(
    pg_get_serial_sequence('packs_promocionales', 'id'),
    COALESCE((SELECT MAX(id) FROM packs_promocionales), 1),
    true
);

SELECT setval(
    pg_get_serial_sequence('pack_promocional_items', 'id'),
    COALESCE((SELECT MAX(id) FROM pack_promocional_items), 1),
    true
);

COMMIT;
