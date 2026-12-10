package com.jeplabs.ecommerce.domain.promocion;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DatosActualizarPromocion(
        @NotBlank(message = "El nombre de la promoción es obligatorio")
        @Size(max = 150, message = "El nombre no puede superar 150 caracteres")
        String nombre,

        @Size(max = 500, message = "La descripción no puede superar 500 caracteres")
        String descripcion,

        @NotNull(message = "El porcentaje de descuento es obligatorio")
        @DecimalMin(value = "0.01", message = "El porcentaje de descuento debe ser mayor a 0")
        @DecimalMax(value = "99.99", message = "El porcentaje de descuento debe ser menor a 100")
        BigDecimal porcentajeDescuento,

        @NotNull(message = "La fecha de inicio es obligatoria")
        LocalDateTime fechaInicio,

        @NotNull(message = "La fecha de fin es obligatoria")
        LocalDateTime fechaFin,

        Boolean activo,

        List<Long> productoIds,

        List<Long> categoriaIds
) {}
