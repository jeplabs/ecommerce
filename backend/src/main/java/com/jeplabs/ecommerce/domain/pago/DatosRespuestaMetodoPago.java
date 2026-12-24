package com.jeplabs.ecommerce.domain.pago;

import java.math.BigDecimal;
import java.util.Map;

public record DatosRespuestaMetodoPago(
        Long id,
        String codigo,
        String nombre,
        String descripcion,
        TipoMetodoPago tipo,
        boolean activo,
        Integer ordenVisualizacion,
        Map<String, Object> configuracion,
        boolean tienePromocionPago,
        BigDecimal porcentajeDescuentoPago,
        String promocionPagoNombre,
        BigDecimal montoMaximoDescuentoPago
) {
    public DatosRespuestaMetodoPago(MetodoPago metodo) {
        this(metodo, null);
    }

    public DatosRespuestaMetodoPago(MetodoPago metodo, PromocionMedioPago promoVigente) {
        this(
                metodo.getId(),
                metodo.getCodigo(),
                metodo.getNombre(),
                metodo.getDescripcion(),
                metodo.getTipo(),
                metodo.isActivo(),
                metodo.getOrdenVisualizacion(),
                metodo.getConfiguracion(),
                promoVigente != null,
                promoVigente != null ? promoVigente.getPorcentajeDescuento() : null,
                promoVigente != null ? promoVigente.getNombre() : null,
                promoVigente != null ? promoVigente.getMontoMaximoDescuento() : null
        );
    }

    // Constructor secundario retrocompatible con firma previa
    public DatosRespuestaMetodoPago(
            Long id,
            String codigo,
            String nombre,
            String descripcion,
            TipoMetodoPago tipo,
            boolean activo,
            Integer ordenVisualizacion,
            Map<String, Object> configuracion) {
        this(
                id, codigo, nombre, descripcion, tipo, activo, ordenVisualizacion, configuracion,
                false, null, null, null
        );
    }
}
