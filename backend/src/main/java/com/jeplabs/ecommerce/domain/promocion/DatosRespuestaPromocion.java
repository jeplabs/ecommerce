package com.jeplabs.ecommerce.domain.promocion;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DatosRespuestaPromocion(
        Long id,
        String nombre,
        String descripcion,
        BigDecimal porcentajeDescuento,
        LocalDateTime fechaInicio,
        LocalDateTime fechaFin,
        boolean activo,
        EstadoVigenciaPromocion estadoVigencia,
        List<DatosProductoPromocion> productos,
        List<DatosCategoriaPromocion> categorias,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public record DatosProductoPromocion(Long id, String sku, String nombre) {}

    public record DatosCategoriaPromocion(Long id, String nombre, String slug) {}

    public DatosRespuestaPromocion(Promocion promocion) {
        this(promocion, LocalDateTime.now());
    }

    public DatosRespuestaPromocion(Promocion promocion, LocalDateTime ahora) {
        this(
                promocion.getId(),
                promocion.getNombre(),
                promocion.getDescripcion(),
                promocion.getPorcentajeDescuento(),
                promocion.getFechaInicio(),
                promocion.getFechaFin(),
                promocion.isActivo(),
                promocion.obtenerEstadoVigencia(ahora),
                promocion.getProductos().stream()
                        .map(p -> new DatosProductoPromocion(p.getId(), p.getSku(), p.getNombre()))
                        .toList(),
                promocion.getCategorias().stream()
                        .map(c -> new DatosCategoriaPromocion(c.getId(), c.getNombre(), c.getSlug()))
                        .toList(),
                promocion.getCreatedAt(),
                promocion.getUpdatedAt()
        );
    }
}
