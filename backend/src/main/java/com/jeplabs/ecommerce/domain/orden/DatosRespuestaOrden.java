package com.jeplabs.ecommerce.domain.orden;

import com.jeplabs.ecommerce.domain.pago.TipoMetodoPago;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DatosRespuestaOrden(
        Long id,
        EstadoOrden estado,
        Long direccionId,
        Long sucursalId,
        DatosRespuestaDireccionOrden direccionEnvio,
        String servicioEnvio,
        FormaPagoEnvio formaPagoEnvio,
        String metodoPago,
        String metodoPagoNombre,
        TipoMetodoPago tipoMetodoPago,
        List<DatosRespuestaOrdenItem> items,
        String cuponCodigo,
        BigDecimal descuentoCarrito,
        BigDecimal descuentoMedioPago,
        String promocionPagoNombre,
        boolean envioGratisPromocional,
        BigDecimal subtotal,
        BigDecimal iva,
        BigDecimal costoEnvio,
        String notaEnvio,
        BigDecimal total,
        String comprobanteUrl,
        String comprobanteNombre,
        LocalDateTime comprobanteFecha,
        String notas,
        LocalDateTime creadoAt,
        LocalDateTime actualizadoAt
) {
    // Constructor retrocompatible de 21 argumentos
    public DatosRespuestaOrden(
            Long id,
            EstadoOrden estado,
            Long direccionId,
            DatosRespuestaDireccionOrden direccionEnvio,
            String servicioEnvio,
            FormaPagoEnvio formaPagoEnvio,
            String metodoPago,
            String metodoPagoNombre,
            TipoMetodoPago tipoMetodoPago,
            List<DatosRespuestaOrdenItem> items,
            BigDecimal subtotal,
            BigDecimal iva,
            BigDecimal costoEnvio,
            String notaEnvio,
            BigDecimal total,
            String comprobanteUrl,
            String comprobanteNombre,
            LocalDateTime comprobanteFecha,
            String notas,
            LocalDateTime creadoAt,
            LocalDateTime actualizadoAt
    ) {
        this(
                id,
                estado,
                direccionId,
                null,
                direccionEnvio,
                servicioEnvio,
                formaPagoEnvio,
                metodoPago,
                metodoPagoNombre,
                tipoMetodoPago,
                items,
                null,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                null,
                false,
                subtotal,
                iva,
                costoEnvio,
                notaEnvio,
                total,
                comprobanteUrl,
                comprobanteNombre,
                comprobanteFecha,
                notas,
                creadoAt,
                actualizadoAt
        );
    }

    // Constructor retrocompatible de 22 argumentos
    public DatosRespuestaOrden(
            Long id,
            EstadoOrden estado,
            Long direccionId,
            Long sucursalId,
            DatosRespuestaDireccionOrden direccionEnvio,
            String servicioEnvio,
            FormaPagoEnvio formaPagoEnvio,
            String metodoPago,
            String metodoPagoNombre,
            TipoMetodoPago tipoMetodoPago,
            List<DatosRespuestaOrdenItem> items,
            BigDecimal subtotal,
            BigDecimal iva,
            BigDecimal costoEnvio,
            String notaEnvio,
            BigDecimal total,
            String comprobanteUrl,
            String comprobanteNombre,
            LocalDateTime comprobanteFecha,
            String notas,
            LocalDateTime creadoAt,
            LocalDateTime actualizadoAt
    ) {
        this(
                id,
                estado,
                direccionId,
                sucursalId,
                direccionEnvio,
                servicioEnvio,
                formaPagoEnvio,
                metodoPago,
                metodoPagoNombre,
                tipoMetodoPago,
                items,
                null,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                null,
                false,
                subtotal,
                iva,
                costoEnvio,
                notaEnvio,
                total,
                comprobanteUrl,
                comprobanteNombre,
                comprobanteFecha,
                notas,
                creadoAt,
                actualizadoAt
        );
    }

    public DatosRespuestaOrden(Orden orden) {
        this(
                orden.getId(),
                orden.getEstado(),
                orden.getDireccion() != null ? orden.getDireccion().getId() : null,
                orden.getSucursal() != null ? orden.getSucursal().getId() : null,
                new DatosRespuestaDireccionOrden(orden),
                orden.getServicioEnvio() != null ? orden.getServicioEnvio().getNombre() : null,
                orden.getFormaPagoEnvio(),
                orden.getMetodoPagoCodigo(),
                orden.getMetodoPago() != null ? orden.getMetodoPago().getNombre() : null,
                orden.getTipoMetodoPago(),
                orden.getItems().stream()
                        .map(DatosRespuestaOrdenItem::new)
                        .toList(),
                orden.getCuponCodigo(),
                orden.getDescuentoCarrito() != null ? orden.getDescuentoCarrito() : BigDecimal.ZERO,
                orden.getDescuentoMedioPago() != null ? orden.getDescuentoMedioPago() : BigDecimal.ZERO,
                orden.getPromocionPagoNombre(),
                orden.isEnvioGratisPromocional(),
                orden.getSubtotal(),
                orden.getIva(),
                orden.getCostoEnvio(),
                orden.getNotaEnvio(),
                orden.getTotal(),
                orden.getComprobanteUrl(),
                orden.getComprobanteNombre(),
                orden.getComprobanteFecha(),
                orden.getNotas(),
                orden.getCreadoAt(),
                orden.getActualizadoAt()
        );
    }
}
