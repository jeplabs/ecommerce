package com.jeplabs.ecommerce.domain.cupon;

import com.jeplabs.ecommerce.domain.categoria.Categoria;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.promocion.EstadoVigenciaPromocion;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.BatchSize;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Entity
@Table(name = "cupones")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class Cupon {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, length = 50)
    private String codigo;

    @Column(name = "aplicacion_automatica", nullable = false)
    private boolean aplicacionAutomatica;

    @Column(nullable = false, length = 150)
    private String nombre;

    @Column(length = 500)
    private String descripcion;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo_beneficio", nullable = false, length = 30)
    private TipoBeneficioCupon tipoBeneficio;

    @Column(precision = 10, scale = 2)
    private BigDecimal valor;

    @Column(length = 10)
    private String moneda;

    @Column(name = "monto_minimo_compra", precision = 10, scale = 2)
    private BigDecimal montoMinimoCompra;

    @Column(name = "monto_maximo_descuento", precision = 10, scale = 2)
    private BigDecimal montoMaximoDescuento;

    @Column(name = "aplica_sobre_ofertas", nullable = false)
    private boolean aplicaSobreOfertas;

    @Column(name = "incluye_envio_express", nullable = false)
    private boolean incluyeEnvioExpress;

    @Column(name = "solo_primera_compra", nullable = false)
    private boolean soloPrimeraCompra;

    @Column(name = "restringido_a_usuarios", nullable = false)
    private boolean restringidoAUsuarios;

    @Column(name = "max_usos_totales")
    private Integer maxUsosTotales;

    @Column(name = "usos_actuales", nullable = false)
    private int usosActuales;

    @Column(name = "max_usos_por_usuario")
    private Integer maxUsosPorUsuario;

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

    @ManyToMany(fetch = FetchType.LAZY)
    @BatchSize(size = 50)
    @JoinTable(
            name = "cupon_productos",
            joinColumns = @JoinColumn(name = "cupon_id"),
            inverseJoinColumns = @JoinColumn(name = "producto_id")
    )
    private List<Producto> productos = new ArrayList<>();

    @ManyToMany(fetch = FetchType.LAZY)
    @BatchSize(size = 50)
    @JoinTable(
            name = "cupon_categorias",
            joinColumns = @JoinColumn(name = "cupon_id"),
            inverseJoinColumns = @JoinColumn(name = "categoria_id")
    )
    private List<Categoria> categorias = new ArrayList<>();

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "cupon_emails_permitidos", joinColumns = @JoinColumn(name = "cupon_id"))
    @Column(name = "email", nullable = false, length = 255)
    @BatchSize(size = 50)
    private Set<String> emailsPermitidos = new HashSet<>();

    public Cupon(
            DatosCrearCupon datos,
            List<Producto> productos,
            List<Categoria> categorias,
            Set<String> emailsNormalizados,
            LocalDateTime ahora) {
        aplicarDatos(
                datos.codigo(),
                datos.aplicacionAutomatica(),
                datos.nombre(),
                datos.descripcion(),
                datos.tipoBeneficio(),
                datos.valor(),
                datos.moneda(),
                datos.montoMinimoCompra(),
                datos.montoMaximoDescuento(),
                datos.aplicaSobreOfertas(),
                datos.incluyeEnvioExpress(),
                datos.soloPrimeraCompra(),
                datos.restringidoAUsuarios(),
                datos.maxUsosTotales(),
                datos.maxUsosPorUsuario(),
                datos.fechaInicio(),
                datos.fechaFin(),
                datos.activo() != null ? datos.activo() : true,
                productos,
                categorias,
                emailsNormalizados
        );
        this.usosActuales = 0;
        this.createdAt = ahora;
        this.updatedAt = ahora;
    }

    public void actualizar(
            DatosActualizarCupon datos,
            List<Producto> productos,
            List<Categoria> categorias,
            Set<String> emailsNormalizados,
            LocalDateTime ahora) {
        aplicarDatos(
                datos.codigo(),
                datos.aplicacionAutomatica(),
                datos.nombre(),
                datos.descripcion(),
                datos.tipoBeneficio(),
                datos.valor(),
                datos.moneda(),
                datos.montoMinimoCompra(),
                datos.montoMaximoDescuento(),
                datos.aplicaSobreOfertas(),
                datos.incluyeEnvioExpress(),
                datos.soloPrimeraCompra(),
                datos.restringidoAUsuarios(),
                datos.maxUsosTotales(),
                datos.maxUsosPorUsuario(),
                datos.fechaInicio(),
                datos.fechaFin(),
                datos.activo() != null ? datos.activo() : this.activo,
                productos,
                categorias,
                emailsNormalizados
        );
        this.updatedAt = ahora;
    }

    private void aplicarDatos(
            String codigoRaw,
            Boolean auto,
            String nombreRaw,
            String descRaw,
            TipoBeneficioCupon tipo,
            BigDecimal valorRaw,
            String monedaRaw,
            BigDecimal minCompraRaw,
            BigDecimal maxDescRaw,
            Boolean sobreOfertas,
            Boolean envioExpress,
            Boolean primeraCompra,
            Boolean restringidoUsuarios,
            Integer maxTotales,
            Integer maxPorUsuario,
            LocalDateTime inicio,
            LocalDateTime fin,
            boolean estadoActivo,
            List<Producto> prods,
            List<Categoria> cats,
            Set<String> emails) {
        boolean esAuto = Boolean.TRUE.equals(auto);
        this.aplicacionAutomatica = esAuto;
        this.codigo = esAuto ? null : normalizarCodigo(codigoRaw);
        this.nombre = nombreRaw.trim();
        this.descripcion = normalizarOpcional(descRaw);
        this.tipoBeneficio = tipo;
        this.valor = tipo == TipoBeneficioCupon.ENVIO_GRATIS
                ? null
                : (valorRaw != null ? valorRaw.setScale(2, RoundingMode.HALF_UP) : null);
        this.moneda = monedaRaw != null && !monedaRaw.isBlank()
                ? monedaRaw.trim().toUpperCase(Locale.ROOT)
                : null;
        this.montoMinimoCompra = minCompraRaw != null ? minCompraRaw.setScale(2, RoundingMode.HALF_UP) : null;
        this.montoMaximoDescuento = maxDescRaw != null ? maxDescRaw.setScale(2, RoundingMode.HALF_UP) : null;
        this.aplicaSobreOfertas = Boolean.TRUE.equals(sobreOfertas);
        this.incluyeEnvioExpress = Boolean.TRUE.equals(envioExpress);
        this.soloPrimeraCompra = Boolean.TRUE.equals(primeraCompra);
        this.restringidoAUsuarios = Boolean.TRUE.equals(restringidoUsuarios);
        this.maxUsosTotales = maxTotales;
        this.maxUsosPorUsuario = maxPorUsuario != null ? maxPorUsuario : 1;
        this.fechaInicio = inicio;
        this.fechaFin = fin;
        this.activo = estadoActivo;

        this.productos.clear();
        if (prods != null) {
            this.productos.addAll(prods);
        }
        this.categorias.clear();
        if (cats != null) {
            this.categorias.addAll(cats);
        }
        this.emailsPermitidos.clear();
        if (this.restringidoAUsuarios && emails != null) {
            this.emailsPermitidos.addAll(emails);
        }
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

    public boolean tieneAlcanceEspecifico() {
        return (this.productos != null && !this.productos.isEmpty())
                || (this.categorias != null && !this.categorias.isEmpty());
    }

    public boolean esEmailPermitido(String email) {
        if (!this.restringidoAUsuarios) {
            return true;
        }
        if (email == null || email.isBlank() || this.emailsPermitidos == null) {
            return false;
        }
        return this.emailsPermitidos.contains(email.trim().toLowerCase(Locale.ROOT));
    }

    public boolean tieneCuposGlobalesDisponibles() {
        return this.maxUsosTotales == null || this.usosActuales < this.maxUsosTotales;
    }

    public static String normalizarCodigo(String codigoRaw) {
        if (codigoRaw == null || codigoRaw.isBlank()) {
            return null;
        }
        return codigoRaw.trim().toUpperCase(Locale.ROOT).replaceAll("\\s+", "");
    }

    private static String normalizarOpcional(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        return valor.trim();
    }
}
