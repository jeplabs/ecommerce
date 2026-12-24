package com.jeplabs.ecommerce.domain.pack;

import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.producto.ProductoImagen;
import com.jeplabs.ecommerce.domain.promocion.EstadoVigenciaPromocion;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DatosRespuestaPackPromocion(
        Long id,
        String nombre,
        String descripcion,
        String imagenUrl,
        TipoDescuentoPack tipoDescuento,
        BigDecimal valorDescuento,
        String moneda,
        Integer maxPacksPorOrden,
        LocalDateTime fechaInicio,
        LocalDateTime fechaFin,
        boolean activo,
        EstadoVigenciaPromocion estadoVigencia,
        boolean disponible,
        int stockDisponiblePack,
        BigDecimal precioNormalTotal,
        BigDecimal precioPackFinal,
        BigDecimal montoAhorro,
        List<DatosItemPackRespuesta> items,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public record DatosItemPackRespuesta(
            Long productoId,
            String sku,
            String nombre,
            String slug,
            String imagenPrincipalUrl,
            int cantidadRequerida,
            BigDecimal precioUnitarioNormal,
            int stockIndividual
    ) {
        public static DatosItemPackRespuesta desde(PackPromocionItem item, BigDecimal precioUnitarioNormal) {
            Producto p = item.getProducto();
            String img = null;
            if (p.getImagenes() != null && !p.getImagenes().isEmpty()) {
                img = p.getImagenes().stream()
                        .filter(ProductoImagen::isPrincipal)
                        .findFirst()
                        .map(ProductoImagen::getUrl)
                        .orElse(p.getImagenes().get(0).getUrl());
            }
            return new DatosItemPackRespuesta(
                    p.getId(),
                    p.getSku(),
                    p.getNombre(),
                    p.getSlug(),
                    img,
                    item.getCantidadRequerida(),
                    precioUnitarioNormal,
                    p.getStock() != null ? p.getStock() : 0
            );
        }
    }
}
