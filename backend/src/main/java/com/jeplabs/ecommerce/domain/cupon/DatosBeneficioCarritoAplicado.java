package com.jeplabs.ecommerce.domain.cupon;

import java.math.BigDecimal;

public record DatosBeneficioCarritoAplicado(
        Long cuponId,
        String codigo,
        String nombre,
        boolean automatico,
        TipoBeneficioCupon tipoBeneficio,
        BigDecimal valor,
        BigDecimal montoDescuento,
        boolean otorgaEnvioGratis,
        boolean incluyeEnvioExpress
) {}
