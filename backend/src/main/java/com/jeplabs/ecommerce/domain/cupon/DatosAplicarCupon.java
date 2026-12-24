package com.jeplabs.ecommerce.domain.cupon;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DatosAplicarCupon(
        @NotBlank(message = "El código del cupón es obligatorio")
        @Size(max = 50, message = "El código no puede superar 50 caracteres")
        String codigo
) {}
