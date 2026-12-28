package com.jeplabs.ecommerce.domain.pack;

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
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Entity
@Table(name = "packs_promocionales")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class PackPromocion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nombre;

    @Column(length = 500)
    private String descripcion;

    @Column(name = "imagen_url", length = 500)
    private String imagenUrl;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo_descuento", nullable = false, length = 20)
    private TipoDescuentoPack tipoDescuento;

    @Column(name = "valor_descuento", nullable = false, precision = 10, scale = 2)
    private BigDecimal valorDescuento;

    @Column(length = 10)
    private String moneda;

    @Column(name = "max_packs_por_orden")
    private Integer maxPacksPorOrden;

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

    @OneToMany(mappedBy = "pack", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @BatchSize(size = 50)
    private List<PackPromocionItem> items = new ArrayList<>();

    public PackPromocion(DatosCrearPackPromocion datos, LocalDateTime ahora) {
        this.nombre = datos.nombre().trim();
        this.descripcion = normalizarOpcional(datos.descripcion());
        this.imagenUrl = normalizarOpcional(datos.imagenUrl());
        this.tipoDescuento = datos.tipoDescuento();
        this.valorDescuento = datos.valorDescuento().setScale(2, RoundingMode.HALF_UP);
        this.moneda = datos.moneda() != null && !datos.moneda().isBlank()
                ? datos.moneda().trim().toUpperCase(Locale.ROOT)
                : null;
        this.maxPacksPorOrden = datos.maxPacksPorOrden();
        this.fechaInicio = datos.fechaInicio();
        this.fechaFin = datos.fechaFin();
        this.activo = datos.activo() != null ? datos.activo() : true;
        this.createdAt = ahora;
        this.updatedAt = ahora;
    }

    public void reemplazarItems(List<PackPromocionItem> nuevosItems) {
        this.items.clear();
        if (nuevosItems != null) {
            this.items.addAll(nuevosItems);
        }
    }

    /**
     * Reconcilia la colección {@code items} en sitio para evitar violaciones de
     * {@code UNIQUE (pack_id, producto_id)} causadas por el orden de operaciones
     * de Hibernate ({@code INSERT} antes que {@code DELETE} en {@code ActionQueue}).
     */
    public void reconciliarItems(
            List<DatosItemPackInput> nuevosInputs,
            Map<Long, Producto> productosPorId) {
        Map<Long, Integer> cantidadesPorProducto = new LinkedHashMap<>();
        if (nuevosInputs != null) {
            for (DatosItemPackInput in : nuevosInputs) {
                cantidadesPorProducto.put(in.productoId(), in.cantidadRequerida());
            }
        }

        this.items.removeIf(item -> item.getProducto() == null
                || !cantidadesPorProducto.containsKey(item.getProducto().getId()));

        Set<Long> existentesIds = new HashSet<>();
        for (PackPromocionItem item : this.items) {
            Long prodId = item.getProducto().getId();
            item.actualizarCantidadRequerida(cantidadesPorProducto.get(prodId));
            existentesIds.add(prodId);
        }

        for (Map.Entry<Long, Integer> entry : cantidadesPorProducto.entrySet()) {
            if (!existentesIds.contains(entry.getKey())) {
                this.items.add(new PackPromocionItem(
                        this,
                        productosPorId.get(entry.getKey()),
                        entry.getValue()
                ));
            }
        }
    }

    public void actualizarCabecera(DatosActualizarPackPromocion datos, LocalDateTime ahora) {
        this.nombre = datos.nombre().trim();
        this.descripcion = normalizarOpcional(datos.descripcion());
        this.imagenUrl = normalizarOpcional(datos.imagenUrl());
        this.tipoDescuento = datos.tipoDescuento();
        this.valorDescuento = datos.valorDescuento().setScale(2, RoundingMode.HALF_UP);
        this.moneda = datos.moneda() != null && !datos.moneda().isBlank()
                ? datos.moneda().trim().toUpperCase(Locale.ROOT)
                : null;
        this.maxPacksPorOrden = datos.maxPacksPorOrden();
        this.fechaInicio = datos.fechaInicio();
        this.fechaFin = datos.fechaFin();
        if (datos.activo() != null) {
            this.activo = datos.activo();
        }
        this.updatedAt = ahora;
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
        if (this.tipoDescuento == TipoDescuentoPack.PORCENTAJE || this.moneda == null) {
            return true;
        }
        return codigoMonedaActiva == null || this.moneda.equalsIgnoreCase(codigoMonedaActiva);
    }

    public int calcularStockDisponiblePack() {
        if (this.items == null || this.items.isEmpty()) {
            return 0;
        }
        int minCombos = Integer.MAX_VALUE;
        for (PackPromocionItem item : this.items) {
            Producto prod = item.getProducto();
            int req = item.getCantidadRequerida() != null ? item.getCantidadRequerida() : 1;
            if (prod == null || prod.getEstado() == null || !prod.getEstado().esComprable()
                    || prod.getStock() == null || req <= 0) {
                return 0;
            }
            int combosPorItem = prod.getStock() / req;
            minCombos = Math.min(minCombos, combosPorItem);
        }
        return minCombos == Integer.MAX_VALUE ? 0 : Math.max(0, minCombos);
    }

    private static String normalizarOpcional(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        return valor.trim();
    }
}
