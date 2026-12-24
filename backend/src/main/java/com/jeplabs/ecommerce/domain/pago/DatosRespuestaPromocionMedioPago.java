package com.jeplabs.ecommerce.domain.pago;

import com.jeplabs.ecommerce.domain.promocion.EstadoVigenciaPromocion;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record DatosRespuestaPromocionMedioPago(
        Long id,
        String nombre,
        String descripcion,
        String metodoPagoCodigo,
        BigDecimal porcentajeDescuento,
        String moneda,
        BigDecimal montoMinimoCompra,
        BigDecimal montoMaximoDescuento,
        boolean aplicaSobreOfertas,
        boolean aplicaConCupon,
        LocalDateTime fechaInicio,
        LocalDateTime fechaFin,
        boolean activo,
        EstadoVigenciaPromocion estadoVigencia,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public DatosRespuestaPromocionMedioPago(PromocionMedioPago p, LocalDateTime ahora) {
        this(
                p.getId(),
                p.getNombre(),
                p.getDescripcion(),
                p.getMetodoPagoCodigo(),
                p.getPorcentajeDescuento(),
                p.getMoneda(),
                p.getMontoMinimoCompra(),
                p.getMontoMaximoDescuento(),
                p.isAplicaSobreOfertas(),
                p.isAplicaConCupon(),
                p.getFechaInicio(),
                p.getFechaFin(),
                p.isActivo(),
                p.obtenerEstadoVigencia(ahora),
                p.getCreatedAt(),
                p.getUpdatedAt()
        );
    }
}
