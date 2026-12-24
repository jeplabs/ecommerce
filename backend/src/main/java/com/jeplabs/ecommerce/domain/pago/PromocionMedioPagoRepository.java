package com.jeplabs.ecommerce.domain.pago;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface PromocionMedioPagoRepository extends JpaRepository<PromocionMedioPago, Long> {

    @Query("""
            SELECT p FROM PromocionMedioPago p
            WHERE p.activo = true
              AND p.fechaInicio <= :ahora
              AND p.fechaFin >= :ahora
            ORDER BY p.porcentajeDescuento DESC, p.id DESC
            """)
    List<PromocionMedioPago> findVigentes(@Param("ahora") LocalDateTime ahora);

    @Query("""
            SELECT p FROM PromocionMedioPago p
            WHERE p.activo = true
              AND UPPER(p.metodoPagoCodigo) = UPPER(:codigo)
              AND p.fechaInicio <= :ahora
              AND p.fechaFin >= :ahora
            ORDER BY p.porcentajeDescuento DESC, p.id DESC
            """)
    List<PromocionMedioPago> findVigentesPorMetodoPago(
            @Param("codigo") String metodoPagoCodigo,
            @Param("ahora") LocalDateTime ahora);

    List<PromocionMedioPago> findAllByOrderByFechaInicioDescIdDesc();
}
