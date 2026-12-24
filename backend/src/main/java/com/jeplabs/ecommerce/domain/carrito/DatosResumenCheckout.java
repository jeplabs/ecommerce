package com.jeplabs.ecommerce.domain.carrito;

import com.jeplabs.ecommerce.domain.cupon.DatosBeneficioCarritoAplicado;
import com.jeplabs.ecommerce.domain.pack.DatosPackAplicadoCarrito;

import java.math.BigDecimal;
import java.util.List;

public record DatosResumenCheckout(
        BigDecimal subtotalSinDescuentos,
        BigDecimal descuentoCatalogo,
        BigDecimal descuentoPacks,
        List<DatosPackAplicadoCarrito> packsAplicados,
        DatosBeneficioCarritoAplicado beneficioCarrito,
        BigDecimal descuentoCupon,
        String metodoPagoCodigo,
        String promocionPagoNombre,
        BigDecimal porcentajeDescuentoPago,
        BigDecimal descuentoMedioPago,
        BigDecimal subtotalNetoProductos,
        BigDecimal costoEnvio,
        boolean envioGratisAplicado,
        boolean envioGratisPromocional,
        String motivoEnvioGratis,
        BigDecimal montoFaltanteEnvioGratis,
        BigDecimal ivaTotal,
        BigDecimal totalPagar
) {}
