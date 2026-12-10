package com.jeplabs.ecommerce.domain.carrito;

import com.jeplabs.ecommerce.domain.promocion.PromocionService;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DatosRespuestaCarrito(
        Long id,
        EstadoCarrito estado,
        LocalDateTime expiraAt,
        List<DatosRespuestaCarritoItem> items,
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
                carrito.getItems().stream()
                        .mapToInt(CarritoItem::getCantidad)
                        .sum(),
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
                0,
                expiracion
        );
    }
}
