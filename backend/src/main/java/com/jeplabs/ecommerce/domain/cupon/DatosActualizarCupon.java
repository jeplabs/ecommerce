package com.jeplabs.ecommerce.domain.cupon;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DatosActualizarCupon(
        @Size(max = 50, message = "El código no puede superar 50 caracteres")
        String codigo,

        Boolean aplicacionAutomatica,

        @NotBlank(message = "El nombre del cupón o campaña es obligatorio")
        @Size(max = 150, message = "El nombre no puede superar 150 caracteres")
        String nombre,

        @Size(max = 500, message = "La descripción no puede superar 500 caracteres")
        String descripcion,

        @NotNull(message = "El tipo de beneficio es obligatorio")
        TipoBeneficioCupon tipoBeneficio,

        @DecimalMin(value = "0.01", message = "El valor del beneficio debe ser mayor a 0")
        BigDecimal valor,

        @Size(max = 10, message = "La moneda no puede superar 10 caracteres")
        String moneda,

        @DecimalMin(value = "0.01", message = "El monto mínimo de compra debe ser mayor a 0")
        BigDecimal montoMinimoCompra,

        @DecimalMin(value = "0.01", message = "El monto máximo de descuento debe ser mayor a 0")
        BigDecimal montoMaximoDescuento,

        Boolean aplicaSobreOfertas,

        Boolean incluyeEnvioExpress,

        Boolean soloPrimeraCompra,

        Boolean restringidoAUsuarios,

        @Min(value = 1, message = "El máximo de usos totales debe ser al menos 1")
        Integer maxUsosTotales,

        @Min(value = 1, message = "El máximo de usos por usuario debe ser al menos 1")
        Integer maxUsosPorUsuario,

        @NotNull(message = "La fecha de inicio es obligatoria")
        LocalDateTime fechaInicio,

        @NotNull(message = "La fecha de fin es obligatoria")
        LocalDateTime fechaFin,

        Boolean activo,

        List<Long> productoIds,

        List<Long> categoriaIds,

        List<String> emailsPermitidos
) {}
