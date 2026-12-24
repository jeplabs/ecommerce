package com.jeplabs.ecommerce.domain.pack;

import java.math.BigDecimal;

public record DatosPackAplicadoCarrito(
        Long packId,
        String nombre,
        int combosAplicados,
        BigDecimal montoAhorro
) {}
