package com.jeplabs.ecommerce.domain.orden;

import com.jeplabs.ecommerce.domain.producto.Producto;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "orden_items")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class OrdenItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "orden_id")
    private Orden orden;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "producto_id")
    private Producto producto;

    // Copia de datos del producto al momento de la orden
    private String sku;
    private String nombreProducto;

    private Integer cantidad;

    @Column(name = "precio_original", precision = 10, scale = 2)
    private BigDecimal precioOriginal;

    @Column(name = "precio_pre_medio_pago", precision = 10, scale = 2)
    private BigDecimal precioPreMedioPago;

    @Column(name = "descuento_unitario", precision = 10, scale = 2)
    private BigDecimal descuentoUnitario;

    @Column(name = "etiqueta_promocion", length = 150)
    private String etiquetaPromocion;

    @Column(name = "precio_unitario", precision = 10, scale = 2)
    private BigDecimal precioUnitario;  // precio final cobrado con IVA incluido

    @Column(name = "precio_base", precision = 10, scale = 2)
    private BigDecimal precioBase;      // precio sin IVA

    @Column(name = "iva_unitario", precision = 10, scale = 2)
    private BigDecimal ivaUnitario;     // IVA extraído por unidad

    @Column(precision = 10, scale = 2)
    private BigDecimal subtotal;        // precioUnitario × cantidad (siempre exacto)

    // Constructor retrocompatible
    public OrdenItem(Orden orden, Producto producto,
                     Integer cantidad, BigDecimal precioUnitario,
                     BigDecimal precioBase, BigDecimal ivaUnitario) {
        this(
                orden,
                producto,
                cantidad,
                precioUnitario,
                precioUnitario,
                BigDecimal.ZERO,
                null,
                precioUnitario,
                precioBase,
                ivaUnitario
        );
    }

    // Constructor retrocompatible con ID para tests unitarios previos
    public OrdenItem(
            Long id,
            Orden orden,
            Producto producto,
            String sku,
            String nombreProducto,
            Integer cantidad,
            BigDecimal precioUnitario,
            BigDecimal precioBase,
            BigDecimal ivaUnitario,
            BigDecimal subtotal) {
        this(
                id,
                orden,
                producto,
                sku,
                nombreProducto,
                cantidad,
                precioUnitario,
                precioUnitario,
                BigDecimal.ZERO,
                null,
                precioUnitario,
                precioBase,
                ivaUnitario,
                subtotal
        );
    }

    public OrdenItem(
            Orden orden,
            Producto producto,
            Integer cantidad,
            BigDecimal precioOriginal,
            BigDecimal precioPreMedioPago,
            BigDecimal descuentoUnitario,
            String etiquetaPromocion,
            BigDecimal precioUnitario,
            BigDecimal precioBase,
            BigDecimal ivaUnitario) {
        this.orden              = orden;
        this.producto           = producto;
        this.sku                = producto.getSku();
        this.nombreProducto     = producto.getNombre();
        this.cantidad           = cantidad;
        this.precioOriginal     = precioOriginal != null ? precioOriginal : precioUnitario;
        this.precioPreMedioPago = precioPreMedioPago != null ? precioPreMedioPago : precioUnitario;
        this.descuentoUnitario  = descuentoUnitario != null ? descuentoUnitario : BigDecimal.ZERO;
        this.etiquetaPromocion  = etiquetaPromocion;
        this.precioUnitario     = precioUnitario;
        this.precioBase         = precioBase;
        this.ivaUnitario        = ivaUnitario;
        this.subtotal           = precioUnitario.multiply(BigDecimal.valueOf(cantidad));
    }
}
