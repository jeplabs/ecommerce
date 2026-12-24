package com.jeplabs.ecommerce.domain.pack;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record DatosItemPackInput(
        @NotNull(message = "El ID del producto es obligatorio")
        Long productoId,

        @NotNull(message = "La cantidad requerida es obligatoria")
        @Min(value = 1, message = "La cantidad requerida debe ser al menos 1")
        Integer cantidadRequerida
) {}
