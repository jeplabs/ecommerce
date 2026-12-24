package com.jeplabs.ecommerce.domain.orden;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface OrdenRepository extends JpaRepository<Orden, Long> {

    // Lista órdenes del usuario autenticado
    Page<Orden> findByUsuarioIdOrderByCreadoAtDesc(Long usuarioId, Pageable pageable);

    // Busca una orden específica verificando que pertenezca al usuario
    Optional<Orden> findByIdAndUsuarioId(Long id, Long usuarioId);

    // Admin - lista todas las órdenes con filtro opcional por estado
    @Query("SELECT o FROM Orden o WHERE (:estado IS NULL OR o.estado = :estado) ORDER BY o.creadoAt DESC")
    Page<Orden> buscarTodas(@Param("estado") EstadoOrden estado, Pageable pageable);

    // Busca órdenes para expiración automática
    java.util.List<Orden> findByEstadoAndCreadoAtBefore(EstadoOrden estado, java.time.LocalDateTime limite);

    // Carga la orden con sus items de forma eager para pasarelas de pago y confirmaciones
    @Query("SELECT o FROM Orden o LEFT JOIN FETCH o.items WHERE o.id = :id")
    Optional<Orden> findByIdConItems(@Param("id") Long id);

    // Verifica si el usuario ya tiene órdenes efectivas o pendientes (para validación de Primera Compra 3C)
    @Query("""
            SELECT COUNT(o) > 0 FROM Orden o
            WHERE o.usuario.id = :usuarioId
              AND o.estado NOT IN (
                  com.jeplabs.ecommerce.domain.orden.EstadoOrden.CANCELADA,
                  com.jeplabs.ecommerce.domain.orden.EstadoOrden.REEMBOLSADO
              )
            """)
    boolean tieneOrdenesEfectivasOPendientes(@Param("usuarioId") Long usuarioId);
}
