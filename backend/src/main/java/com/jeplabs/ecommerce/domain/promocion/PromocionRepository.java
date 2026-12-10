package com.jeplabs.ecommerce.domain.promocion;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface PromocionRepository extends JpaRepository<Promocion, Long> {

    @Query("""
            SELECT p FROM Promocion p
            WHERE p.activo = true
              AND p.fechaInicio <= :ahora
              AND p.fechaFin >= :ahora
            ORDER BY p.porcentajeDescuento DESC, p.id DESC
            """)
    List<Promocion> findVigentes(@Param("ahora") LocalDateTime ahora);

    List<Promocion> findAllByOrderByFechaInicioDescIdDesc();
}
