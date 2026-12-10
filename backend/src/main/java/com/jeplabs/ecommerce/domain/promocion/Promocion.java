package com.jeplabs.ecommerce.domain.promocion;

import com.jeplabs.ecommerce.domain.categoria.Categoria;
import com.jeplabs.ecommerce.domain.producto.Producto;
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
import java.util.List;

@Entity
@Table(name = "promociones")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class Promocion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nombre;

    @Column(length = 500)
    private String descripcion;

    @Column(name = "porcentaje_descuento", nullable = false, precision = 5, scale = 2)
    private BigDecimal porcentajeDescuento;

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
            name = "promocion_productos",
            joinColumns = @JoinColumn(name = "promocion_id"),
            inverseJoinColumns = @JoinColumn(name = "producto_id")
    )
    private List<Producto> productos = new ArrayList<>();

    @ManyToMany(fetch = FetchType.LAZY)
    @BatchSize(size = 50)
    @JoinTable(
            name = "promocion_categorias",
            joinColumns = @JoinColumn(name = "promocion_id"),
            inverseJoinColumns = @JoinColumn(name = "categoria_id")
    )
    private List<Categoria> categorias = new ArrayList<>();

    public Promocion(
            DatosCrearPromocion datos,
            List<Producto> productos,
            List<Categoria> categorias) {
        LocalDateTime ahora = LocalDateTime.now();
        this.nombre = datos.nombre().trim();
        this.descripcion = normalizarOpcional(datos.descripcion());
        this.porcentajeDescuento = datos.porcentajeDescuento().setScale(2, RoundingMode.HALF_UP);
        this.fechaInicio = datos.fechaInicio();
        this.fechaFin = datos.fechaFin();
        this.activo = datos.activo() != null ? datos.activo() : true;
        this.productos = new ArrayList<>(productos != null ? productos : List.of());
        this.categorias = new ArrayList<>(categorias != null ? categorias : List.of());
        this.createdAt = ahora;
        this.updatedAt = ahora;
    }

    public void actualizar(
            DatosActualizarPromocion datos,
            List<Producto> productos,
            List<Categoria> categorias) {
        this.nombre = datos.nombre().trim();
        this.descripcion = normalizarOpcional(datos.descripcion());
        this.porcentajeDescuento = datos.porcentajeDescuento().setScale(2, RoundingMode.HALF_UP);
        this.fechaInicio = datos.fechaInicio();
        this.fechaFin = datos.fechaFin();
        if (datos.activo() != null) {
            this.activo = datos.activo();
        }
        this.productos.clear();
        if (productos != null) {
            this.productos.addAll(productos);
        }
        this.categorias.clear();
        if (categorias != null) {
            this.categorias.addAll(categorias);
        }
        this.updatedAt = LocalDateTime.now();
    }

    public void toggleActivo() {
        this.activo = !this.activo;
        this.updatedAt = LocalDateTime.now();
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

    private static String normalizarOpcional(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        return valor.trim();
    }
}
