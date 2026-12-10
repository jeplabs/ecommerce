package com.jeplabs.ecommerce.domain.producto;

import com.jeplabs.ecommerce.domain.categoria.Categoria;
import com.jeplabs.ecommerce.domain.categoria.CategoriaRepository;
import com.jeplabs.ecommerce.domain.categoria.DatosRespuestaCategoria;
import com.jeplabs.ecommerce.domain.promocion.PromocionService;
import com.jeplabs.ecommerce.infra.config.MonedaConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

// Contiene toda la lógica de negocio
@Service
@RequiredArgsConstructor
public class ProductoService {

    private final ProductoRepository productoRepositorio;
    private final PrecioHistorialRepository precioRepositorio;
    private final ProductoImagenRepository imagenRepositorio;
    private final CategoriaRepository categoriaRepositorio;
    private final BusquedaSinonimoService busquedaSinonimoService;

    @Autowired(required = false)
    private MonedaConfig monedaConfig;

    @Autowired(required = false)
    private PromocionService promocionService;

    private PromocionService.ContextoPromocionesVigentes obtenerContextoPromociones() {
        if (promocionService == null) {
            return PromocionService.ContextoPromocionesVigentes.vacio();
        }
        PromocionService.ContextoPromocionesVigentes ctx = promocionService.prepararContextoVigentes();
        return ctx != null ? ctx : PromocionService.ContextoPromocionesVigentes.vacio();
    }

    private Map<String, Set<String>> obtenerMapaSinonimos() {
        if (busquedaSinonimoService == null) {
            return Map.of();
        }
        Map<String, Set<String>> mapa = busquedaSinonimoService.obtenerMapaSinonimos();
        return mapa != null ? mapa : Map.of();
    }

    private DatosPrecio normalizarDatosPrecio(DatosPrecio datos) {
        if (datos == null || monedaConfig == null) {
            return datos;
        }
        return new DatosPrecio(
                monedaConfig.normalizarMonto(datos.precioVenta()),
                monedaConfig.normalizarMonto(datos.precioCosto()),
                datos.moneda()
        );
    }

    // Listado público con paginación con Pageable y filtros
    @Transactional(readOnly = true)
    public Page<DatosRespuestaProducto> listar(String nombre, Long categoriaId, Pageable pageable) {
        FiltroCategoria filtro = resolverFiltroCategoria(categoriaId);
        if (filtro.categoriaInexistente()) {
            return Page.empty(pageable);
        }
        ProductoBuscador.ConsultaBusqueda consulta = ProductoBuscador.prepararConsulta(nombre, obtenerMapaSinonimos());
        List<Producto> productosBase = productoRepositorio.buscarActivosSinPaginacion(
                null, filtro.filtrar(), filtro.categoriaIds());

        Map<Long, Integer> puntajes = new HashMap<>();
        List<Producto> productos;
        if (consulta.estaVacia()) {
            productos = new ArrayList<>(productosBase);
        } else {
            productos = new ArrayList<>();
            for (Producto p : productosBase) {
                int score = ProductoBuscador.calcularRelevancia(p, consulta);
                if (score > 0) {
                    puntajes.put(p.getId(), score);
                    productos.add(p);
                }
            }
        }

        ordenarProductos(productos, pageable.getSort(), puntajes, !consulta.estaVacia(), null);
        PromocionService.ContextoPromocionesVigentes contextoPromo = obtenerContextoPromociones();
        List<DatosRespuestaProducto> content = sublistaPaginada(productos, pageable)
                .stream()
                .map(p -> new DatosRespuestaProducto(p, contextoPromo))
                .toList();
        return new PageImpl<>(content, pageable, productos.size());
    }

    // Sobrecarga retrocompatible
    @Transactional(readOnly = true)
    public DatosRespuestaCatalogoPage listarFacetado(
            String nombre,
            Long categoriaId,
            Double precioMin,
            Double precioMax,
            org.springframework.util.MultiValueMap<String, String> params,
            Pageable pageable) {
        return listarFacetado(nombre, categoriaId, precioMin, precioMax, null, params, pageable);
    }

    // Listado público avanzado con facetas, búsqueda multicampo con sinónimos, jerarquía, promociones y ordenamiento global multi-página
    @Transactional(readOnly = true)
    public DatosRespuestaCatalogoPage listarFacetado(
            String nombre,
            Long categoriaId,
            Double precioMin,
            Double precioMax,
            Boolean enPromocion,
            org.springframework.util.MultiValueMap<String, String> params,
            Pageable pageable) {

        FiltroCategoria filtro = resolverFiltroCategoria(categoriaId);
        if (filtro.categoriaInexistente()) {
            return new DatosRespuestaCatalogoPage(
                    List.of(),
                    pageable.getPageNumber(),
                    pageable.getPageSize(),
                    0,
                    0,
                    true,
                    true,
                    java.util.Map.of()
            );
        }

        ProductoBuscador.ConsultaBusqueda consulta = ProductoBuscador.prepararConsulta(nombre, obtenerMapaSinonimos());

        // 1. Base filtrada desde BD por estado y categoría (sin LIKE restrictivo para no descartar sinónimos ni categorías)
        List<Producto> productosBase = productoRepositorio.buscarActivosSinPaginacion(
                null, filtro.filtrar(), filtro.categoriaIds());

        PromocionService.ContextoPromocionesVigentes contextoPromo = obtenerContextoPromociones();

        // 2. Filtros dinámicos en memoria (búsqueda multicampo + relevancia, precio, promoción y specs)
        Map<Long, Integer> puntajesRelevancia = new HashMap<>();
        List<Producto> filtrados = new ArrayList<>();
        for (Producto p : productosBase) {
            boolean matches = true;

            if (!consulta.estaVacia()) {
                int score = ProductoBuscador.calcularRelevancia(p, consulta);
                if (score <= 0) {
                    continue;
                }
                puntajesRelevancia.put(p.getId(), score);
            }

            BigDecimal precioBaseActual = obtenerPrecioVentaActual(p);
            if (Boolean.TRUE.equals(enPromocion)) {
                if (!contextoPromo.calcularParaProducto(p, precioBaseActual).tienePromocion()) {
                    continue;
                }
            }

            if (precioMin != null || precioMax != null) {
                BigDecimal precioEfectivo = contextoPromo.obtenerPrecioEfectivo(p, precioBaseActual);
                if (precioMin != null && precioEfectivo.compareTo(BigDecimal.valueOf(precioMin)) < 0) matches = false;
                if (precioMax != null && precioEfectivo.compareTo(BigDecimal.valueOf(precioMax)) > 0) matches = false;
            }

            if (matches && params != null) {
                for (java.util.Map.Entry<String, java.util.List<String>> entry : params.entrySet()) {
                    String key = entry.getKey();
                    if (isReservedParam(key)) continue;

                    java.util.List<String> validValues = entry.getValue();
                    if (validValues == null || validValues.isEmpty()) continue;

                    String prodValue = null;
                    if (p.getSpecs() != null && p.getSpecs().containsKey(key)) {
                        prodValue = String.valueOf(p.getSpecs().get(key));
                    }
                    if (prodValue == null) {
                        matches = false;
                        break;
                    }

                    String matchVal = normalizeSpecMatch(prodValue);
                    boolean specMatched = false;
                    for (String val : validValues) {
                        if (normalizeSpecMatch(val).equals(matchVal)) {
                            specMatched = true;
                            break;
                        }
                    }
                    if (!specMatched) {
                        matches = false;
                        break;
                    }
                }
            }

            if (matches) filtrados.add(p);
        }

        // 3. Cálculo de Facetas sobre los resultados filtrados
        java.util.Map<String, java.util.Map<String, DatosRespuestaFaceta>> tempFacets = new java.util.HashMap<>();
        for (Producto p : filtrados) {
            if (p.getSpecs() != null) {
                p.getSpecs().forEach((key, rawValue) -> {
                    String displayLabel = normalizeSpecDisplay(rawValue);
                    String matchValue = normalizeSpecMatch(rawValue);
                    if (!matchValue.isEmpty()) {
                        tempFacets.computeIfAbsent(key, k -> new java.util.HashMap<>())
                                .compute(matchValue, (mVal, faceta) -> {
                                    if (faceta == null) {
                                        return new DatosRespuestaFaceta(matchValue, displayLabel, 1);
                                    } else {
                                        return new DatosRespuestaFaceta(matchValue, displayLabel, faceta.count() + 1);
                                    }
                                });
                    }
                });
            }
        }

        java.util.Map<String, List<DatosRespuestaFaceta>> finalFacets = new java.util.HashMap<>();
        tempFacets.forEach((key, map) -> {
            List<DatosRespuestaFaceta> list = new ArrayList<>(map.values());
            list.sort(java.util.Comparator.comparing(DatosRespuestaFaceta::displayLabel));
            finalFacets.put(key, list);
        });

        // 4. Ordenamiento global antes de cortar la página (relevancia automática si hay búsqueda sin sort explícito)
        ordenarProductos(filtrados, pageable.getSort(), puntajesRelevancia, !consulta.estaVacia(), contextoPromo);

        // 5. Paginación Manual sobre la lista ya ordenada
        int totalElements = filtrados.size();
        List<Producto> paginatedList = sublistaPaginada(filtrados, pageable);
        int start = pageable.isPaged() ? (int) pageable.getOffset() : 0;
        int end = start + paginatedList.size();

        int pageSize = pageable.isPaged() && pageable.getPageSize() > 0 ? pageable.getPageSize() : Math.max(totalElements, 1);
        int totalPages = pageable.isPaged() && pageable.getPageSize() > 0
                ? (int) Math.ceil((double) totalElements / pageable.getPageSize())
                : (totalElements == 0 ? 0 : 1);
        boolean isFirst = !pageable.isPaged() || pageable.getPageNumber() == 0;
        boolean isLast = end >= totalElements;

        List<DatosRespuestaProducto> content = paginatedList.stream()
                .map(p -> new DatosRespuestaProducto(p, contextoPromo))
                .toList();

        return new DatosRespuestaCatalogoPage(
                content,
                pageable.isPaged() ? pageable.getPageNumber() : 0,
                pageable.isPaged() ? pageSize : totalElements,
                totalElements,
                totalPages,
                isFirst,
                isLast,
                finalFacets
        );
    }

    private boolean isReservedParam(String key) {
        return java.util.Set.of("search", "nombre", "categoriaId", "precioMin", "precioMax", "enPromocion", "page", "size", "sort").contains(key);
    }

    private String normalizeSpecDisplay(Object raw) {
        if (raw == null) return "";
        return String.valueOf(raw).trim().replaceAll("\\s+", " ");
    }

    private String normalizeSpecMatch(Object raw) {
        return normalizeSpecDisplay(raw).replaceAll("\\s", "");
    }

    // Validación para el endpoint público, lista solo productos que estén activos
    @Transactional(readOnly = true)
    public DatosRespuestaProducto buscarPorId(Long id) {
        return new DatosRespuestaProducto(buscarProductoActivo(id), obtenerContextoPromociones());
    }

    // Validación para el endpoint público, lista producto con sku si producto esta activo
    @Transactional(readOnly = true)
    public DatosRespuestaProducto buscarPorSku(String sku) {
        Producto producto = productoRepositorio.findBySku(sku)
                .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado con SKU: " + sku));
        if (!producto.getEstado().esVisibleParaCliente()) {
            throw new IllegalArgumentException("Producto no encontrado con SKU: " + sku);
        }
        return new DatosRespuestaProducto(producto, obtenerContextoPromociones());
    }

    // Validación para el endpoint público, lista producto con slug si producto esta activo
    @Transactional(readOnly = true)
    public DatosRespuestaProducto buscarPorSlug(String slug) {
        Producto producto = productoRepositorio.findBySlug(slug)
                .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado con slug: " + slug));
        if (!producto.getEstado().esVisibleParaCliente()) {
            throw new IllegalArgumentException("Producto no encontrado con slug: " + slug);
        }
        return new DatosRespuestaProducto(producto, obtenerContextoPromociones());
    }

    // Vista admin con precio de costo y margen
    @Transactional(readOnly = true)
    public DatosRespuestaProductoAdmin buscarAdminPorId(Long id) {
        return new DatosRespuestaProductoAdmin(buscarProducto(id), obtenerContextoPromociones());
    }

    // Al crear un producto, registra el precio inicial en el historial.
    @Transactional
    public DatosRespuestaProducto crear(DatosCrearProducto datos) {
        if (productoRepositorio.existsBySku(datos.sku())) {
            throw new IllegalArgumentException("Ya existe un producto con ese SKU");
        }

        List<Categoria> categorias = obtenerCategorias(datos.categoriaIds());
        Producto producto = new Producto(datos, categorias);
        productoRepositorio.save(producto);

        // Registrar precio inicial en el historial
        PrecioHistorial precio = new PrecioHistorial(producto, normalizarDatosPrecio(datos.precio()));
        precioRepositorio.save(precio);

        // Registrar imágenes si las hay
        if (datos.imagenesUrl() != null && !datos.imagenesUrl().isEmpty()) {
            for (int i = 0; i < datos.imagenesUrl().size(); i++) {
                boolean esPrincipal = i == 0; // primera imagen es la principal
                imagenRepositorio.save(new ProductoImagen(producto, datos.imagenesUrl().get(i), esPrincipal));
            }
        }

        return new DatosRespuestaProducto(productoRepositorio.findById(producto.getId()).orElseThrow());
    }

    // Al actualizar el precio cierra el precio anterior y abre uno nuevo.
    @Transactional
    public DatosRespuestaProducto actualizar(Long id, DatosActualizarProducto datos) {
        Producto producto = buscarProducto(id);
        producto.actualizar(datos);

        if (datos.categoriaIds() != null && !datos.categoriaIds().isEmpty()) {
            List<Categoria> categorias = obtenerCategorias(datos.categoriaIds());
            producto.getCategorias().clear();
            producto.getCategorias().addAll(categorias);
        }

        return new DatosRespuestaProducto(producto);
    }

    // Actualizar precio: cierra el actual y abre uno nuevo
    @Transactional
    public DatosRespuestaProductoAdmin actualizarPrecio(Long id, DatosPrecio datos) {
        Producto producto = buscarProducto(id);

        // Cerrar precio actual
        precioRepositorio.findByProductoIdAndFechaFinIsNull(id)
                .ifPresent(precio -> {
                    precio.cerrar();
                    precioRepositorio.save(precio);
                });

        // Abrir nuevo precio
        PrecioHistorial nuevoPrecio = new PrecioHistorial(producto, normalizarDatosPrecio(datos));
        precioRepositorio.save(nuevoPrecio);

        return new DatosRespuestaProductoAdmin(productoRepositorio.findById(id).orElseThrow());
    }

    // Cambiar el estado de un producto
    @Transactional
    public DatosRespuestaProductoAdmin cambiarEstado(Long id, DatosActualizarEstado datos) {
        Producto producto = buscarProducto(id);
        producto.cambiarEstado(datos.estado());
        return new DatosRespuestaProductoAdmin(producto);
    }

    // Borrado lógico, es decir DESCONTINUADO
    @Transactional
    public void descontinuar(Long id) {
        Producto producto = buscarProducto(id);
        producto.descontinuar();
    }

    // Para endpoints públicos - solo productos por estado DISPONIBLE y SIN_STOCK
    private Producto buscarProductoActivo(Long id) {
        Producto producto = buscarProducto(id);
        if (!producto.getEstado().esVisibleParaCliente()) {
            throw new IllegalArgumentException("Producto no encontrado con ID: " + id);
        }
        return producto;
    }

    // Para admin - devuelve cualquier producto activo o no
    private Producto buscarProducto(Long id) {
        return productoRepositorio.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado con ID: " + id));
    }

    // Para admin - devuelve lista paginada de todos los productos con búsqueda multicampo, ordenamiento global y jerarquía
    @Transactional(readOnly = true)
    public Page<DatosRespuestaProductoAdmin> listarAdmin(
            String nombre, Long categoriaId, EstadoProducto estado, Pageable pageable) {
        FiltroCategoria filtro = resolverFiltroCategoria(categoriaId);
        if (filtro.categoriaInexistente()) {
            return Page.empty(pageable);
        }

        String nombreFiltro = (nombre != null && !nombre.isBlank()) ? nombre.trim() : null;
        String estadoStr = estado != null ? estado.name() : null;
        ProductoBuscador.ConsultaBusqueda consulta = ProductoBuscador.prepararConsulta(nombreFiltro, obtenerMapaSinonimos());

        // Si es un único término sin espacios ni sinónimos, aprovecha también el filtro SQL multicampo;
        // si es multi-palabra o tiene sinónimos, filtra en Java para evitar falsos negativos.
        String paramSql = (nombreFiltro != null
                && !nombreFiltro.contains(" ")
                && consulta.tokens().size() == 1
                && !consulta.tokens().get(0).tieneSinonimos())
                ? nombreFiltro
                : null;

        List<Producto> productosBase = productoRepositorio.buscarTodosAdminSinPaginacion(
                paramSql, filtro.filtrar(), filtro.categoriaIds(), estadoStr);

        Map<Long, Integer> puntajes = new HashMap<>();
        List<Producto> productos;
        if (consulta.estaVacia()) {
            productos = new ArrayList<>(productosBase);
        } else {
            productos = new ArrayList<>();
            for (Producto p : productosBase) {
                int score = ProductoBuscador.calcularRelevancia(p, consulta);
                if (score > 0) {
                    puntajes.put(p.getId(), score);
                    productos.add(p);
                }
            }
        }

        ordenarProductos(productos, pageable.getSort(), puntajes, !consulta.estaVacia(), null);

        PromocionService.ContextoPromocionesVigentes contextoPromo = obtenerContextoPromociones();
        List<DatosRespuestaProductoAdmin> content = sublistaPaginada(productos, pageable)
                .stream()
                .map(p -> new DatosRespuestaProductoAdmin(p, contextoPromo))
                .toList();

        return new PageImpl<>(content, pageable, productos.size());
    }

    private record FiltroCategoria(boolean filtrar, List<Long> categoriaIds, boolean categoriaInexistente) {}

    private FiltroCategoria resolverFiltroCategoria(Long categoriaId) {
        if (categoriaId == null) {
            return new FiltroCategoria(false, List.of(-1L), false);
        }
        return categoriaRepositorio.findById(categoriaId)
                .map(categoria -> {
                    List<Long> ids = new ArrayList<>();
                    recolectarIdsCategoria(categoria, ids, new HashSet<>());
                    return new FiltroCategoria(true, ids, false);
                })
                .orElseGet(() -> new FiltroCategoria(true, List.of(-1L), true));
    }

    private void recolectarIdsCategoria(Categoria categoria, List<Long> ids, Set<Long> visitados) {
        if (categoria == null || categoria.getId() == null || !visitados.add(categoria.getId())) {
            return;
        }
        ids.add(categoria.getId());
        if (categoria.getSubcategorias() != null) {
            for (Categoria subcategoria : categoria.getSubcategorias()) {
                recolectarIdsCategoria(subcategoria, ids, visitados);
            }
        }
    }

    private void ordenarProductos(
            List<Producto> productos,
            Sort sort,
            Map<Long, Integer> puntajesRelevancia,
            boolean tieneBusqueda,
            PromocionService.ContextoPromocionesVigentes contextoPromo) {
        if (productos.size() <= 1) {
            return;
        }
        Comparator<Producto> comparador = null;
        if (sort != null && sort.isSorted()) {
            for (Sort.Order order : sort) {
                String prop = order.getProperty() == null ? "" : order.getProperty().trim().toLowerCase(Locale.ROOT);
                Comparator<Producto> c = (prop.equals("relevancia") || prop.equals("relevance"))
                        ? Comparator.comparingInt(p -> puntajesRelevancia != null
                                ? puntajesRelevancia.getOrDefault(p.getId(), 0)
                                : 0)
                        : comparadorPorPropiedad(order.getProperty(), contextoPromo);
                if (order.isDescending()) {
                    c = c.reversed();
                }
                comparador = comparador == null ? c : comparador.thenComparing(c);
            }
        }
        if (comparador == null) {
            if (tieneBusqueda && puntajesRelevancia != null && !puntajesRelevancia.isEmpty()) {
                comparador = Comparator.<Producto>comparingInt(
                        p -> puntajesRelevancia.getOrDefault(p.getId(), 0))
                        .reversed()
                        .thenComparing(comparadorPorPropiedad("nombre", contextoPromo));
            } else {
                comparador = comparadorPorPropiedad("nombre", contextoPromo);
            }
        }
        comparador = comparador.thenComparing(Producto::getId, Comparator.nullsLast(Comparator.naturalOrder()));
        productos.sort(comparador);
    }

    private Comparator<Producto> comparadorPorPropiedad(
            String property,
            PromocionService.ContextoPromocionesVigentes contextoPromo) {
        String prop = property == null ? "nombre" : property.trim().toLowerCase(Locale.ROOT);
        return switch (prop) {
            case "precioventa", "precio", "price" ->
                    Comparator.comparing(p -> contextoPromo != null
                            ? contextoPromo.obtenerPrecioEfectivo(p, obtenerPrecioVentaActual(p))
                            : obtenerPrecioVentaActual(p));
            case "preciocosto" ->
                    Comparator.comparing(ProductoService::obtenerPrecioCostoActual);
            case "margenporcentaje", "margen" ->
                    Comparator.comparing(ProductoService::obtenerMargenActual);
            case "createdat", "fecha", "masrecientes", "recientes" ->
                    Comparator.comparing(Producto::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder()));
            case "updatedat" ->
                    Comparator.comparing(Producto::getUpdatedAt, Comparator.nullsLast(Comparator.naturalOrder()));
            case "stock" ->
                    Comparator.comparing(Producto::getStock, Comparator.nullsLast(Comparator.naturalOrder()));
            case "sku" ->
                    Comparator.comparing(p -> p.getSku() != null ? p.getSku() : "", String.CASE_INSENSITIVE_ORDER);
            case "estado" ->
                    Comparator.comparing(p -> p.getEstado() != null ? p.getEstado().name() : "");
            case "id" ->
                    Comparator.comparing(Producto::getId, Comparator.nullsLast(Comparator.naturalOrder()));
            default ->
                    Comparator.comparing(p -> p.getNombre() != null ? p.getNombre() : "", String.CASE_INSENSITIVE_ORDER);
        };
    }

    private static BigDecimal obtenerPrecioVentaActual(Producto producto) {
        return obtenerValorPrecioActivo(producto, PrecioHistorial::getPrecioVenta);
    }

    private static BigDecimal obtenerPrecioCostoActual(Producto producto) {
        return obtenerValorPrecioActivo(producto, PrecioHistorial::getPrecioCosto);
    }

    private static BigDecimal obtenerMargenActual(Producto producto) {
        return obtenerValorPrecioActivo(producto, PrecioHistorial::calcularMargen);
    }

    private static BigDecimal obtenerValorPrecioActivo(
            Producto producto, Function<PrecioHistorial, BigDecimal> extractor) {
        return producto.getPrecios().stream()
                .filter(p -> p.getFechaFin() == null)
                .map(extractor)
                .findFirst()
                .orElse(BigDecimal.ZERO);
    }

    private <T> List<T> sublistaPaginada(List<T> items, Pageable pageable) {
        if (pageable == null || pageable.isUnpaged()) {
            return items;
        }
        int totalElements = items.size();
        int start = (int) Math.min(pageable.getOffset(), totalElements);
        int end = Math.min(start + pageable.getPageSize(), totalElements);
        return start < end ? items.subList(start, end) : List.of();
    }

    // Admin - listar categorías
    private List<Categoria> obtenerCategorias(List<Long> ids) {
        List<Categoria> categorias = categoriaRepositorio.findAllById(ids);
        if (categorias.size() != ids.size()) {
            throw new IllegalArgumentException("Una o más categorías no existen");
        }
        return categorias;
    }

    // Listar todas las imágenes de un producto
    public List<DatosRespuestaImagen> listarImagenes(Long productoId) {
        buscarProductoActivo(productoId); // verifica que el producto exista y este activo
        return imagenRepositorio.findByProductoIdOrderByPrincipalDesc(productoId)
                .stream()
                .map(DatosRespuestaImagen::new)
                .toList();
    }

    // Listar todas las imágenes de un producto (vista admin, sin importar estado)
    @Transactional(readOnly = true)
    public List<DatosRespuestaImagen> listarImagenesAdmin(Long productoId) {
        buscarProducto(productoId);
        return imagenRepositorio.findByProductoIdOrderByPrincipalDesc(productoId)
                .stream()
                .map(DatosRespuestaImagen::new)
                .toList();
    }

    // Agregar imágenes a un producto existente
    @Transactional
    public List<DatosRespuestaImagen> agregarImagenes(Long productoId, DatosAgregarImagenes datos) {
        Producto producto = buscarProducto(productoId);

        boolean tienePrincipal = !imagenRepositorio.findByProductoIdOrderByPrincipalDesc(productoId).isEmpty();

        List<ProductoImagen> nuevas = new ArrayList<>();
        for (int i = 0; i < datos.imagenesUrl().size(); i++) {
            // Si el producto no tenía imágenes, la primera nueva será la principal
            boolean esPrincipal = !tienePrincipal && i == 0;
            nuevas.add(new ProductoImagen(producto, datos.imagenesUrl().get(i), esPrincipal));
        }

        imagenRepositorio.saveAll(nuevas);
        return nuevas.stream().map(DatosRespuestaImagen::new).toList();
    }

    // Cambiar imagen principal
    @Transactional
    public DatosRespuestaImagen cambiarImagenPrincipal(Long productoId, Long imagenId) {
        buscarProducto(productoId);

        ProductoImagen imagen = imagenRepositorio.findByIdAndProductoId(imagenId, productoId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Imagen no encontrada con ID: " + imagenId + " para el producto: " + productoId));

        // Quitar principal de todas y asignarla a la seleccionada
        imagenRepositorio.resetearPrincipal(productoId);
        imagen.marcarComoPrincipal();

        return new DatosRespuestaImagen(imagen);
    }

    // Eliminar imagen
    @Transactional
    public void eliminarImagen(Long productoId, Long imagenId) {
        buscarProducto(productoId);

        ProductoImagen imagen = imagenRepositorio.findByIdAndProductoId(imagenId, productoId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Imagen no encontrada con ID: " + imagenId + " para el producto: " + productoId));

        if (imagen.isPrincipal()) {
            throw new IllegalArgumentException(
                    "No puedes eliminar la imagen principal, primero asigna otra como principal");
        }

        imagenRepositorio.delete(imagen);
    }

    // Listar categorías de un producto
    public List<DatosRespuestaCategoria> listarCategorias(Long productoId) {
        Producto producto = buscarProductoActivo(productoId);
        return producto.getCategorias()
                .stream()
                .map(DatosRespuestaCategoria::new)
                .toList();
    }

    // Agregar categorías a un producto existente
    @Transactional
    public DatosRespuestaProducto agregarCategorias(Long productoId, DatosActualizarCategorias datos) {
        Producto producto = buscarProducto(productoId);

        List<Categoria> nuevasCategorias = obtenerCategorias(datos.categoriaIds());

        // Agrega solo las que no tiene ya asignadas
        nuevasCategorias.stream()
                .filter(c -> !producto.getCategorias().contains(c))
                .forEach(producto.getCategorias()::add);

        return new DatosRespuestaProducto(producto);
    }

    // Quitar categorías de un producto
    @Transactional
    public DatosRespuestaProducto quitarCategorias(Long productoId, DatosActualizarCategorias datos) {
        Producto producto = buscarProducto(productoId);

        List<Categoria> categoriasAQuitar = obtenerCategorias(datos.categoriaIds());

        // Verifica que no quede sin ninguna categoría
        long categoriasRestantes = producto.getCategorias().stream()
                .filter(c -> !categoriasAQuitar.contains(c))
                .count();

        if (categoriasRestantes == 0) {
            throw new IllegalArgumentException(
                    "El producto debe pertenecer al menos a una categoría");
        }

        producto.getCategorias().removeAll(categoriasAQuitar);
        return new DatosRespuestaProducto(producto);
    }

    // Reemplazar todas las categorías de un producto
    @Transactional
    public DatosRespuestaProducto reemplazarCategorias(Long productoId, DatosActualizarCategorias datos) {
        Producto producto = buscarProducto(productoId);

        List<Categoria> nuevasCategorias = obtenerCategorias(datos.categoriaIds());
        producto.getCategorias().clear();
        producto.getCategorias().addAll(nuevasCategorias);

        return new DatosRespuestaProducto(producto);
    }
}