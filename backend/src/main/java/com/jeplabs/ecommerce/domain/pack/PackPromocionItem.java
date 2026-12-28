package com.jeplabs.ecommerce.domain.pack;

import com.jeplabs.ecommerce.domain.producto.Producto;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "pack_promocional_items")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class PackPromocionItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pack_id", nullable = false)
    private PackPromocion pack;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "producto_id", nullable = false)
    private Producto producto;

    @Column(name = "cantidad_requerida", nullable = false)
    private Integer cantidadRequerida;

    public PackPromocionItem(PackPromocion pack, Producto producto, Integer cantidadRequerida) {
        this.pack = pack;
        this.producto = producto;
        this.cantidadRequerida = cantidadRequerida;
    }

    public void actualizarCantidadRequerida(Integer nuevaCantidad) {
        this.cantidadRequerida = nuevaCantidad;
    }
}
