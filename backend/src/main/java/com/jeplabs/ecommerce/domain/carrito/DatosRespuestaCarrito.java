package com.jeplabs.ecommerce.domain.carrito;

import com.jeplabs.ecommerce.domain.cupon.DatosBeneficioCarritoAplicado;
import com.jeplabs.ecommerce.domain.pack.DatosPackAplicadoCarrito;
import com.jeplabs.ecommerce.domain.promocion.PromocionService;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DatosRespuestaCarrito(
        Long id,
        EstadoCarrito estado,
        LocalDateTime expiraAt,
        List<DatosRespuestaCarritoItem> items,
        BigDecimal subtotalSinDescuentos,
        BigDecimal descuentoCatalogo,
        BigDecimal descuentoPacks,
        List<DatosPackAplicadoCarrito> packsAplicados,
        DatosBeneficioCarritoAplicado beneficioAplicado,
        BigDecimal descuentoCupon,
        boolean tieneEnvioGratisPromocional,
        String motivoEnvioGratis,
        BigDecimal montoFaltanteEnvioGratis,
        String avisoPromocion,
        BigDecimal total,
        int totalItems,
        DatosExpiracionCarrito expiracion
) {
    public DatosRespuestaCarrito(Carrito carrito) {
        this(carrito, null, PromocionService.ContextoPromocionesVigentes.vacio());
    }

    public DatosRespuestaCarrito(Carrito carrito, DatosExpiracionCarrito expiracion) {
        this(carrito, expiracion, PromocionService.ContextoPromocionesVigentes.vacio());
    }

    public DatosRespuestaCarrito(
            Carrito carrito,
            DatosExpiracionCarrito expiracion,
            PromocionService.ContextoPromocionesVigentes contextoPromociones) {
        this(
                carrito.getId(),
                carrito.getEstado(),
                carrito.getExpiraAt(),
                carrito.getItems().stream()
                        .map(item -> new DatosRespuestaCarritoItem(item, contextoPromociones))
                        .toList(),
                carrito.getItems().stream()
                        .map(CarritoItem::calcularSubtotal)
                        .reduce(BigDecimal.ZERO, BigDecimal::add),
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                List.of(),
                null,
                BigDecimal.ZERO,
                false,
                null,
                BigDecimal.ZERO,
                null,
                carrito.getItems().stream()
                        .map(CarritoItem::calcularSubtotal)
                        .reduce(BigDecimal.ZERO, BigDecimal::add),
                carrito.getItems().stream()
                        .mapToInt(CarritoItem::getCantidad)
                        .sum(),
                expiracion
        );
    }

    public DatosRespuestaCarrito(
            Carrito carrito,
            DatosExpiracionCarrito expiracion,
            MotorPromocionesCarritoService.ResultadoPipeline pipeline) {
        this(
                carrito.getId(),
                carrito.getEstado(),
                carrito.getExpiraAt(),
                carrito.getItems().stream()
                        .map(item -> new DatosRespuestaCarritoItem(item, pipeline.contexto1A()))
                        .toList(),
                pipeline.subtotalSinDescuentos(),
                pipeline.descuentoCatalogo(),
                pipeline.descuentoPacks(),
                pipeline.packsAplicados(),
                pipeline.beneficioCarrito(),
                pipeline.descuentoCupon(),
                pipeline.envioGratisPromocional(),
                pipeline.motivoEnvioGratis(),
                pipeline.montoFaltanteEnvioGratis(),
                pipeline.avisoPromocion(),
                pipeline.subtotalPostCarrito(),
                carrito.getItems().stream()
                        .mapToInt(CarritoItem::getCantidad)
                        .sum(),
                expiracion
        );
    }

    // Constructor secundario retrocompatible con la firma original de 7 componentes
    public DatosRespuestaCarrito(
            Long id,
            EstadoCarrito estado,
            LocalDateTime expiraAt,
            List<DatosRespuestaCarritoItem> items,
            BigDecimal total,
            int totalItems,
            DatosExpiracionCarrito expiracion) {
        this(
                id,
                estado,
                expiraAt,
                items,
                total,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                List.of(),
                null,
                BigDecimal.ZERO,
                false,
                null,
                BigDecimal.ZERO,
                null,
                total,
                totalItems,
                expiracion
        );
    }

    public static DatosRespuestaCarrito vacio(DatosExpiracionCarrito expiracion) {
        return new DatosRespuestaCarrito(
                null,
                EstadoCarrito.ACTIVO,
                null,
                List.of(),
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                List.of(),
                null,
                BigDecimal.ZERO,
                false,
                null,
                BigDecimal.ZERO,
                null,
                BigDecimal.ZERO,
                0,
                expiracion
        );
    }
}
