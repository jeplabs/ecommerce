package com.jeplabs.ecommerce.domain.pack;

import com.jeplabs.ecommerce.domain.producto.PrecioHistorial;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.producto.ProductoRepository;
import com.jeplabs.ecommerce.domain.promocion.EstadoVigenciaPromocion;
import com.jeplabs.ecommerce.domain.promocion.ProrrateadorDescuentoCalculator;
import com.jeplabs.ecommerce.infra.config.MonedaConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class PackPromocionService {

    private static final BigDecimal CIEN = BigDecimal.valueOf(100);

    private final PackPromocionRepository packRepositorio;
    private final ProductoRepository productoRepositorio;

    @Autowired(required = false)
    private MonedaConfig monedaConfig;

    public record EntradaProductoCarrito(
            Producto producto,
            int cantidad,
            BigDecimal precioNormalUnitario,
            BigDecimal precio1AUnitario,
            boolean tienePromo1A,
            String etiqueta1A
    ) {}

    public record LineaResultadoEtapa2(
            Producto producto,
            int cantidad,
            BigDecimal precioOriginalUnitario,
            BigDecimal precioEfectivoUnitario,
            boolean tieneOfertaOPack,
            String etiquetaPromocion
    ) {}

    public record ResultadoEvaluacionPacks(
            List<LineaResultadoEtapa2> lineas,
            List<DatosPackAplicadoCarrito> packsAplicados,
            BigDecimal descuentoTotalPacks
    ) {}

    @Transactional(readOnly = true)
    public List<DatosRespuestaPackPromocion> listarVigentes() {
        LocalDateTime ahora = ahoraActual();
        String monedaActiva = obtenerCodigoMoneda();
        return packRepositorio.findVigentes(ahora).stream()
                .filter(p -> p.estaVigente(ahora) && p.esCompatibleConMoneda(monedaActiva))
                .map(p -> mapearRespuesta(p, ahora))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DatosRespuestaPackPromocion> listarVigentesPorProducto(Long productoId) {
        LocalDateTime ahora = ahoraActual();
        String monedaActiva = obtenerCodigoMoneda();
        return packRepositorio.findVigentesPorProductoId(productoId, ahora).stream()
                .filter(p -> p.estaVigente(ahora) && p.esCompatibleConMoneda(monedaActiva))
                .map(p -> mapearRespuesta(p, ahora))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DatosRespuestaPackPromocion> listarAdmin(EstadoVigenciaPromocion estado) {
        LocalDateTime ahora = ahoraActual();
        return packRepositorio.findAllByOrderByFechaInicioDescIdDesc().stream()
                .filter(p -> estado == null || p.obtenerEstadoVigencia(ahora) == estado)
                .map(p -> mapearRespuesta(p, ahora))
                .toList();
    }

    @Transactional(readOnly = true)
    public DatosRespuestaPackPromocion buscarPorId(Long id) {
        return mapearRespuesta(buscarPackEntidad(id), ahoraActual());
    }

    @Transactional(readOnly = true)
    public PackPromocion buscarPackVigenteParaCarrito(Long packId) {
        LocalDateTime ahora = ahoraActual();
        PackPromocion pack = buscarPackEntidad(packId);
        if (!pack.estaVigente(ahora)) {
            throw new IllegalArgumentException("El pack seleccionado no está vigente actualmente");
        }
        if (!pack.esCompatibleConMoneda(obtenerCodigoMoneda())) {
            throw new IllegalArgumentException("El pack seleccionado no está disponible en la moneda activa");
        }
        return pack;
    }

    @Transactional
    public DatosRespuestaPackPromocion crear(DatosCrearPackPromocion datos) {
        LocalDateTime ahora = ahoraActual();
        validarCabecera(datos.tipoDescuento(), datos.valorDescuento(), datos.moneda(), datos.fechaInicio(), datos.fechaFin());
        Map<Long, Producto> productosPorId = validarYCargarProductos(datos.items());

        PackPromocion pack = new PackPromocion(datos, ahora);
        List<PackPromocionItem> items = construirItemsEntidad(pack, datos.items(), productosPorId);
        pack.reemplazarItems(items);
        validarMontoDescuentoContraCombo(pack);

        PackPromocion guardado = packRepositorio.save(pack);
        return mapearRespuesta(guardado, ahora);
    }

    @Transactional
    public DatosRespuestaPackPromocion actualizar(Long id, DatosActualizarPackPromocion datos) {
        LocalDateTime ahora = ahoraActual();
        PackPromocion pack = buscarPackEntidad(id);
        validarCabecera(datos.tipoDescuento(), datos.valorDescuento(), datos.moneda(), datos.fechaInicio(), datos.fechaFin());
        Map<Long, Producto> productosPorId = validarYCargarProductos(datos.items());

        pack.actualizarCabecera(datos, ahora);
        List<PackPromocionItem> items = construirItemsEntidad(pack, datos.items(), productosPorId);
        pack.reemplazarItems(items);
        validarMontoDescuentoContraCombo(pack);

        return mapearRespuesta(pack, ahora);
    }

    @Transactional
    public DatosRespuestaPackPromocion toggleActivo(Long id) {
        LocalDateTime ahora = ahoraActual();
        PackPromocion pack = buscarPackEntidad(id);
        pack.toggleActivo(ahora);
        return mapearRespuesta(pack, ahora);
    }

    @Transactional
    public void eliminar(Long id) {
        PackPromocion pack = buscarPackEntidad(id);
        packRepositorio.delete(pack);
    }

    @Transactional(readOnly = true)
    public ResultadoEvaluacionPacks evaluarPacksEnCarrito(List<EntradaProductoCarrito> entradas) {
        return evaluarPacksEnCarrito(entradas, ahoraActual());
    }

    @Transactional(readOnly = true)
    public ResultadoEvaluacionPacks evaluarPacksEnCarrito(
            List<EntradaProductoCarrito> entradas,
            LocalDateTime ahora) {
        BigDecimal cero = normalizarMonto(BigDecimal.ZERO);
        if (entradas == null || entradas.isEmpty()) {
            return new ResultadoEvaluacionPacks(List.of(), List.of(), cero);
        }

        String monedaActiva = obtenerCodigoMoneda();
        List<PackPromocion> vigentes = packRepositorio.findVigentes(ahora);
        if (vigentes == null || vigentes.isEmpty()) {
            return resultadoSinPacks(entradas, cero);
        }

        Map<Long, EntradaProductoCarrito> entradaPorProducto = new LinkedHashMap<>();
        Map<Long, Integer> unidadesRestantes = new HashMap<>();
        for (EntradaProductoCarrito e : entradas) {
            if (e.producto() != null && e.producto().getId() != null && e.cantidad() > 0) {
                entradaPorProducto.put(e.producto().getId(), e);
                unidadesRestantes.merge(e.producto().getId(), e.cantidad(), Integer::sum);
            }
        }

        record CandidatoPack(
                PackPromocion pack,
                List<ProrrateadorDescuentoCalculator.LineaProrrateada> lineasUnCombo,
                BigDecimal sumaNormalCombo,
                BigDecimal precioPackCombo,
                BigDecimal ahorroSobre1ACombo
        ) {}

        List<CandidatoPack> candidatos = new ArrayList<>();
        for (PackPromocion pack : vigentes) {
            if (!pack.estaVigente(ahora) || !pack.esCompatibleConMoneda(monedaActiva)
                    || pack.getItems() == null || pack.getItems().size() < 2) {
                continue;
            }
            boolean todosPresentes = true;
            BigDecimal sumaNormalCombo = cero;
            BigDecimal suma1ACombo = cero;
            List<ProrrateadorDescuentoCalculator.LineaEntrada> lineasBaseCombo = new ArrayList<>();

            for (PackPromocionItem req : pack.getItems()) {
                Long prodId = req.getProducto() != null ? req.getProducto().getId() : null;
                EntradaProductoCarrito ent = prodId != null ? entradaPorProducto.get(prodId) : null;
                if (ent == null || unidadesRestantes.getOrDefault(prodId, 0) < req.getCantidadRequerida()) {
                    todosPresentes = false;
                    break;
                }
                BigDecimal normOrig = normalizarMonto(ent.precioNormalUnitario());
                BigDecimal norm1A = normalizarMonto(ent.precio1AUnitario());
                BigDecimal cantBD = BigDecimal.valueOf(req.getCantidadRequerida());
                sumaNormalCombo = sumaNormalCombo.add(normOrig.multiply(cantBD));
                suma1ACombo = suma1ACombo.add(norm1A.multiply(cantBD));
                lineasBaseCombo.add(new ProrrateadorDescuentoCalculator.LineaEntrada(
                        ent.producto(),
                        req.getCantidadRequerida(),
                        normOrig,
                        normOrig,
                        true,
                        null
                ));
            }
            if (!todosPresentes || sumaNormalCombo.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }

            BigDecimal descuentoComboSolicitado = calcularDescuentoSolicitadoCombo(pack, sumaNormalCombo);
            List<ProrrateadorDescuentoCalculator.LineaProrrateada> prorrateadasCombo =
                    ProrrateadorDescuentoCalculator.prorratear(
                            lineasBaseCombo,
                            descuentoComboSolicitado,
                            this::normalizarMonto,
                            "Pack: " + pack.getNombre()
                    );
            BigDecimal precioPackCombo = prorrateadasCombo.stream()
                    .map(ProrrateadorDescuentoCalculator.LineaProrrateada::subtotalFinal)
                    .reduce(cero, BigDecimal::add);

            BigDecimal ahorroSobre1A = suma1ACombo.subtract(precioPackCombo);
            if (ahorroSobre1A.compareTo(BigDecimal.ZERO) > 0) {
                candidatos.add(new CandidatoPack(
                        pack, prorrateadasCombo, sumaNormalCombo, precioPackCombo, ahorroSobre1A
                ));
            }
        }

        if (candidatos.isEmpty()) {
            return resultadoSinPacks(entradas, cero);
        }

        candidatos.sort(Comparator
                .comparing(CandidatoPack::ahorroSobre1ACombo, Comparator.reverseOrder())
                .thenComparing(c -> c.pack().getId() != null ? c.pack().getId() : 0L, Comparator.reverseOrder()));

        List<LineaResultadoEtapa2> lineasResultado = new ArrayList<>();
        List<DatosPackAplicadoCarrito> packsAplicados = new ArrayList<>();
        BigDecimal descuentoTotalPacks = cero;

        for (CandidatoPack cand : candidatos) {
            int maxPosibles = Integer.MAX_VALUE;
            for (PackPromocionItem req : cand.pack().getItems()) {
                Long prodId = req.getProducto().getId();
                int disp = unidadesRestantes.getOrDefault(prodId, 0);
                maxPosibles = Math.min(maxPosibles, disp / req.getCantidadRequerida());
            }
            if (cand.pack().getMaxPacksPorOrden() != null) {
                maxPosibles = Math.min(maxPosibles, cand.pack().getMaxPacksPorOrden());
            }
            if (maxPosibles <= 0 || maxPosibles == Integer.MAX_VALUE) {
                continue;
            }

            for (PackPromocionItem req : cand.pack().getItems()) {
                Long prodId = req.getProducto().getId();
                unidadesRestantes.put(prodId,
                        unidadesRestantes.get(prodId) - (maxPosibles * req.getCantidadRequerida()));
            }

            for (ProrrateadorDescuentoCalculator.LineaProrrateada lp : cand.lineasUnCombo()) {
                lineasResultado.add(new LineaResultadoEtapa2(
                        lp.producto(),
                        lp.cantidad() * maxPosibles,
                        lp.precioOriginalUnitario(),
                        lp.precioUnitarioFinal(),
                        true,
                        lp.etiquetaPromocion()
                ));
            }

            BigDecimal ahorroComboSobreNormal = cand.sumaNormalCombo().subtract(cand.precioPackCombo());
            BigDecimal ahorroTotalEstePack = ahorroComboSobreNormal.multiply(BigDecimal.valueOf(maxPosibles));
            descuentoTotalPacks = descuentoTotalPacks.add(ahorroTotalEstePack);
            packsAplicados.add(new DatosPackAplicadoCarrito(
                    cand.pack().getId(),
                    cand.pack().getNombre(),
                    maxPosibles,
                    ahorroTotalEstePack
            ));
        }

        // Agregar unidades sobrantes que no entraron en ningún pack con su precio 1A / normal
        for (EntradaProductoCarrito e : entradas) {
            Long prodId = e.producto().getId();
            int sobrantes = unidadesRestantes.getOrDefault(prodId, 0);
            if (sobrantes > 0) {
                lineasResultado.add(new LineaResultadoEtapa2(
                        e.producto(),
                        sobrantes,
                        normalizarMonto(e.precioNormalUnitario()),
                        normalizarMonto(e.precio1AUnitario()),
                        e.tienePromo1A(),
                        e.etiqueta1A()
                ));
                unidadesRestantes.put(prodId, 0);
            }
        }

        return new ResultadoEvaluacionPacks(lineasResultado, packsAplicados, descuentoTotalPacks);
    }

    private ResultadoEvaluacionPacks resultadoSinPacks(
            List<EntradaProductoCarrito> entradas,
            BigDecimal cero) {
        List<LineaResultadoEtapa2> lineas = entradas.stream()
                .map(e -> new LineaResultadoEtapa2(
                        e.producto(),
                        e.cantidad(),
                        normalizarMonto(e.precioNormalUnitario()),
                        normalizarMonto(e.precio1AUnitario()),
                        e.tienePromo1A(),
                        e.etiqueta1A()
                ))
                .toList();
        return new ResultadoEvaluacionPacks(lineas, List.of(), cero);
    }

    private DatosRespuestaPackPromocion mapearRespuesta(PackPromocion pack, LocalDateTime ahora) {
        BigDecimal cero = normalizarMonto(BigDecimal.ZERO);
        BigDecimal sumaNormal = cero;
        List<ProrrateadorDescuentoCalculator.LineaEntrada> lineasBase = new ArrayList<>();
        List<DatosRespuestaPackPromocion.DatosItemPackRespuesta> itemsResp = new ArrayList<>();

        for (PackPromocionItem item : pack.getItems()) {
            BigDecimal precioNormal = obtenerPrecioNormalProducto(item.getProducto());
            sumaNormal = sumaNormal.add(precioNormal.multiply(BigDecimal.valueOf(item.getCantidadRequerida())));
            lineasBase.add(new ProrrateadorDescuentoCalculator.LineaEntrada(
                    item.getProducto(),
                    item.getCantidadRequerida(),
                    precioNormal,
                    precioNormal,
                    true,
                    null
            ));
            itemsResp.add(DatosRespuestaPackPromocion.DatosItemPackRespuesta.desde(item, precioNormal));
        }

        BigDecimal descSolicitado = calcularDescuentoSolicitadoCombo(pack, sumaNormal);
        List<ProrrateadorDescuentoCalculator.LineaProrrateada> prorrateadas =
                ProrrateadorDescuentoCalculator.prorratear(
                        lineasBase, descSolicitado, this::normalizarMonto, null);

        BigDecimal precioFinal = prorrateadas.stream()
                .map(ProrrateadorDescuentoCalculator.LineaProrrateada::subtotalFinal)
                .reduce(cero, BigDecimal::add);
        BigDecimal ahorro = sumaNormal.subtract(precioFinal).max(cero);
        int stockPack = pack.calcularStockDisponiblePack();

        return new DatosRespuestaPackPromocion(
                pack.getId(),
                pack.getNombre(),
                pack.getDescripcion(),
                pack.getImagenUrl(),
                pack.getTipoDescuento(),
                pack.getValorDescuento(),
                pack.getMoneda(),
                pack.getMaxPacksPorOrden(),
                pack.getFechaInicio(),
                pack.getFechaFin(),
                pack.isActivo(),
                pack.obtenerEstadoVigencia(ahora),
                stockPack > 0 && pack.estaVigente(ahora),
                stockPack,
                sumaNormal,
                precioFinal,
                ahorro,
                itemsResp,
                pack.getCreatedAt(),
                pack.getUpdatedAt()
        );
    }

    private BigDecimal calcularDescuentoSolicitadoCombo(PackPromocion pack, BigDecimal sumaNormalCombo) {
        if (sumaNormalCombo.compareTo(BigDecimal.ZERO) <= 0) {
            return normalizarMonto(BigDecimal.ZERO);
        }
        if (pack.getTipoDescuento() == TipoDescuentoPack.PORCENTAJE) {
            return normalizarMonto(
                    sumaNormalCombo.multiply(pack.getValorDescuento())
                            .divide(CIEN, 6, RoundingMode.HALF_UP)
            );
        }
        return normalizarMonto(pack.getValorDescuento());
    }

    private void validarCabecera(
            TipoDescuentoPack tipo,
            BigDecimal valor,
            String moneda,
            LocalDateTime fechaInicio,
            LocalDateTime fechaFin) {
        if (fechaInicio == null || fechaFin == null || !fechaFin.isAfter(fechaInicio)) {
            throw new IllegalArgumentException("La fecha de fin debe ser posterior a la fecha de inicio");
        }
        if (tipo == null || valor == null || valor.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("El valor de descuento del pack debe ser mayor a 0");
        }
        if (tipo == TipoDescuentoPack.PORCENTAJE && valor.compareTo(CIEN) >= 0) {
            throw new IllegalArgumentException("El porcentaje de descuento del pack debe ser menor a 100");
        }
        if (tipo == TipoDescuentoPack.MONTO_FIJO && (moneda == null || moneda.isBlank())) {
            throw new IllegalArgumentException("La moneda es obligatoria para packs con descuento de monto fijo");
        }
    }

    private Map<Long, Producto> validarYCargarProductos(List<DatosItemPackInput> items) {
        if (items == null || items.size() < 2) {
            throw new IllegalArgumentException("El pack debe estar compuesto por al menos 2 productos");
        }
        Set<Long> idsUnicos = new HashSet<>();
        for (DatosItemPackInput item : items) {
            if (item == null || item.productoId() == null) {
                throw new IllegalArgumentException("Todos los ítems del pack deben especificar un producto");
            }
            if (!idsUnicos.add(item.productoId())) {
                throw new IllegalArgumentException("El pack contiene productos duplicados; ajusta cantidadRequerida en su lugar");
            }
        }
        List<Producto> productos = productoRepositorio.findAllById(idsUnicos);
        if (productos.size() != idsUnicos.size()) {
            throw new IllegalArgumentException("Uno o más productos del pack no existen");
        }
        Map<Long, Producto> mapa = new HashMap<>();
        for (Producto p : productos) {
            mapa.put(p.getId(), p);
        }
        return mapa;
    }

    private List<PackPromocionItem> construirItemsEntidad(
            PackPromocion pack,
            List<DatosItemPackInput> inputs,
            Map<Long, Producto> productosPorId) {
        List<PackPromocionItem> resultado = new ArrayList<>(inputs.size());
        for (DatosItemPackInput in : inputs) {
            resultado.add(new PackPromocionItem(pack, productosPorId.get(in.productoId()), in.cantidadRequerida()));
        }
        return resultado;
    }

    private void validarMontoDescuentoContraCombo(PackPromocion pack) {
        if (pack.getTipoDescuento() != TipoDescuentoPack.MONTO_FIJO) {
            return;
        }
        BigDecimal sumaNormal = normalizarMonto(BigDecimal.ZERO);
        for (PackPromocionItem item : pack.getItems()) {
            BigDecimal precioNormal = obtenerPrecioNormalProducto(item.getProducto());
            sumaNormal = sumaNormal.add(precioNormal.multiply(BigDecimal.valueOf(item.getCantidadRequerida())));
        }
        if (sumaNormal.compareTo(BigDecimal.ZERO) > 0
                && normalizarMonto(pack.getValorDescuento()).compareTo(sumaNormal) >= 0) {
            throw new IllegalArgumentException(
                    "El descuento de monto fijo del pack debe ser menor a la suma de precios normales del combo");
        }
    }

    private BigDecimal obtenerPrecioNormalProducto(Producto producto) {
        if (producto == null || producto.getPrecios() == null) {
            return normalizarMonto(BigDecimal.ZERO);
        }
        BigDecimal precio = producto.getPrecios().stream()
                .filter(p -> p.getFechaFin() == null)
                .findFirst()
                .map(PrecioHistorial::getPrecioVenta)
                .orElse(BigDecimal.ZERO);
        return normalizarMonto(precio);
    }

    private PackPromocion buscarPackEntidad(Long id) {
        return packRepositorio.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Pack promocional no encontrado con ID: " + id));
    }

    private String obtenerCodigoMoneda() {
        if (monedaConfig != null && monedaConfig.getCodigo() != null) {
            return monedaConfig.getCodigo();
        }
        return null;
    }

    private LocalDateTime ahoraActual() {
        if (monedaConfig != null) {
            LocalDateTime ahoraPais = monedaConfig.ahoraPais();
            if (ahoraPais != null) {
                return ahoraPais;
            }
        }
        return LocalDateTime.now();
    }

    private BigDecimal normalizarMonto(BigDecimal monto) {
        if (monto == null) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        if (monedaConfig != null) {
            BigDecimal norm = monedaConfig.normalizarMonto(monto);
            if (norm != null) {
                return norm;
            }
        }
        return monto.setScale(2, RoundingMode.HALF_UP);
    }
}
