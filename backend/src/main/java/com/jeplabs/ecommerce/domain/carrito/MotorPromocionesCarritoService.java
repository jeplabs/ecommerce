package com.jeplabs.ecommerce.domain.carrito;

import com.jeplabs.ecommerce.domain.cupon.Cupon;
import com.jeplabs.ecommerce.domain.cupon.CuponService;
import com.jeplabs.ecommerce.domain.cupon.DatosBeneficioCarritoAplicado;
import com.jeplabs.ecommerce.domain.envio.EnvioCalculator;
import com.jeplabs.ecommerce.domain.pack.DatosPackAplicadoCarrito;
import com.jeplabs.ecommerce.domain.pack.PackPromocionService;
import com.jeplabs.ecommerce.domain.pago.PromocionMedioPagoService;
import com.jeplabs.ecommerce.domain.producto.PrecioHistorial;
import com.jeplabs.ecommerce.domain.producto.PrecioHistorialRepository;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.promocion.DatosPromocionAplicada;
import com.jeplabs.ecommerce.domain.promocion.PromocionService;
import com.jeplabs.ecommerce.domain.promocion.ProrrateadorDescuentoCalculator;
import com.jeplabs.ecommerce.domain.usuario.Usuario;
import com.jeplabs.ecommerce.infra.config.MonedaConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MotorPromocionesCarritoService {

    private final PrecioHistorialRepository precioRepositorio;
    private final EnvioCalculator envioCalculator;

    @Autowired(required = false)
    private PromocionService promocionService;

    @Autowired(required = false)
    private PackPromocionService packPromocionService;

    @Autowired(required = false)
    private CuponService cuponService;

    @Autowired(required = false)
    private PromocionMedioPagoService promocionMedioPagoService;

    @Autowired(required = false)
    private MonedaConfig monedaConfig;

    public record ResultadoPipeline(
            PromocionService.ContextoPromocionesVigentes contexto1A,
            BigDecimal subtotalSinDescuentos,
            BigDecimal descuentoCatalogo,
            BigDecimal descuentoPacks,
            List<DatosPackAplicadoCarrito> packsAplicados,
            DatosBeneficioCarritoAplicado beneficioCarrito,
            Cupon cuponARedimir,
            BigDecimal descuentoCupon,
            BigDecimal subtotalPostCarrito,
            BigDecimal descuentoMedioPago,
            String promocionPagoNombre,
            BigDecimal porcentajeDescuentoPago,
            BigDecimal subtotalFinalProductos,
            boolean envioGratisPromocional,
            boolean incluyeEnvioExpress,
            String motivoEnvioGratis,
            BigDecimal montoFaltanteEnvioGratis,
            boolean cuponManualDescartado,
            String avisoPromocion,
            List<ProrrateadorDescuentoCalculator.LineaProrrateada> lineasFinales
    ) {}

    @Transactional(readOnly = true)
    public List<PackPromocionService.LineaResultadoEtapa2> evaluarHastaEtapa2(Carrito carrito) {
        PromocionService.ContextoPromocionesVigentes ctx1A = obtenerContexto1A();
        List<PackPromocionService.EntradaProductoCarrito> entradas = construirEntradasEtapa1(carrito, ctx1A, false);
        if (packPromocionService != null) {
            return packPromocionService.evaluarPacksEnCarrito(entradas).lineas();
        }
        return entradas.stream()
                .map(e -> new PackPromocionService.LineaResultadoEtapa2(
                        e.producto(),
                        e.cantidad(),
                        normalizarMonto(e.precioNormalUnitario()),
                        normalizarMonto(e.precio1AUnitario()),
                        e.tienePromo1A(),
                        e.etiqueta1A()
                ))
                .toList();
    }

    @Transactional
    public ResultadoPipeline evaluarPipeline(
            Carrito carrito,
            Usuario usuario,
            String metodoPagoCodigo,
            boolean modoEstrictoCheckout,
            boolean sincronizarItemsEnCarrito) {

        BigDecimal cero = normalizarMonto(BigDecimal.ZERO);
        PromocionService.ContextoPromocionesVigentes ctx1A = obtenerContexto1A();

        if (carrito == null || carrito.getItems() == null || carrito.getItems().isEmpty()) {
            BigDecimal faltante = envioCalculator != null
                    ? normalizarMonto(envioCalculator.calcularMontoFaltanteEnvioGratis(cero, false))
                    : cero;
            return new ResultadoPipeline(
                    ctx1A, cero, cero, cero, List.of(), null, null, cero,
                    cero, cero, null, null, cero,
                    false, false, null, faltante, false, null, List.of()
            );
        }

        // Etapa 1: Catálogo Individual (1A)
        List<PackPromocionService.EntradaProductoCarrito> entradasEtapa1 =
                construirEntradasEtapa1(carrito, ctx1A, sincronizarItemsEnCarrito);

        BigDecimal subtotalSinDescuentos = entradasEtapa1.stream()
                .map(e -> normalizarMonto(e.precioNormalUnitario()).multiply(BigDecimal.valueOf(e.cantidad())))
                .reduce(cero, BigDecimal::add);

        // Etapa 2: Packs Predeterminados Virtuales (2C)
        PackPromocionService.ResultadoEvaluacionPacks resEtapa2;
        if (packPromocionService != null) {
            resEtapa2 = packPromocionService.evaluarPacksEnCarrito(entradasEtapa1);
        } else {
            List<PackPromocionService.LineaResultadoEtapa2> sinPacks = entradasEtapa1.stream()
                    .map(e -> new PackPromocionService.LineaResultadoEtapa2(
                            e.producto(),
                            e.cantidad(),
                            normalizarMonto(e.precioNormalUnitario()),
                            normalizarMonto(e.precio1AUnitario()),
                            e.tienePromo1A(),
                            e.etiqueta1A()
                    ))
                    .toList();
            resEtapa2 = new PackPromocionService.ResultadoEvaluacionPacks(sinPacks, List.of(), cero);
        }

        BigDecimal subtotalPostEtapa2 = resEtapa2.lineas().stream()
                .map(l -> normalizarMonto(l.precioEfectivoUnitario()).multiply(BigDecimal.valueOf(l.cantidad())))
                .reduce(cero, BigDecimal::add);
        BigDecimal descuentoPacks = normalizarMonto(resEtapa2.descuentoTotalPacks());
        BigDecimal descuentoCatalogo = subtotalSinDescuentos
                .subtract(subtotalPostEtapa2)
                .subtract(descuentoPacks)
                .max(cero);

        // Etapa 3: Cupones (3A), Primera Compra / VIP (3C) y Campañas de Envío Gratis (4B)
        CuponService.ResultadoEtapa3 resEtapa3;
        if (cuponService != null) {
            resEtapa3 = cuponService.evaluarEtapa3(
                    carrito.getCupon(), usuario, resEtapa2.lineas(), modoEstrictoCheckout);
            if (resEtapa3.cuponManualDescartado() && sincronizarItemsEnCarrito) {
                carrito.quitarCupon();
            }
        } else {
            List<ProrrateadorDescuentoCalculator.LineaEntrada> passthrough = resEtapa2.lineas().stream()
                    .map(l -> new ProrrateadorDescuentoCalculator.LineaEntrada(
                            l.producto(), l.cantidad(), l.precioOriginalUnitario(),
                            l.precioEfectivoUnitario(), false, l.etiquetaPromocion()
                    ))
                    .toList();
            List<ProrrateadorDescuentoCalculator.LineaProrrateada> sinEtapa3 =
                    ProrrateadorDescuentoCalculator.prorratear(passthrough, cero, this::normalizarMonto, null);
            resEtapa3 = new CuponService.ResultadoEtapa3(
                    sinEtapa3, null, null, cero, false, false, null, false, null);
        }

        BigDecimal subtotalPostCarrito = resEtapa3.lineas().stream()
                .map(ProrrateadorDescuentoCalculator.LineaProrrateada::subtotalFinal)
                .reduce(cero, BigDecimal::add);

        // Etapa 4: Descuento por Medio de Pago (5A)
        List<ProrrateadorDescuentoCalculator.LineaProrrateada> lineasFinales = resEtapa3.lineas();
        BigDecimal descuentoMedioPago = cero;
        String promocionPagoNombre = null;
        BigDecimal porcentajePago = null;

        if (metodoPagoCodigo != null && !metodoPagoCodigo.isBlank() && promocionMedioPagoService != null) {
            List<PromocionMedioPagoService.LineaPreMedioPago> entradasEtapa4 = resEtapa3.lineas().stream()
                    .map(lp -> new PromocionMedioPagoService.LineaPreMedioPago(
                            lp.producto(),
                            lp.cantidad(),
                            lp.precioOriginalUnitario(),
                            lp.precioUnitarioFinal(),
                            lp.precioPreEtapaUnitario().compareTo(lp.precioOriginalUnitario()) < 0,
                            lp.etiquetaPromocion()
                    ))
                    .toList();
            boolean tieneDescuentoCuponMonetario = resEtapa3.descuentoCarrito().compareTo(BigDecimal.ZERO) > 0;
            PromocionMedioPagoService.ResultadoEtapa4 resEtapa4 =
                    promocionMedioPagoService.evaluarEtapa4(
                            metodoPagoCodigo, tieneDescuentoCuponMonetario, entradasEtapa4);
            lineasFinales = resEtapa4.lineas();
            descuentoMedioPago = normalizarMonto(resEtapa4.descuentoMedioPago());
            promocionPagoNombre = resEtapa4.promocionPagoNombre();
            porcentajePago = resEtapa4.porcentajeAplicado();
        }

        BigDecimal subtotalFinalProductos = lineasFinales.stream()
                .map(ProrrateadorDescuentoCalculator.LineaProrrateada::subtotalFinal)
                .reduce(cero, BigDecimal::add);

        boolean envioGratisPorUmbral = envioCalculator != null
                && envioCalculator.getMontoMinimoGratis() != null
                && subtotalFinalProductos.compareTo(envioCalculator.getMontoMinimoGratis()) >= 0;

        String motivoEnvioGratis = resEtapa3.envioGratisPromocional()
                ? resEtapa3.motivoEnvioGratis()
                : (envioGratisPorUmbral ? "Compra alcanza el mínimo para envío gratis" : null);

        BigDecimal faltanteEnvioGratis = envioCalculator != null
                ? normalizarMonto(envioCalculator.calcularMontoFaltanteEnvioGratis(
                        subtotalFinalProductos, resEtapa3.envioGratisPromocional()))
                : cero;

        return new ResultadoPipeline(
                ctx1A,
                subtotalSinDescuentos,
                descuentoCatalogo,
                descuentoPacks,
                resEtapa2.packsAplicados(),
                resEtapa3.beneficioAplicado(),
                resEtapa3.cuponARedimir(),
                normalizarMonto(resEtapa3.descuentoCarrito()),
                subtotalPostCarrito,
                descuentoMedioPago,
                promocionPagoNombre,
                porcentajePago,
                subtotalFinalProductos,
                resEtapa3.envioGratisPromocional(),
                resEtapa3.incluyeEnvioExpress(),
                motivoEnvioGratis,
                faltanteEnvioGratis,
                resEtapa3.cuponManualDescartado(),
                resEtapa3.avisoPromocion(),
                lineasFinales
        );
    }

    private List<PackPromocionService.EntradaProductoCarrito> construirEntradasEtapa1(
            Carrito carrito,
            PromocionService.ContextoPromocionesVigentes ctx1A,
            boolean sincronizarItemsEnCarrito) {
        List<PackPromocionService.EntradaProductoCarrito> entradas = new ArrayList<>();
        if (carrito == null || carrito.getItems() == null) {
            return entradas;
        }
        for (CarritoItem item : carrito.getItems()) {
            Producto prod = item.getProducto();
            if (prod == null || item.getCantidad() == null || item.getCantidad() <= 0) {
                continue;
            }
            BigDecimal precioNormal = resolverPrecioNormal(prod, item.getPrecioUnitario());
            DatosPromocionAplicada promo1A = ctx1A.calcularParaProducto(prod, precioNormal);
            BigDecimal precio1A = promo1A.tienePromocion()
                    ? normalizarMonto(promo1A.precioConDescuento())
                    : normalizarMonto(precioNormal);

            if (sincronizarItemsEnCarrito
                    && (item.getPrecioUnitario() == null || item.getPrecioUnitario().compareTo(precio1A) != 0)) {
                item.actualizarPrecioUnitario(precio1A);
            }

            entradas.add(new PackPromocionService.EntradaProductoCarrito(
                    prod,
                    item.getCantidad(),
                    normalizarMonto(precioNormal),
                    precio1A,
                    promo1A.tienePromocion(),
                    promo1A.tienePromocion() ? promo1A.promocionNombre() : null
            ));
        }
        return entradas;
    }

    private BigDecimal resolverPrecioNormal(Producto producto, BigDecimal fallback) {
        if (producto != null && producto.getId() != null && precioRepositorio != null) {
            BigDecimal desdeRepo = precioRepositorio.findByProductoIdAndFechaFinIsNull(producto.getId())
                    .map(PrecioHistorial::getPrecioVenta)
                    .orElse(null);
            if (desdeRepo != null) {
                return desdeRepo;
            }
        }
        if (producto != null && producto.getPrecios() != null) {
            BigDecimal desdeLista = producto.getPrecios().stream()
                    .filter(p -> p.getFechaFin() == null)
                    .findFirst()
                    .map(PrecioHistorial::getPrecioVenta)
                    .orElse(null);
            if (desdeLista != null) {
                return desdeLista;
            }
        }
        return fallback != null ? fallback : BigDecimal.ZERO;
    }

    private PromocionService.ContextoPromocionesVigentes obtenerContexto1A() {
        if (promocionService == null) {
            return PromocionService.ContextoPromocionesVigentes.vacio();
        }
        PromocionService.ContextoPromocionesVigentes ctx = promocionService.prepararContextoVigentes();
        return ctx != null ? ctx : PromocionService.ContextoPromocionesVigentes.vacio();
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
