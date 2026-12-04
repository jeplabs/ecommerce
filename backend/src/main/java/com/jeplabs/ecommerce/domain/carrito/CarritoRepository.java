package com.jeplabs.ecommerce.domain.carrito;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface CarritoRepository extends JpaRepository<Carrito, Long> {

    // Busca el carrito activo del usuario
    Optional<Carrito> findByUsuarioIdAndEstado(Long usuarioId, EstadoCarrito estado);

    // Carritos activos CON ITEMS que expiran pronto y no han recibido notificación
    @Query("""
            SELECT c FROM Carrito c
            WHERE c.estado = 'ACTIVO'
            AND c.notificacionEnviada = false
            AND c.expiraAt <= :limite
            AND EXISTS (SELECT 1 FROM CarritoItem ci WHERE ci.carrito = c)
            """)
    List<Carrito> findCarritosParaNotificar(@Param("limite") LocalDateTime limite);

    // Carritos activos CON ITEMS que ya expiraron (nunca expira ni notifica carritos vacíos)
    @Query("""
            SELECT c FROM Carrito c
            WHERE c.estado = 'ACTIVO'
            AND c.expiraAt <= :ahora
            AND EXISTS (SELECT 1 FROM CarritoItem ci WHERE ci.carrito = c)
            """)
    List<Carrito> findCarritosExpirados(@Param("ahora") LocalDateTime ahora);

    // Busca el último carrito en un estado específico (ej. EXPIRADO) ordenado por última actualización
    Optional<Carrito> findFirstByUsuarioIdAndEstadoOrderByActualizadoAtDesc(Long usuarioId, EstadoCarrito estado);

    // Busca los carritos EXPIRADOS del usuario que realmente contienen ítems (para restauración segura)
    @Query("""
            SELECT c FROM Carrito c
            WHERE c.usuario.id = :usuarioId
            AND c.estado = 'EXPIRADO'
            AND EXISTS (SELECT 1 FROM CarritoItem ci WHERE ci.carrito = c)
            ORDER BY c.actualizadoAt DESC
            """)
    List<Carrito> findCarritosExpiradosConItems(@Param("usuarioId") Long usuarioId, Pageable pageable);

    // Purga física de carritos antiguos abandonados o expirados (retención definitiva)
    @Modifying
    @Query("""
            DELETE FROM Carrito c
            WHERE c.estado IN ('EXPIRADO', 'ABANDONADO')
            AND c.actualizadoAt < :limite
            """)
    int purgarCarritosAntiguos(@Param("limite") LocalDateTime limite);

    // Limpieza silenciosa nocturna de carritos ACTIVO vacíos cuyo tiempo venció (ej. vaciados manualmente)
    @Modifying
    @Query("""
            DELETE FROM Carrito c
            WHERE c.estado = 'ACTIVO'
            AND c.expiraAt < :limite
            AND NOT EXISTS (SELECT 1 FROM CarritoItem ci WHERE ci.carrito = c)
            """)
    int purgarCarritosActivosVaciosExpirados(@Param("limite") LocalDateTime limite);
}