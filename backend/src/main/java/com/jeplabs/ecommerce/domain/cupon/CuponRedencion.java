package com.jeplabs.ecommerce.domain.cupon;

import com.jeplabs.ecommerce.domain.orden.Orden;
import com.jeplabs.ecommerce.domain.usuario.Usuario;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "cupon_redenciones")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class CuponRedencion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cupon_id", nullable = false)
    private Cupon cupon;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "orden_id", nullable = false)
    private Orden orden;

    @Column(name = "codigo_snapshot", length = 50)
    private String codigoSnapshot;

    @Column(name = "monto_descuento", nullable = false, precision = 10, scale = 2)
    private BigDecimal montoDescuento;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EstadoRedencionCupon estado;

    @Column(name = "creado_at", nullable = false, updatable = false)
    private LocalDateTime creadoAt;

    @Column(name = "actualizado_at", nullable = false)
    private LocalDateTime actualizadoAt;

    public CuponRedencion(
            Cupon cupon,
            Usuario usuario,
            Orden orden,
            BigDecimal montoDescuento,
            LocalDateTime ahora) {
        this.cupon = cupon;
        this.usuario = usuario;
        this.orden = orden;
        this.codigoSnapshot = cupon.getCodigo() != null ? cupon.getCodigo() : "AUTO-" + cupon.getId();
        this.montoDescuento = montoDescuento != null ? montoDescuento : BigDecimal.ZERO;
        this.estado = EstadoRedencionCupon.APLICADO;
        this.creadoAt = ahora;
        this.actualizadoAt = ahora;
    }

    public void liberar(LocalDateTime ahora) {
        this.estado = EstadoRedencionCupon.LIBERADO;
        this.actualizadoAt = ahora;
    }
}
