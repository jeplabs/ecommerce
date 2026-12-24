package com.jeplabs.ecommerce.domain.pago;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record DatosActualizarPromocionMedioPago(
        @NotBlank(message = "El nombre de la promoción es obligatorio")
        @Size(max = 150, message = "El nombre no puede superar 150 caracteres")
        String nombre,

        @Size(max = 500, message = "La descripción no puede superar 500 caracteres")
        String descripcion,

        @NotBlank(message = "El código del método de pago es obligatorio")
        @Size(max = 50, message = "El código del método de pago no puede superar 50 caracteres")
        String metodoPagoCodigo,

        @NotNull(message = "El porcentaje de descuento es obligatorio")
        @DecimalMin(value = "0.01", message = "El porcentaje debe ser mayor a 0")
        @DecimalMax(value = "99.99", message = "El porcentaje debe ser menor a 100")
        BigDecimal porcentajeDescuento,

        @Size(max = 10, message = "La moneda no puede superar 10 caracteres")
        String moneda,

        @DecimalMin(value = "0.01", message = "El monto mínimo de compra debe ser mayor a 0")
        BigDecimal montoMinimoCompra,

        @DecimalMin(value = "0.01", message = "El monto máximo de descuento debe ser mayor a 0")
        BigDecimal montoMaximoDescuento,

        Boolean aplicaSobreOfertas,

        Boolean aplicaConCupon,

        @NotNull(message = "La fecha de inicio es obligatoria")
        LocalDateTime fechaInicio,

        @NotNull(message = "La fecha de fin es obligatoria")
        LocalDateTime fechaFin,

        Boolean activo
) {}
