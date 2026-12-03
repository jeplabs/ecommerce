package com.jeplabs.ecommerce.domain.pago.qpaypro;

import org.springframework.data.jpa.repository.JpaRepository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface QPayProTransaccionRepository extends JpaRepository<QPayProTransaccion, Long> {
    Optional<QPayProTransaccion> findByOrdenIdAndEstado(Long ordenId, EstadoQPayPro estado);
    List<QPayProTransaccion> findAllByOrdenIdAndEstado(Long ordenId, EstadoQPayPro estado);
    Optional<QPayProTransaccion> findByOrdenId(Long ordenId);
    Optional<QPayProTransaccion> findFirstByOrdenIdOrderByCreadoAtDesc(Long ordenId);
    Optional<QPayProTransaccion> findByToken(String token);
    Optional<QPayProTransaccion> findFirstByEstadoAndMontoOrderByCreadoAtDesc(EstadoQPayPro estado, BigDecimal monto);
    Optional<QPayProTransaccion> findFirstByEstadoOrderByCreadoAtDesc(EstadoQPayPro estado);
}
