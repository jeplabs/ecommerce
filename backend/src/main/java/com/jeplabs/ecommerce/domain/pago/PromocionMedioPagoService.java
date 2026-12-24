package com.jeplabs.ecommerce.domain.pago;

import com.jeplabs.ecommerce.domain.producto.Producto;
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
import java.util.List;
import java.util.NoSuchElementException;

@Service
@RequiredArgsConstructor
public class PromocionMedioPagoService {

    private static final BigDecimal CIEN = BigDecimal.valueOf(100);

    private final PromocionMedioPagoRepository repositorio;
    private final MetodoPagoRepository metodoPagoRepositorio;

    @Autowired(required = false)
    private MonedaConfig monedaConfig;

    public record LineaPreMedioPago(
            Producto producto,
            int cantidad,
            BigDecimal precioOriginalUnitario,
            BigDecimal precioPreMedioPagoUnitario,
            boolean teniaOfertaOPack,
            String etiquetaPrevia
    ) {}

    public record ResultadoEtapa4(
            List<ProrrateadorDescuentoCalculator.LineaProrrateada> lineas,
            BigDecimal descuentoMedioPago,
            String promocionPagoNombre,
            BigDecimal porcentajeAplicado
    ) {}

    @Transactional(readOnly = true)
    public List<DatosRespuestaPromocionMedioPago> listarVigentes() {
        LocalDateTime ahora = ahoraActual();
        String monedaActiva = obtenerCodigoMoneda();
        return repositorio.findVigentes(ahora).stream()
                .filter(p -> p.estaVigente(ahora) && p.esCompatibleConMoneda(monedaActiva))
                .map(p -> new DatosRespuestaPromocionMedioPago(p, ahora))
                .toList();
    }

    @Transactional(readOnly = true)
    public PromocionMedioPago obtenerMejorVigenteParaMetodo(String metodoPagoCodigo) {
        if (metodoPagoCodigo == null || metodoPagoCodigo.isBlank()) {
            return null;
        }
        LocalDateTime ahora = ahoraActual();
        String monedaActiva = obtenerCodigoMoneda();
        return repositorio.findVigentesPorMetodoPago(metodoPagoCodigo.trim(), ahora).stream()
                .filter(p -> p.estaVigente(ahora) && p.esCompatibleConMoneda(monedaActiva))
                .findFirst()
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public List<DatosRespuestaPromocionMedioPago> listarAdmin(EstadoVigenciaPromocion estado) {
        LocalDateTime ahora = ahoraActual();
        return repositorio.findAllByOrderByFechaInicioDescIdDesc().stream()
                .filter(p -> estado == null || p.obtenerEstadoVigencia(ahora) == estado)
                .map(p -> new DatosRespuestaPromocionMedioPago(p, ahora))
                .toList();
    }

    @Transactional(readOnly = true)
    public DatosRespuestaPromocionMedioPago buscarPorId(Long id) {
        return new DatosRespuestaPromocionMedioPago(buscarEntidad(id), ahoraActual());
    }

    @Transactional
    public DatosRespuestaPromocionMedioPago crear(DatosCrearPromocionMedioPago datos) {
        LocalDateTime ahora = ahoraActual();
        validarDatos(
                datos.metodoPagoCodigo(),
                datos.porcentajeDescuento(),
                datos.moneda(),
                datos.montoMinimoCompra(),
                datos.montoMaximoDescuento(),
                datos.fechaInicio(),
                datos.fechaFin()
        );
        PromocionMedioPago promo = new PromocionMedioPago(datos, ahora);
        PromocionMedioPago guardada = repositorio.save(promo);
        return new DatosRespuestaPromocionMedioPago(guardada, ahora);
    }

    @Transactional
    public DatosRespuestaPromocionMedioPago actualizar(Long id, DatosActualizarPromocionMedioPago datos) {
        LocalDateTime ahora = ahoraActual();
        PromocionMedioPago promo = buscarEntidad(id);
        validarDatos(
                datos.metodoPagoCodigo(),
                datos.porcentajeDescuento(),
                datos.moneda(),
                datos.montoMinimoCompra(),
                datos.montoMaximoDescuento(),
                datos.fechaInicio(),
                datos.fechaFin()
        );
        promo.actualizar(datos, ahora);
        return new DatosRespuestaPromocionMedioPago(promo, ahora);
    }

    @Transactional
    public DatosRespuestaPromocionMedioPago toggleActivo(Long id) {
        LocalDateTime ahora = ahoraActual();
        PromocionMedioPago promo = buscarEntidad(id);
        promo.toggleActivo(ahora);
        return new DatosRespuestaPromocionMedioPago(promo, ahora);
    }

    @Transactional
    public void eliminar(Long id) {
        PromocionMedioPago promo = buscarEntidad(id);
        repositorio.delete(promo);
    }

    @Transactional(readOnly = true)
    public ResultadoEtapa4 evaluarEtapa4(
            String metodoPagoCodigo,
            boolean tieneCuponOSegmentoMonetario,
            List<LineaPreMedioPago> lineasEntrada) {
        BigDecimal cero = normalizarMonto(BigDecimal.ZERO);
        if (lineasEntrada == null || lineasEntrada.isEmpty()) {
            return new ResultadoEtapa4(List.of(), cero, null, null);
        }

        PromocionMedioPago promo = obtenerMejorVigenteParaMetodo(metodoPagoCodigo);
        if (promo == null) {
            return resultadoSinDescuento(lineasEntrada, cero);
        }
        if (tieneCuponOSegmentoMonetario && !promo.isAplicaConCupon()) {
            return resultadoSinDescuento(lineasEntrada, cero);
        }

        List<ProrrateadorDescuentoCalculator.LineaEntrada> entradasCalc = new ArrayList<>();
        BigDecimal subtotalElegible = cero;
        for (LineaPreMedioPago l : lineasEntrada) {
            boolean elegible = promo.isAplicaSobreOfertas() || !l.teniaOfertaOPack();
            BigDecimal sub = normalizarMonto(l.precioPreMedioPagoUnitario())
                    .multiply(BigDecimal.valueOf(l.cantidad()));
            if (elegible) {
                subtotalElegible = subtotalElegible.add(sub);
            }
            entradasCalc.add(new ProrrateadorDescuentoCalculator.LineaEntrada(
                    l.producto(),
                    l.cantidad(),
                    l.precioOriginalUnitario(),
                    l.precioPreMedioPagoUnitario(),
                    elegible,
                    l.etiquetaPrevia()
            ));
        }

        if (subtotalElegible.compareTo(BigDecimal.ZERO) <= 0) {
            return resultadoSinDescuento(lineasEntrada, cero);
        }
        if (promo.getMontoMinimoCompra() != null
                && subtotalElegible.compareTo(normalizarMonto(promo.getMontoMinimoCompra())) < 0) {
            return resultadoSinDescuento(lineasEntrada, cero);
        }

        BigDecimal descuentoDeseado = normalizarMonto(
                subtotalElegible.multiply(promo.getPorcentajeDescuento())
                        .divide(CIEN, 6, RoundingMode.HALF_UP)
        );
        if (promo.getMontoMaximoDescuento() != null) {
            descuentoDeseado = descuentoDeseado.min(normalizarMonto(promo.getMontoMaximoDescuento()));
        }
        if (descuentoDeseado.compareTo(BigDecimal.ZERO) <= 0) {
            return resultadoSinDescuento(lineasEntrada, cero);
        }

        List<ProrrateadorDescuentoCalculator.LineaProrrateada> prorrateadas =
                ProrrateadorDescuentoCalculator.prorratear(
                        entradasCalc, descuentoDeseado, this::normalizarMonto, promo.getNombre());

        BigDecimal subAntes = entradasCalc.stream()
                .map(e -> normalizarMonto(e.subtotalActual()))
                .reduce(cero, BigDecimal::add);
        BigDecimal subDespues = prorrateadas.stream()
                .map(ProrrateadorDescuentoCalculator.LineaProrrateada::subtotalFinal)
                .reduce(cero, BigDecimal::add);
        BigDecimal descuentoReal = subAntes.subtract(subDespues).max(cero);

        if (descuentoReal.compareTo(BigDecimal.ZERO) <= 0) {
            return resultadoSinDescuento(lineasEntrada, cero);
        }

        return new ResultadoEtapa4(
                prorrateadas,
                descuentoReal,
                promo.getNombre(),
                promo.getPorcentajeDescuento()
        );
    }

    private ResultadoEtapa4 resultadoSinDescuento(List<LineaPreMedioPago> lineasEntrada, BigDecimal cero) {
        List<ProrrateadorDescuentoCalculator.LineaEntrada> entradas = lineasEntrada.stream()
                .map(l -> new ProrrateadorDescuentoCalculator.LineaEntrada(
                        l.producto(),
                        l.cantidad(),
                        l.precioOriginalUnitario(),
                        l.precioPreMedioPagoUnitario(),
                        false,
                        l.etiquetaPrevia()
                ))
                .toList();
        List<ProrrateadorDescuentoCalculator.LineaProrrateada> sinCambio =
                ProrrateadorDescuentoCalculator.prorratear(entradas, BigDecimal.ZERO, this::normalizarMonto, null);
        return new ResultadoEtapa4(sinCambio, cero, null, null);
    }

    private void validarDatos(
            String metodoCodigo,
            BigDecimal porcentaje,
            String moneda,
            BigDecimal minCompra,
            BigDecimal maxDescuento,
            LocalDateTime inicio,
            LocalDateTime fin) {
        if (inicio == null || fin == null || !fin.isAfter(inicio)) {
            throw new IllegalArgumentException("La fecha de fin debe ser posterior a la fecha de inicio");
        }
        if (metodoCodigo == null || metodoCodigo.isBlank()
                || !metodoPagoRepositorio.existsByCodigo(metodoCodigo.trim().toUpperCase())) {
            throw new IllegalArgumentException("El método de pago indicado no existe: " + metodoCodigo);
        }
        if (porcentaje == null || porcentaje.compareTo(BigDecimal.ZERO) <= 0
                || porcentaje.compareTo(CIEN) >= 0) {
            throw new IllegalArgumentException("El porcentaje de descuento debe ser mayor a 0 y menor a 100");
        }
        if ((minCompra != null || maxDescuento != null) && (moneda == null || moneda.isBlank())) {
            throw new IllegalArgumentException("La moneda es obligatoria cuando se definen montos mínimos o topes");
        }
    }

    private PromocionMedioPago buscarEntidad(Long id) {
        return repositorio.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Promoción de medio de pago no encontrada con ID: " + id));
    }

    private String obtenerCodigoMoneda() {
        return monedaConfig != null ? monedaConfig.getCodigo() : null;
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
