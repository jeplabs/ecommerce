package com.jeplabs.ecommerce.domain.promocion;

import com.jeplabs.ecommerce.domain.categoria.Categoria;
import com.jeplabs.ecommerce.domain.categoria.CategoriaRepository;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.producto.ProductoRepository;
import com.jeplabs.ecommerce.infra.config.MonedaConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Objects;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class PromocionService {

    private final PromocionRepository promocionRepositorio;
    private final ProductoRepository productoRepositorio;
    private final CategoriaRepository categoriaRepositorio;

    @Autowired(required = false)
    private MonedaConfig monedaConfig;

    @Transactional(readOnly = true)
    public List<DatosRespuestaPromocion> listarVigentes() {
        LocalDateTime ahora = ahoraActual();
        return promocionRepositorio.findVigentes(ahora)
                .stream()
                .map(p -> new DatosRespuestaPromocion(p, ahora))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DatosRespuestaPromocion> listarAdmin(EstadoVigenciaPromocion estado) {
        LocalDateTime ahora = ahoraActual();
        return promocionRepositorio.findAllByOrderByFechaInicioDescIdDesc()
                .stream()
                .filter(p -> estado == null || p.obtenerEstadoVigencia(ahora) == estado)
                .map(p -> new DatosRespuestaPromocion(p, ahora))
                .toList();
    }

    @Transactional(readOnly = true)
    public DatosRespuestaPromocion buscarPorId(Long id) {
        return new DatosRespuestaPromocion(buscarPromocion(id), ahoraActual());
    }

    @Transactional
    public DatosRespuestaPromocion crear(DatosCrearPromocion datos) {
        validarFechas(datos.fechaInicio(), datos.fechaFin());
        List<Long> productoIds = sanitizarIds(datos.productoIds());
        List<Long> categoriaIds = sanitizarIds(datos.categoriaIds());
        validarAlcance(productoIds, categoriaIds);

        List<Producto> productos = obtenerProductos(productoIds);
        List<Categoria> categorias = obtenerCategoriasPodadas(categoriaIds);

        Promocion promocion = new Promocion(datos, productos, categorias);
        Promocion guardada = promocionRepositorio.save(promocion);
        return new DatosRespuestaPromocion(guardada, LocalDateTime.now());
    }

    @Transactional
    public DatosRespuestaPromocion actualizar(Long id, DatosActualizarPromocion datos) {
        Promocion promocion = buscarPromocion(id);
        validarFechas(datos.fechaInicio(), datos.fechaFin());
        List<Long> productoIds = sanitizarIds(datos.productoIds());
        List<Long> categoriaIds = sanitizarIds(datos.categoriaIds());
        validarAlcance(productoIds, categoriaIds);

        List<Producto> productos = obtenerProductos(productoIds);
        List<Categoria> categorias = obtenerCategoriasPodadas(categoriaIds);

        promocion.actualizar(datos, productos, categorias);
        return new DatosRespuestaPromocion(promocion, LocalDateTime.now());
    }

    @Transactional
    public DatosRespuestaPromocion toggleActivo(Long id) {
        Promocion promocion = buscarPromocion(id);
        promocion.toggleActivo();
        return new DatosRespuestaPromocion(promocion, LocalDateTime.now());
    }

    @Transactional
    public void eliminar(Long id) {
        Promocion promocion = buscarPromocion(id);
        promocionRepositorio.delete(promocion);
    }

    @Transactional(readOnly = true)
    public ContextoPromocionesVigentes prepararContextoVigentes() {
        return prepararContextoVigentes(ahoraActual());
    }

    public LocalDateTime ahoraActual() {
        if (monedaConfig != null) {
            LocalDateTime ahoraPais = monedaConfig.ahoraPais();
            if (ahoraPais != null) {
                return ahoraPais;
            }
        }
        return LocalDateTime.now();
    }

    @Transactional(readOnly = true)
    public ContextoPromocionesVigentes prepararContextoVigentes(LocalDateTime ahora) {
        List<Promocion> vigentes = promocionRepositorio.findVigentes(ahora);
        if (vigentes == null || vigentes.isEmpty()) {
            return new ContextoPromocionesVigentes(List.of(), this::normalizarMonto);
        }
        List<PromocionIndexada> indexadas = vigentes.stream()
                .filter(p -> p.estaVigente(ahora))
                .map(PromocionIndexada::desde)
                .toList();
        return new ContextoPromocionesVigentes(indexadas, this::normalizarMonto);
    }

    private Promocion buscarPromocion(Long id) {
        return promocionRepositorio.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Promoción no encontrada con ID: " + id));
    }

    private void validarFechas(LocalDateTime fechaInicio, LocalDateTime fechaFin) {
        if (fechaInicio == null || fechaFin == null || !fechaFin.isAfter(fechaInicio)) {
            throw new IllegalArgumentException("La fecha de fin debe ser posterior a la fecha de inicio");
        }
    }

    private void validarAlcance(List<Long> productoIds, List<Long> categoriaIds) {
        if (productoIds.isEmpty() && categoriaIds.isEmpty()) {
            throw new IllegalArgumentException(
                    "La promoción debe aplicarse al menos a un producto o a una categoría");
        }
    }

    private List<Long> sanitizarIds(List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        return ids.stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
    }

    private List<Producto> obtenerProductos(List<Long> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        List<Producto> productos = productoRepositorio.findAllById(ids);
        if (productos.size() != ids.size()) {
            throw new IllegalArgumentException("Uno o más productos indicados no existen");
        }
        return productos;
    }

    private List<Categoria> obtenerCategorias(List<Long> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        List<Categoria> categorias = categoriaRepositorio.findAllById(ids);
        if (categorias.size() != ids.size()) {
            throw new IllegalArgumentException("Una o más categorías indicadas no existen");
        }
        return categorias;
    }

    private List<Categoria> obtenerCategoriasPodadas(List<Long> ids) {
        List<Categoria> categorias = obtenerCategorias(ids);
        return podarCategoriasRedundantes(categorias);
    }

    private List<Categoria> podarCategoriasRedundantes(List<Categoria> categorias) {
        if (categorias == null || categorias.size() <= 1) {
            return categorias != null ? categorias : List.of();
        }

        Set<Long> idsSeleccionados = new HashSet<>();
        for (Categoria cat : categorias) {
            if (cat != null && cat.getId() != null) {
                idsSeleccionados.add(cat.getId());
            }
        }

        return categorias.stream()
                .filter(cat -> !tieneAncestroSeleccionado(cat, idsSeleccionados))
                .toList();
    }

    private boolean tieneAncestroSeleccionado(Categoria categoria, Set<Long> idsSeleccionados) {
        if (categoria == null) {
            return false;
        }
        Set<Long> visitados = new HashSet<>();
        if (categoria.getId() != null) {
            visitados.add(categoria.getId());
        }
        Categoria cursor = categoria.getParent();
        while (cursor != null) {
            Long parentId = cursor.getId();
            if (parentId == null || !visitados.add(parentId)) {
                break;
            }
            if (idsSeleccionados.contains(parentId)) {
                return true;
            }
            cursor = cursor.getParent();
        }
        return false;
    }

    private BigDecimal normalizarMonto(BigDecimal monto) {
        if (monto == null) {
            return BigDecimal.ZERO;
        }
        if (monedaConfig != null) {
            BigDecimal normalizado = monedaConfig.normalizarMonto(monto);
            if (normalizado != null) {
                return normalizado;
            }
        }
        return monto.setScale(2, RoundingMode.HALF_UP);
    }

    private record PromocionIndexada(
            Promocion promocion,
            Set<Long> productosIds,
            Set<Long> categoriasIds
    ) {
        static PromocionIndexada desde(Promocion promocion) {
            Set<Long> prodIds = new HashSet<>();
            if (promocion.getProductos() != null) {
                for (Producto prod : promocion.getProductos()) {
                    if (prod != null && prod.getId() != null) {
                        prodIds.add(prod.getId());
                    }
                }
            }

            Set<Long> catIds = new HashSet<>();
            if (promocion.getCategorias() != null) {
                for (Categoria cat : promocion.getCategorias()) {
                    recolectarCategoriaYSubcategorias(cat, catIds);
                }
            }
            return new PromocionIndexada(promocion, prodIds, catIds);
        }

        private static void recolectarCategoriaYSubcategorias(Categoria categoria, Set<Long> visitados) {
            if (categoria == null || categoria.getId() == null || !visitados.add(categoria.getId())) {
                return;
            }
            if (categoria.getSubcategorias() != null) {
                for (Categoria sub : categoria.getSubcategorias()) {
                    recolectarCategoriaYSubcategorias(sub, visitados);
                }
            }
        }
    }

    public static final class ContextoPromocionesVigentes {
        private static final BigDecimal CIEN = BigDecimal.valueOf(100);

        private final List<PromocionIndexada> promociones;
        private final java.util.function.UnaryOperator<BigDecimal> normalizador;

        private ContextoPromocionesVigentes(
                List<PromocionIndexada> promociones,
                java.util.function.UnaryOperator<BigDecimal> normalizador) {
            this.promociones = promociones;
            this.normalizador = normalizador;
        }

        public static ContextoPromocionesVigentes vacio() {
            return new ContextoPromocionesVigentes(
                    List.of(),
                    monto -> monto == null ? BigDecimal.ZERO : monto.setScale(2, RoundingMode.HALF_UP)
            );
        }

        public DatosPromocionAplicada calcularParaProducto(Producto producto, BigDecimal precioNormal) {
            if (promociones.isEmpty() || producto == null || precioNormal == null
                    || precioNormal.compareTo(BigDecimal.ZERO) <= 0) {
                return DatosPromocionAplicada.sinPromocion();
            }

            Promocion mejorPromocion = null;
            boolean mejorEsDirecta = false;

            for (PromocionIndexada item : promociones) {
                boolean esDirecta = producto.getId() != null && item.productosIds().contains(producto.getId());
                boolean esPorCategoria = !esDirecta && perteneceACategoria(producto, item.categoriasIds());
                if (!esDirecta && !esPorCategoria) {
                    continue;
                }

                if (mejorPromocion == null || tieneMayorPrioridad(item.promocion(), esDirecta, mejorPromocion, mejorEsDirecta)) {
                    mejorPromocion = item.promocion();
                    mejorEsDirecta = esDirecta;
                }
            }

            if (mejorPromocion == null) {
                return DatosPromocionAplicada.sinPromocion();
            }

            BigDecimal porcentaje = mejorPromocion.getPorcentajeDescuento().setScale(2, RoundingMode.HALF_UP);
            BigDecimal normalizadoBase = normalizador.apply(precioNormal);
            BigDecimal montoDescuento = normalizador.apply(
                    normalizadoBase.multiply(porcentaje).divide(CIEN, 6, RoundingMode.HALF_UP));
            BigDecimal precioConDescuento = normalizador.apply(normalizadoBase.subtract(montoDescuento));

            if (montoDescuento.compareTo(BigDecimal.ZERO) <= 0
                    || precioConDescuento.compareTo(BigDecimal.ZERO) <= 0) {
                return DatosPromocionAplicada.sinPromocion();
            }

            return new DatosPromocionAplicada(
                    true,
                    mejorPromocion.getId(),
                    mejorPromocion.getNombre(),
                    porcentaje,
                    precioConDescuento,
                    montoDescuento,
                    mejorPromocion.getFechaInicio(),
                    mejorPromocion.getFechaFin()
            );
        }

        public BigDecimal obtenerPrecioEfectivo(Producto producto, BigDecimal precioNormal) {
            DatosPromocionAplicada promo = calcularParaProducto(producto, precioNormal);
            return promo.tienePromocion() ? promo.precioConDescuento() : normalizador.apply(precioNormal);
        }

        private static boolean perteneceACategoria(Producto producto, Set<Long> categoriasIds) {
            if (categoriasIds.isEmpty() || producto.getCategorias() == null) {
                return false;
            }
            for (Categoria cat : producto.getCategorias()) {
                if (cat != null && cat.getId() != null && categoriasIds.contains(cat.getId())) {
                    return true;
                }
            }
            return false;
        }

        private static boolean tieneMayorPrioridad(
                Promocion candidata,
                boolean candidataDirecta,
                Promocion actual,
                boolean actualDirecta) {
            int cmpPorcentaje = candidata.getPorcentajeDescuento().compareTo(actual.getPorcentajeDescuento());
            if (cmpPorcentaje != 0) {
                return cmpPorcentaje > 0;
            }
            if (candidataDirecta != actualDirecta) {
                return candidataDirecta;
            }
            long idCandidata = candidata.getId() != null ? candidata.getId() : 0L;
            long idActual = actual.getId() != null ? actual.getId() : 0L;
            return idCandidata > idActual;
        }
    }
}
