package com.jeplabs.ecommerce.domain.envio;

import java.math.BigDecimal;
import java.util.List;

public record DatosRespuestaOpcionesEnvio(
        boolean envioGratis,
        BigDecimal costoEnvio,          // null si no aplica envío gratis
        BigDecimal montoMinimoGratis,   // para mostrar "Faltan Q X para envío gratis"
        boolean envioGratisPromocional,
        String motivoEnvioGratis,
        List<DatosRespuestaServicioEnvio> servicios
) {
    public DatosRespuestaOpcionesEnvio(
            boolean envioGratis,
            BigDecimal costoEnvio,
            BigDecimal montoMinimoGratis,
            List<DatosRespuestaServicioEnvio> servicios) {
        this(envioGratis, costoEnvio, montoMinimoGratis, false, null, servicios);
    }
}
