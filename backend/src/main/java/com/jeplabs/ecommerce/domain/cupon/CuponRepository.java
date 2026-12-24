package com.jeplabs.ecommerce.domain.cupon;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface CuponRepository extends JpaRepository<Cupon, Long> {

    Optional<Cupon> findByCodigoIgnoreCase(String codigo);

    boolean existsByCodigoIgnoreCase(String codigo);

    boolean existsByCodigoIgnoreCaseAndIdNot(String codigo, Long id);

    @Query("""
            SELECT c FROM Cupon c
            WHERE c.activo = true
              AND c.aplicacionAutomatica = true
              AND c.fechaInicio <= :ahora
              AND c.fechaFin >= :ahora
            ORDER BY c.id DESC
            """)
    List<Cupon> findAutomaticasVigentes(@Param("ahora") LocalDateTime ahora);

    @Modifying
    @Query("""
            UPDATE Cupon c
            SET c.usosActuales = c.usosActuales + 1
            WHERE c.id = :id
              AND c.activo = true
              AND (c.maxUsosTotales IS NULL OR c.usosActuales < c.maxUsosTotales)
            """)
    int incrementarUsoAtomico(@Param("id") Long id);

    @Modifying
    @Query("""
            UPDATE Cupon c
            SET c.usosActuales = CASE WHEN c.usosActuales > 0 THEN c.usosActuales - 1 ELSE 0 END
            WHERE c.id = :id
            """)
    int decrementarUsoAtomico(@Param("id") Long id);

    List<Cupon> findAllByOrderByFechaInicioDescIdDesc();
}
