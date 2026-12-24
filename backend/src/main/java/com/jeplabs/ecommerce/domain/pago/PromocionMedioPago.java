package com.jeplabs.ecommerce.domain.pago;

import com.jeplabs.ecommerce.domain.promocion.EstadoVigenciaPromocion;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Locale;

@Entity
@Table(name = "promociones_medio_pago")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class PromocionMedioPago {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nombre;

    @Column(length = 500)
    private String descripcion;

    @Column(name = "metodo_pago_codigo", nullable = false, length = 50)
    private String metodoPagoCodigo;

    @Column(name = "porcentaje_descuento", nullable = false, precision = 5, scale = 2)
    private BigDecimal porcentajeDescuento;

    @Column(length = 10)
    private String moneda;

    @Column(name = "monto_minimo_compra", precision = 10, scale = 2)
    private BigDecimal montoMinimoCompra;

    @Column(name = "monto_maximo_descuento", precision = 10, scale = 2)
    private BigDecimal montoMaximoDescuento;

    @Column(name = "aplica_sobre_ofertas", nullable = false)
    private boolean aplicaSobreOfertas;

    @Column(name = "aplica_con_cupon", nullable = false)
    private boolean aplicaConCupon;

    @Column(name = "fecha_inicio", nullable = false)
    private LocalDateTime fechaInicio;

    @Column(name = "fecha_fin", nullable = false)
    private LocalDateTime fechaFin;

    @Column(nullable = false)
    private boolean activo;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public PromocionMedioPago(DatosCrearPromocionMedioPago datos, LocalDateTime ahora) {
        aplicar(
                datos.nombre(),
                datos.descripcion(),
                datos.metodoPagoCodigo(),
                datos.porcentajeDescuento(),
                datos.moneda(),
                datos.montoMinimoCompra(),
                datos.montoMaximoDescuento(),
                datos.aplicaSobreOfertas() != null ? datos.aplicaSobreOfertas() : true,
                Boolean.TRUE.equals(datos.aplicaConCupon()),
                datos.fechaInicio(),
                datos.fechaFin(),
                datos.activo() != null ? datos.activo() : true
        );
        this.createdAt = ahora;
        this.updatedAt = ahora;
    }

    public void actualizar(DatosActualizarPromocionMedioPago datos, LocalDateTime ahora) {
        aplicar(
                datos.nombre(),
                datos.descripcion(),
                datos.metodoPagoCodigo(),
                datos.porcentajeDescuento(),
                datos.moneda(),
                datos.montoMinimoCompra(),
                datos.montoMaximoDescuento(),
                datos.aplicaSobreOfertas() != null ? datos.aplicaSobreOfertas() : this.aplicaSobreOfertas,
                datos.aplicaConCupon() != null ? datos.aplicaConCupon() : this.aplicaConCupon,
                datos.fechaInicio(),
                datos.fechaFin(),
                datos.activo() != null ? datos.activo() : this.activo
        );
        this.updatedAt = ahora;
    }

    private void aplicar(
            String nombreRaw,
            String descRaw,
            String codigoRaw,
            BigDecimal pctRaw,
            String monedaRaw,
            BigDecimal minRaw,
            BigDecimal maxRaw,
            boolean sobreOfertas,
            boolean conCupon,
            LocalDateTime inicio,
            LocalDateTime fin,
            boolean estadoActivo) {
        this.nombre = nombreRaw.trim();
        this.descripcion = descRaw != null && !descRaw.isBlank() ? descRaw.trim() : null;
        this.metodoPagoCodigo = codigoRaw.trim().toUpperCase(Locale.ROOT);
        this.porcentajeDescuento = pctRaw.setScale(2, RoundingMode.HALF_UP);
        this.moneda = monedaRaw != null && !monedaRaw.isBlank() ? monedaRaw.trim().toUpperCase(Locale.ROOT) : null;
        this.montoMinimoCompra = minRaw != null ? minRaw.setScale(2, RoundingMode.HALF_UP) : null;
        this.montoMaximoDescuento = maxRaw != null ? maxRaw.setScale(2, RoundingMode.HALF_UP) : null;
        this.aplicaSobreOfertas = sobreOfertas;
        this.aplicaConCupon = conCupon;
        this.fechaInicio = inicio;
        this.fechaFin = fin;
        this.activo = estadoActivo;
    }

    public void toggleActivo(LocalDateTime ahora) {
        this.activo = !this.activo;
        this.updatedAt = ahora;
    }

    public boolean estaVigente(LocalDateTime ahora) {
        if (!this.activo || this.fechaInicio == null || this.fechaFin == null || ahora == null) {
            return false;
        }
        return !ahora.isBefore(this.fechaInicio) && !ahora.isAfter(this.fechaFin);
    }

    public EstadoVigenciaPromocion obtenerEstadoVigencia(LocalDateTime ahora) {
        if (!this.activo) {
            return EstadoVigenciaPromocion.INACTIVA;
        }
        if (ahora.isBefore(this.fechaInicio)) {
            return EstadoVigenciaPromocion.PROGRAMADA;
        }
        if (ahora.isAfter(this.fechaFin)) {
            return EstadoVigenciaPromocion.EXPIRADA;
        }
        return EstadoVigenciaPromocion.VIGENTE;
    }

    public boolean esCompatibleConMoneda(String codigoMonedaActiva) {
        if (this.moneda == null || codigoMonedaActiva == null) {
            return true;
        }
        return this.moneda.equalsIgnoreCase(codigoMonedaActiva);
    }
}
