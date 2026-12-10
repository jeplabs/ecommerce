package com.jeplabs.ecommerce.domain.producto;

import com.jeplabs.ecommerce.domain.categoria.DatosRespuestaCategoria;
import com.jeplabs.ecommerce.domain.promocion.DatosPromocionAplicada;
import com.jeplabs.ecommerce.domain.promocion.PromocionService;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

// Respuesta exclusiva para admin que incluye precio de costo, margen calculado y estado de promoción vigente.
public record DatosRespuestaProductoAdmin(
        Long id,
        String sku,
        String nombre,
        String slug,
        String descripcion,
        Map<String, Object> specs,
        Integer stock,
        EstadoProducto estado,
        BigDecimal precioVenta,
        BigDecimal precioCosto,
        BigDecimal margenPorcentaje,
        boolean tienePromocion,
        BigDecimal porcentajeDescuento,
        BigDecimal precioConDescuento,
        BigDecimal montoDescuento,
        String promocionNombre,
        String moneda,
        List<DatosRespuestaImagen> imagenes,
        List<DatosRespuestaCategoria> categorias,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public DatosRespuestaProductoAdmin(Producto producto) {
        this(producto, PromocionService.ContextoPromocionesVigentes.vacio());
    }

    public DatosRespuestaProductoAdmin(
            Producto producto,
            PromocionService.ContextoPromocionesVigentes contextoPromociones) {
        this(
                producto,
                precioActual(producto),
                contextoPromociones != null
                        ? contextoPromociones.calcularParaProducto(producto, precioActual(producto).getPrecioVenta())
                        : DatosPromocionAplicada.sinPromocion()
        );
    }

    private DatosRespuestaProductoAdmin(
            Producto producto,
            PrecioHistorial historial,
            DatosPromocionAplicada promo) {
        this(
                producto.getId(),
                producto.getSku(),
                producto.getNombre(),
                producto.getSlug(),
                producto.getDescripcion(),
                producto.getSpecs(),
                producto.getStock(),
                producto.getEstado(),
                historial.getPrecioVenta(),
                historial.getPrecioCosto(),
                historial.calcularMargen(),
                promo.tienePromocion(),
                promo.porcentajeDescuento(),
                promo.precioConDescuento(),
                promo.montoDescuento(),
                promo.promocionNombre(),
                historial.getMoneda(),
                producto.getImagenes()
                        .stream()
                        .map(DatosRespuestaImagen::new)
                        .toList(),
                producto.getCategorias()
                        .stream()
                        .map(DatosRespuestaCategoria::new)
                        .toList(),
                producto.getCreatedAt(),
                producto.getUpdatedAt()
        );
    }

    // Constructor secundario retrocompatible para tests con firma previa
    public DatosRespuestaProductoAdmin(
            Long id,
            String sku,
            String nombre,
            String slug,
            String descripcion,
            Map<String, Object> specs,
            Integer stock,
            EstadoProducto estado,
            BigDecimal precioVenta,
            BigDecimal precioCosto,
            BigDecimal margenPorcentaje,
            String moneda,
            List<DatosRespuestaImagen> imagenes,
            List<DatosRespuestaCategoria> categorias,
            LocalDateTime createdAt,
            LocalDateTime updatedAt) {
        this(
                id, sku, nombre, slug, descripcion, specs, stock, estado,
                precioVenta, precioCosto, margenPorcentaje,
                false, null, null, null, null,
                moneda, imagenes, categorias, createdAt, updatedAt
        );
    }

    private static PrecioHistorial precioActual(Producto producto) {
        return producto.getPrecios().stream()
                .filter(p -> p.getFechaFin() == null)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Producto sin precio activo"));
    }
}
