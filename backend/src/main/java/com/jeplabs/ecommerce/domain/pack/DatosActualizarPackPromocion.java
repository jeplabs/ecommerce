package com.jeplabs.ecommerce.domain.pack;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DatosActualizarPackPromocion(
        @NotBlank(message = "El nombre del pack es obligatorio")
        @Size(max = 150, message = "El nombre no puede superar 150 caracteres")
        String nombre,

        @Size(max = 500, message = "La descripción no puede superar 500 caracteres")
        String descripcion,

        @Size(max = 500, message = "La URL de imagen no puede superar 500 caracteres")
        String imagenUrl,

        @NotNull(message = "El tipo de descuento del pack es obligatorio")
        TipoDescuentoPack tipoDescuento,

        @NotNull(message = "El valor de descuento es obligatorio")
        @DecimalMin(value = "0.01", message = "El valor de descuento debe ser mayor a 0")
        BigDecimal valorDescuento,

        @Size(max = 10, message = "La moneda no puede superar 10 caracteres")
        String moneda,

        @Min(value = 1, message = "El máximo de packs por orden debe ser al menos 1")
        Integer maxPacksPorOrden,

        @NotNull(message = "La fecha de inicio es obligatoria")
        LocalDateTime fechaInicio,

        @NotNull(message = "La fecha de fin es obligatoria")
        LocalDateTime fechaFin,

        Boolean activo,

        @NotEmpty(message = "El pack debe contener productos")
        @Size(min = 2, message = "El pack debe estar compuesto por al menos 2 productos")
        List<@Valid DatosItemPackInput> items
) {}
