package com.jeplabs.ecommerce.domain.carrito;

import com.jeplabs.ecommerce.domain.cupon.Cupon;
import com.jeplabs.ecommerce.domain.usuario.Usuario;
import jakarta.persistence.*;
import lombok.*;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "carritos")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class Carrito {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cupon_id")
    private Cupon cupon;

    @Enumerated(EnumType.STRING)
    private EstadoCarrito estado;

    @OneToMany(mappedBy = "carrito", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<CarritoItem> items = new ArrayList<>();

    private LocalDateTime creadoAt;
    private LocalDateTime actualizadoAt;

    private LocalDateTime expiraAt;
    private boolean notificacionEnviada;

    public Carrito(
            Long id,
            Usuario usuario,
            EstadoCarrito estado,
            List<CarritoItem> items,
            LocalDateTime creadoAt,
            LocalDateTime actualizadoAt,
            LocalDateTime expiraAt,
            boolean notificacionEnviada) {
        this(id, usuario, null, estado, items, creadoAt, actualizadoAt, expiraAt, notificacionEnviada);
    }

    public Carrito(Usuario usuario) {
        this.usuario = usuario;
        this.cupon = null;
        this.estado = EstadoCarrito.ACTIVO;
        this.creadoAt = LocalDateTime.now();
        this.actualizadoAt = LocalDateTime.now();
        this.notificacionEnviada = false;
    }

    public void aplicarCupon(Cupon cupon) {
        this.cupon = cupon;
        this.actualizadoAt = LocalDateTime.now();
    }

    public void quitarCupon() {
        this.cupon = null;
        this.actualizadoAt = LocalDateTime.now();
    }

    public void marcarComoAbandonado() {
        this.estado = EstadoCarrito.ABANDONADO;
        this.actualizadoAt = LocalDateTime.now();
    }

    public void marcarComoConvertido() {
        this.estado = EstadoCarrito.CONVERTIDO;
        this.cupon = null;
        this.actualizadoAt = LocalDateTime.now();
    }

    public void actualizarFecha() {
        this.actualizadoAt = LocalDateTime.now();
    }

    public void renovarExpiracion(long minutos) {
        this.expiraAt = LocalDateTime.now().plusMinutes(minutos);
        this.notificacionEnviada = false; // resetea la notificación al renovar
        this.actualizadoAt = LocalDateTime.now();
    }

    public void registrarActividad(long minutos) {
        renovarExpiracion(minutos);
    }

    public void marcarComoExpirado() {
        this.estado = EstadoCarrito.EXPIRADO;
        this.actualizadoAt = LocalDateTime.now();
    }

    public void marcarNotificacionEnviada() {
        this.notificacionEnviada = true;
    }

    public boolean estaExpirado() {
        return expiraAt != null && !LocalDateTime.now().isBefore(expiraAt);
    }

    public long segundosRestantes() {
        if (expiraAt == null) return 0L;
        return Math.max(0L, Duration.between(LocalDateTime.now(), expiraAt).getSeconds());
    }
}
