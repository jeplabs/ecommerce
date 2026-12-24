package com.jeplabs.ecommerce.domain.carrito;

import jakarta.validation.constraints.Min;

public record DatosAgregarPackCarrito(
        @Min(value = 1, message = "La cantidad de packs debe ser al menos 1")
        Integer cantidad
) {}
