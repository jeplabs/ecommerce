package com.jeplabs.ecommerce.domain.carrito;

import com.jeplabs.ecommerce.domain.producto.PrecioHistorial;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.promocion.DatosPromocionAplicada;
import com.jeplabs.ecommerce.domain.promocion.PromocionService;

import java.math.BigDecimal;

public record DatosRespuestaCarritoItem(
        Long id,
        Long productoId,
        String nombreProducto,
        String skuProducto,
        Integer cantidad,
        BigDecimal precioUnitario,
        BigDecimal subtotal,
        boolean tienePromocion,
        BigDecimal precioOriginal,
        BigDecimal porcentajeDescuento,
        BigDecimal montoDescuentoUnitario
) {
    public DatosRespuestaCarritoItem(CarritoItem item) {
        this(item, PromocionService.ContextoPromocionesVigentes.vacio());
    }

    public DatosRespuestaCarritoItem(
            CarritoItem item,
            PromocionService.ContextoPromocionesVigentes contextoPromociones) {
        this(
                item,
                obtenerPrecioNormal(item),
                contextoPromociones != null
                        ? contextoPromociones.calcularParaProducto(
                                item.getProducto(),
                                obtenerPrecioNormal(item))
                        : DatosPromocionAplicada.sinPromocion()
        );
    }

    private DatosRespuestaCarritoItem(
            CarritoItem item,
            BigDecimal precioNormal,
            DatosPromocionAplicada promo) {
        this(
                item.getId(),
                item.getProducto().getId(),
                item.getProducto().getNombre(),
                item.getProducto().getSku(),
                item.getCantidad(),
                item.getPrecioUnitario(),
                item.calcularSubtotal(),
                promo.tienePromocion(),
                promo.tienePromocion() ? precioNormal : null,
                promo.porcentajeDescuento(),
                promo.montoDescuento()
        );
    }

    // Constructor secundario retrocompatible para tests con firma previa
    public DatosRespuestaCarritoItem(
            Long id,
            Long productoId,
            String nombreProducto,
            String skuProducto,
            Integer cantidad,
            BigDecimal precioUnitario,
            BigDecimal subtotal) {
        this(
                id, productoId, nombreProducto, skuProducto, cantidad,
                precioUnitario, subtotal, false, null, null, null
        );
    }

    private static BigDecimal obtenerPrecioNormal(CarritoItem item) {
        Producto producto = item.getProducto();
        if (producto == null || producto.getPrecios() == null) {
            return item.getPrecioUnitario();
        }
        return producto.getPrecios().stream()
                .filter(p -> p.getFechaFin() == null)
                .findFirst()
                .map(PrecioHistorial::getPrecioVenta)
                .orElse(item.getPrecioUnitario());
    }
}
