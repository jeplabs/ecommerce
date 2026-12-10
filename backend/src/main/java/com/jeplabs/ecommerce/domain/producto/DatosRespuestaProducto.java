package com.jeplabs.ecommerce.domain.producto;

import com.jeplabs.ecommerce.domain.categoria.DatosRespuestaCategoria;
import com.jeplabs.ecommerce.domain.promocion.DatosPromocionAplicada;
import com.jeplabs.ecommerce.domain.promocion.PromocionService;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

// Respuesta pública, no incluye precio de costo ni margen.
// El precio normal se obtiene del historial donde fechaFin es null.
// Si existe una promoción vigente, expone además porcentaje, nuevo precio y monto de descuento.
public record DatosRespuestaProducto(
        Long id,
        String sku,
        String nombre,
        String slug,
        String descripcion,
        Map<String, Object> specs,
        Integer stock,
        EstadoProducto estado,
        BigDecimal precioVenta,
        boolean tienePromocion,
        BigDecimal porcentajeDescuento,
        BigDecimal precioConDescuento,
        BigDecimal montoDescuento,
        String promocionNombre,
        LocalDateTime promocionFechaInicio,
        LocalDateTime promocionFechaFin,
        String moneda,
        List<DatosRespuestaImagen> imagenes,
        List<DatosRespuestaCategoria> categorias,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    // Constructor retrocompatible sin contexto explícito de promociones
    public DatosRespuestaProducto(Producto producto) {
        this(producto, PromocionService.ContextoPromocionesVigentes.vacio());
    }

    public DatosRespuestaProducto(
            Producto producto,
            PromocionService.ContextoPromocionesVigentes contextoPromociones) {
        this(
                producto,
                precioActual(producto),
                contextoPromociones != null
                        ? contextoPromociones.calcularParaProducto(producto, precioActual(producto))
                        : DatosPromocionAplicada.sinPromocion()
        );
    }

    private DatosRespuestaProducto(
            Producto producto,
            BigDecimal precioNormal,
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
                precioNormal,
                promo.tienePromocion(),
                promo.porcentajeDescuento(),
                promo.precioConDescuento(),
                promo.montoDescuento(),
                promo.promocionNombre(),
                promo.fechaInicio(),
                promo.fechaFin(),
                monedaActual(producto),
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
    public DatosRespuestaProducto(
            Long id,
            String sku,
            String nombre,
            String slug,
            String descripcion,
            Map<String, Object> specs,
            Integer stock,
            EstadoProducto estado,
            BigDecimal precioVenta,
            String moneda,
            List<DatosRespuestaImagen> imagenes,
            List<DatosRespuestaCategoria> categorias,
            LocalDateTime createdAt,
            LocalDateTime updatedAt) {
        this(
                id, sku, nombre, slug, descripcion, specs, stock, estado,
                precioVenta, false, null, null, null, null, null, null,
                moneda, imagenes, categorias, createdAt, updatedAt
        );
    }

    private static BigDecimal precioActual(Producto producto) {
        return producto.getPrecios().stream()
                .filter(p -> p.getFechaFin() == null)
                .findFirst()
                .map(PrecioHistorial::getPrecioVenta)
                .orElse(BigDecimal.ZERO);
    }

    private static String monedaActual(Producto producto) {
        return producto.getPrecios().stream()
                .filter(p -> p.getFechaFin() == null)
                .findFirst()
                .map(PrecioHistorial::getMoneda)
                .orElse("USD");
    }
}
