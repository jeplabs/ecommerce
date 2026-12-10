package com.jeplabs.ecommerce.domain.promocion;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record DatosPromocionAplicada(
        boolean tienePromocion,
        Long promocionId,
        String promocionNombre,
        BigDecimal porcentajeDescuento,
        BigDecimal precioConDescuento,
        BigDecimal montoDescuento,
        LocalDateTime fechaInicio,
        LocalDateTime fechaFin
) {
    public static DatosPromocionAplicada sinPromocion() {
        return new DatosPromocionAplicada(false, null, null, null, null, null, null, null);
    }
}
