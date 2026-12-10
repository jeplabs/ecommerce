package com.jeplabs.ecommerce.domain.favorito;

import com.jeplabs.ecommerce.domain.producto.PrecioHistorial;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.producto.ProductoImagen;
import com.jeplabs.ecommerce.domain.promocion.DatosPromocionAplicada;
import com.jeplabs.ecommerce.domain.promocion.PromocionService;

import java.math.BigDecimal;
import java.time.LocalDateTime;

// DTO diseñado para acoplarse con la interfaz FavoriteProduct del frontend
public record DatosRespuestaFavorito(
        Long productId,
        String slug,
        String nombre,
        BigDecimal precioVenta,
        boolean tienePromocion,
        BigDecimal porcentajeDescuento,
        BigDecimal precioConDescuento,
        BigDecimal montoDescuento,
        String moneda,
        String imagenUrl,
        LocalDateTime guardadoAt
) {
    public DatosRespuestaFavorito(Favorito favorito) {
        this(favorito, PromocionService.ContextoPromocionesVigentes.vacio());
    }

    public DatosRespuestaFavorito(
            Favorito favorito,
            PromocionService.ContextoPromocionesVigentes contextoPromociones) {
        this(
                favorito,
                precioActual(favorito.getProducto()),
                contextoPromociones != null
                        ? contextoPromociones.calcularParaProducto(
                                favorito.getProducto(),
                                precioActual(favorito.getProducto()))
                        : DatosPromocionAplicada.sinPromocion()
        );
    }

    private DatosRespuestaFavorito(
            Favorito favorito,
            BigDecimal precioNormal,
            DatosPromocionAplicada promo) {
        this(
                favorito.getProducto().getId(),
                favorito.getProducto().getSlug(),
                favorito.getProducto().getNombre(),
                precioNormal,
                promo.tienePromocion(),
                promo.porcentajeDescuento(),
                promo.precioConDescuento(),
                promo.montoDescuento(),
                monedaActual(favorito.getProducto()),
                imagenPrincipal(favorito.getProducto()),
                favorito.getCreadoAt()
        );
    }

    // Constructor secundario retrocompatible para tests con firma previa
    public DatosRespuestaFavorito(
            Long productId,
            String slug,
            String nombre,
            BigDecimal precioVenta,
            String moneda,
            String imagenUrl,
            LocalDateTime guardadoAt) {
        this(
                productId, slug, nombre, precioVenta,
                false, null, null, null,
                moneda, imagenUrl, guardadoAt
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
                .orElse("CLP");
    }

    private static String imagenPrincipal(Producto producto) {
        return producto.getImagenes().stream()
                .filter(ProductoImagen::isPrincipal)
                .findFirst()
                .map(ProductoImagen::getUrl)
                .orElse(null);
    }
}
