package com.jeplabs.ecommerce.domain.pack;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface PackPromocionRepository extends JpaRepository<PackPromocion, Long> {

    @Query("""
            SELECT DISTINCT p FROM PackPromocion p
            LEFT JOIN FETCH p.items i
            LEFT JOIN FETCH i.producto
            WHERE p.activo = true
              AND p.fechaInicio <= :ahora
              AND p.fechaFin >= :ahora
            ORDER BY p.id DESC
            """)
    List<PackPromocion> findVigentes(@Param("ahora") LocalDateTime ahora);

    @Query("""
            SELECT DISTINCT p FROM PackPromocion p
            JOIN p.items filtroItem
            LEFT JOIN FETCH p.items i
            LEFT JOIN FETCH i.producto
            WHERE p.activo = true
              AND p.fechaInicio <= :ahora
              AND p.fechaFin >= :ahora
              AND filtroItem.producto.id = :productoId
            ORDER BY p.id DESC
            """)
    List<PackPromocion> findVigentesPorProductoId(
            @Param("productoId") Long productoId,
            @Param("ahora") LocalDateTime ahora);

    List<PackPromocion> findAllByOrderByFechaInicioDescIdDesc();
}
