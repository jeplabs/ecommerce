Aquí tienes el diagnóstico arquitectónico (estándares e-commerce 2027) y la propuesta concreta de packs basada en los **productos reales de tu catálogo** (`V4__seed_productos_dev.sql`). No modifiqué ningún archivo aún; espero tu confirmación.

---

## Parte 1: Cómo integrar «Packs y Kits» en el Catálogo (Estándar 2027)

### Comparativa de alternativas

| Estrategia | Veredicto | Por qué |
| --- | :---: | --- |
| **A. Crear un "producto falso" en `productos` para cada pack** | ❌ Evitar | Rompe la arquitectura 2C (packs virtuales). Duplica SKUs, desincroniza stock real cuando se vende un componente suelto y obliga a mantener precios en dos lugares. |
| **B. Solo asociar productos sueltos a la categoría `Packs y Kits`** | ⚠️ Confuso | Quien entra a *Ofertas → Packs y Kits* espera ver **combos armados con precio de pack y CTA directo**, no productos individuales donde recién al entrar a la ficha descubre que hay un pack. |
| **C. Vista híbrida dedicada para `packs-y-kits` (Recomendada)** | ✅ **Estándar 2027** | Usado por Best Buy, PcComponentes y Mercado Libre: mantiene cero SKUs duplicados en BD y convierte la ruta `/categoria/.../packs-y-kits` en un escaparate real de combos. |

### Cómo funcionaría la Opción C (sin tocar el backend)
En `CategoryProductsView.tsx`, cuando el último segmento sea **`packs-y-kits`**:
1. **Bloque principal — «Packs Promocionales» (`GET /api/packs`):**
   - Renderiza directamente las `PackCard` vigentes (en grilla responsiva de 2 o 3 columnas, o bandas horizontales), con **chips de filtro rápido por temática** en cliente (*Todos · Gaming · Computación · Móvil · Audio/Video · Hogar · Redes*) y botón 1-clic **"Agregar pack al carrito"**.
   - **Opcional (muy útil si el pack tiene 3–4 productos):** un botón discreto *"Ver detalle"* en cada card que abre un **modal con el desglose completo** (foto, precio individual, ahorro, stock disponible del combo y enlaces a cada ficha de producto), sin crear rutas ni productos falsos en BD.
2. **Bloque secundario — «Kits de fábrica» (catálogo real de categoría `85`):**
   - Limpiar en SQL los productos aleatorios que hoy están en la categoría `85` (`Packs y Kits`) y dejar asociados ahí **únicamente productos que ya vienen en formato kit/combo de fábrica** (ej. *DJI Mini 4 Pro Fly More Combo*, *Kit Philips Hue 3 Bulbos + Bridge*, *Kit Ring Alarm 5 Piezas*, *Sistema Mesh TP-Link Deco X55 3-Pack*).
   - Así, si hay kits físicos se muestran debajo bajo el título *"Kits de fábrica"*; si no, solo se ven los packs promocionales.

---

## Parte 2: Propuesta de Packs sobre tu catálogo real

Todos los IDs están verificados en `V4__seed_productos_dev.sql` (con stock disponible y compatibilidad técnica real entre productos):

### 1. Computación
1. **Pack Productividad Ultrabook Pro** *(10% OFF)*
   - `ID 1` Notebook Dell Ultrabook Pro Plus 14 2-en-1 + `ID 34` Cargador Anker Prime 67W GaN + `ID 35` Cable USB-C Anker 140W + `ID 30` SSD Portátil Samsung T7 Shield 2TB
2. **Pack PC Torre Upgrade & Velocidad** *(12% OFF)*
   - `ID 5` PC Armado Code 5 Ryzen 5 5600GT + `ID 8` RAM 8GB DDR4 Kingston Fury RGB + `ID 10` SSD NVMe WD_BLACK SN850P 1TB

### 2. Smartphones y Tablets
3. **Pack Smartphone Premium Protección Total (iPhone 16 Pro Max)** *(10% OFF)*
   - `ID 11` Apple iPhone 16 Pro Max 256GB + `ID 33` Funda Spigen Tough Armor MagFit + `ID 34` Cargador Anker Prime 67W GaN + `ID 35` Cable USB-C Anker 140W
4. **Pack Smartphone Básico / Día a Día** *(12% OFF)*
   - `ID 31` Motorola Moto G24 Power 256GB + `ID 34` Cargador Anker Prime 67W GaN + `ID 56` MicroSD SanDisk Extreme PRO 256GB
5. **Pack Estudio y Creatividad (iPad Air M2)** *(10% OFF)*
   - `ID 12` Apple iPad Air 11" M2 128GB + `ID 34` Cargador Anker Prime 67W GaN + `ID 16` Audífonos Sony WH-1000XM5

### 3. Gaming
6. **Pack Gamer Pro eSports (Periféricos)** *(15% OFF)*
   - `ID 14` Teclado Logitech G PRO X TKL + `ID 24` Mouse Logitech G PRO X SUPERLIGHT 2 + `ID 37` Audífonos Razer BlackShark V2 Pro + `ID 39` Torres RGB Corsair iCUE LT100
7. **Pack Gamer Inicial Portátil (HP Victus)** *(12% OFF)*
   - `ID 2` Notebook Gamer HP Victus Ryzen 7 RTX 4050 + `ID 24` Mouse Logitech G PRO X SUPERLIGHT 2 + `ID 37` Audífonos Razer BlackShark V2 Pro
8. **Pack Consola PS5 Slim + Almacenamiento 2TB** *(10% OFF)*
   - `ID 13` PlayStation 5 Slim Digital 1TB + `ID 10` SSD NVMe WD_BLACK SN850P 1TB *(licencia oficial PS5)* + `ID 37` Audífonos Razer BlackShark V2 Pro
9. **Pack Battlestation Ergonómico** *(12% OFF)*
   - `ID 15` Silla Secretlab TITAN Evo + `ID 38` Escritorio Eléctrico Eureka Ergonomic 60" + `ID 39` Torres RGB Corsair iCUE LT100

### 4. Audio, Video y Foto
10. **Pack Cine en Casa OLED 4K** *(12% OFF)*
    - `ID 17` Smart TV LG OLED EVO C4 55" 144Hz + `ID 26` Barra de Sonido Sonos Beam Gen 2 Dolby Atmos + `ID 51` Soporte Articulado Sanus 42"-90"
11. **Pack Creador Pro (Foto & Video)** *(12% OFF)*
    - `ID 41` Cámara Mirrorless Sony Alpha A7 IV + `ID 42` Trípode Manfrotto Befree + `ID 43` Micrófono Shure MV7+ + `ID 30` SSD Portátil Samsung T7 Shield 2TB
12. **Pack Fotografía Inicial DSLR** *(10% OFF)*
    - `ID 40` Cámara DSLR Canon EOS Rebel T7 18-55mm + `ID 42` Trípode Manfrotto Befree + `ID 56` MicroSD SanDisk Extreme PRO 256GB *(×2)*

### 5. Hogar Inteligente
13. **Pack Seguridad Inteligente Total** *(15% OFF)*
    - `ID 46` Kit Ring Alarm 5 Piezas + `ID 47` Cerradura Yale Assure Lock 2 Wi-Fi + `ID 18` Cámara IP TP-Link Tapo C210 *(×2)*
14. **Pack Hogar Conectado & Ambiente** *(12% OFF)*
    - `ID 52` Google Nest Hub 2da Gen + `ID 28` Kit Philips Hue 3 Bulbos + Bridge + `ID 45` Aqara Hub M3 Matter + `ID 19` Robot Aspirador Xiaomi X20+

### 6. Redes y Conectividad
15. **Pack Red Profesional Oficina UniFi** *(12% OFF)*
    - `ID 49` Switch Ubiquiti UniFi Lite 16 PoE + `ID 53` Access Point UniFi 6 Plus *(×2)* + `ID 55` Bobina Cable UTP Cat 6 Panduit 305m
16. **Pack Respaldo y Almacenamiento Pro** *(10% OFF)*
    - `ID 6` Servidor NAS QNAP 8-Bay + `ID 30` SSD Portátil Samsung T7 Shield 2TB + `ID 50` Disco Externo WD My Passport 5TB

---

### Cómo podemos proceder cuando me confirmes
1. **Frontend:** adaptar `CategoryProductsView` para que `/categoria/ofertas-y-mas/ofertas/packs-y-kits` muestre la grilla de packs vigentes (con modal de detalle opcional y sección secundaria de *Kits de fábrica*) y limitar el Home a los primeros 3–6 packs destacados con enlace *"Ver todos los packs"* hacia esa categoría.
2. **SQL:** generar un script SQL limpio e idempotente para:
   - Insertar los packs confirmados (`packs_promocion` + `pack_promocion_items`) con vigencia activa y reiniciar secuencias.
   - Limpiar productos aleatorios de la categoría `85` (`Packs y Kits`) dejando solo los kits físicos de fábrica (`IDs 25, 28, 29, 46`).

¿Te parece bien la **Opción C** (con o sin el modal de detalle) y confirmas los **16 packs** o prefieres recortar/ajustar alguno?
