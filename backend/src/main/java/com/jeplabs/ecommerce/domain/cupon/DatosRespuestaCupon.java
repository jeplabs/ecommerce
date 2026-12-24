package com.jeplabs.ecommerce.domain.cupon;

import com.jeplabs.ecommerce.domain.promocion.DatosRespuestaPromocion;
import com.jeplabs.ecommerce.domain.promocion.EstadoVigenciaPromocion;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DatosRespuestaCupon(
        Long id,
        String codigo,
        boolean aplicacionAutomatica,
        String nombre,
        String descripcion,
        TipoBeneficioCupon tipoBeneficio,
        BigDecimal valor,
        String moneda,
        BigDecimal montoMinimoCompra,
        BigDecimal montoMaximoDescuento,
        boolean aplicaSobreOfertas,
        boolean incluyeEnvioExpress,
        boolean soloPrimeraCompra,
        boolean restringidoAUsuarios,
        Integer maxUsosTotales,
        int usosActuales,
        Integer maxUsosPorUsuario,
        LocalDateTime fechaInicio,
        LocalDateTime fechaFin,
        boolean activo,
        EstadoVigenciaPromocion estadoVigencia,
        List<DatosRespuestaPromocion.DatosProductoPromocion> productos,
        List<DatosRespuestaPromocion.DatosCategoriaPromocion> categorias,
        List<String> emailsPermitidos,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public DatosRespuestaCupon(Cupon cupon, LocalDateTime ahora) {
        this(
                cupon.getId(),
                cupon.getCodigo(),
                cupon.isAplicacionAutomatica(),
                cupon.getNombre(),
                cupon.getDescripcion(),
                cupon.getTipoBeneficio(),
                cupon.getValor(),
                cupon.getMoneda(),
                cupon.getMontoMinimoCompra(),
                cupon.getMontoMaximoDescuento(),
                cupon.isAplicaSobreOfertas(),
                cupon.isIncluyeEnvioExpress(),
                cupon.isSoloPrimeraCompra(),
                cupon.isRestringidoAUsuarios(),
                cupon.getMaxUsosTotales(),
                cupon.getUsosActuales(),
                cupon.getMaxUsosPorUsuario(),
                cupon.getFechaInicio(),
                cupon.getFechaFin(),
                cupon.isActivo(),
                cupon.obtenerEstadoVigencia(ahora),
                cupon.getProductos().stream()
                        .map(p -> new DatosRespuestaPromocion.DatosProductoPromocion(p.getId(), p.getSku(), p.getNombre()))
                        .toList(),
                cupon.getCategorias().stream()
                        .map(c -> new DatosRespuestaPromocion.DatosCategoriaPromocion(c.getId(), c.getNombre(), c.getSlug()))
                        .toList(),
                cupon.getEmailsPermitidos() != null
                        ? cupon.getEmailsPermitidos().stream().sorted().toList()
                        : List.of(),
                cupon.getCreatedAt(),
                cupon.getUpdatedAt()
        );
    }
}
