package com.jeplabs.ecommerce.domain.orden;

import java.math.BigDecimal;

public record DatosRespuestaOrdenItem(
        Long id,
        Long productoId,
        String sku,
        String nombreProducto,
        Integer cantidad,
        BigDecimal precioOriginal,
        BigDecimal descuentoUnitario,
        String etiquetaPromocion,
        BigDecimal precioUnitario,  // con IVA incluido
        BigDecimal precioBase,      // sin IVA
        BigDecimal ivaUnitario,     // IVA por unidad
        BigDecimal subtotal
) {
    public DatosRespuestaOrdenItem(
            Long id,
            Long productoId,
            String sku,
            String nombreProducto,
            Integer cantidad,
            BigDecimal precioUnitario,
            BigDecimal precioBase,
            BigDecimal ivaUnitario,
            BigDecimal subtotal) {
        this(
                id, productoId, sku, nombreProducto, cantidad,
                precioUnitario, BigDecimal.ZERO, null,
                precioUnitario, precioBase, ivaUnitario, subtotal
        );
    }

    public DatosRespuestaOrdenItem(OrdenItem item) {
        this(
                item.getId(),
                item.getProducto().getId(),
                item.getSku(),
                item.getNombreProducto(),
                item.getCantidad(),
                item.getPrecioOriginal() != null ? item.getPrecioOriginal() : item.getPrecioUnitario(),
                item.getDescuentoUnitario() != null ? item.getDescuentoUnitario() : BigDecimal.ZERO,
                item.getEtiquetaPromocion(),
                item.getPrecioUnitario(),
                item.getPrecioBase(),
                item.getIvaUnitario(),
                item.getSubtotal()
        );
    }
}
