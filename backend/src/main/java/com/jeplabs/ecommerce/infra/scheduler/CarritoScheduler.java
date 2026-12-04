package com.jeplabs.ecommerce.infra.scheduler;

import com.jeplabs.ecommerce.domain.carrito.Carrito;
import com.jeplabs.ecommerce.domain.carrito.CarritoItemRepository;
import com.jeplabs.ecommerce.domain.carrito.CarritoRepository;
import com.jeplabs.ecommerce.infra.email.EmailService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "api.carrito.scheduler.enabled", havingValue = "true", matchIfMissing = true)
public class CarritoScheduler {

    private final CarritoRepository carritoRepositorio;
    private final CarritoItemRepository itemRepositorio;
    private final EmailService emailService;

    @Value("${api.carrito.expiracion-minutos}")
    private long expiracionMinutos;

    @Value("${api.carrito.notificacion-minutos-antes}")
    private long notificacionMinutosAntes;

    @Value("${api.carrito.dias-retencion-expirados:30}")
    private long diasRetencionExpirados;

    @Scheduled(
            fixedRateString = "${api.carrito.scheduler-intervalo:PT5M}",
            initialDelayString = "${api.carrito.scheduler-delay-inicial:PT30S}"
    )
    @Transactional
    public void procesarCarritos() {
        int notificados = notificarCarritosProximosAExpirar();
        int expirados = marcarCarritosExpirados();
        if (notificados > 0 || expirados > 0) {
            log.info("CarritoScheduler: {} carritos notificados, {} carritos marcados como expirados",
                    notificados, expirados);
        }
    }

    private int notificarCarritosProximosAExpirar() {
        LocalDateTime limite = LocalDateTime.now().plusMinutes(notificacionMinutosAntes);

        List<Carrito> carritosParaNotificar = carritoRepositorio
                .findCarritosParaNotificar(limite);

        int notificados = 0;
        for (Carrito carrito : carritosParaNotificar) {
            if (!carrito.getItems().isEmpty()) {
                long minutosRestantes = Duration.between(
                        LocalDateTime.now(), carrito.getExpiraAt()).toMinutes();

                try {
                    emailService.enviarEmailCarritoAbandonado(
                            carrito.getUsuario().getEmail(),
                            carrito.getUsuario().getNombre(),
                            minutosRestantes
                    );
                } catch (Exception e) {
                    log.warn("Fallo al enviar email de carrito próximo a expirar para {}: {}",
                            carrito.getUsuario().getEmail(), e.getMessage());
                }

                carrito.marcarNotificacionEnviada();
                notificados++;
            }
        }
        return notificados;
    }

    private int marcarCarritosExpirados() {
        List<Carrito> carritosExpirados = carritoRepositorio
                .findCarritosExpirados(LocalDateTime.now());

        int expirados = 0;
        for (Carrito carrito : carritosExpirados) {
            if (carrito.getItems().isEmpty()) {
                continue;
            }

            try {
                emailService.enviarEmailCarritoVaciado(
                        carrito.getUsuario().getEmail(),
                        carrito.getUsuario().getNombre()
                );
            } catch (Exception e) {
                log.warn("Fallo al enviar email de carrito expirado para {}: {}",
                        carrito.getUsuario().getEmail(), e.getMessage());
            }

            // Expiración suave (soft-expire): conserva los items para permitir restauración posterior
            carrito.marcarComoExpirado();
            expirados++;
        }
        return expirados;
    }

    /**
     * Purga física nocturna de carritos expirados/abandonados que superaron los días de retención,
     * además de limpiar silenciosamente carritos ACTIVO vacíos vencidos (ej. vaciados manualmente).
     */
    @Scheduled(cron = "${api.carrito.purge-cron:0 0 3 * * *}")
    @Transactional
    public void purgarCarritosAntiguos() {
        try {
            LocalDateTime ahora = LocalDateTime.now();
            LocalDateTime limitePurga = ahora.minusDays(diasRetencionExpirados);
            int itemsEliminados = itemRepositorio.purgarItemsDeCarritosAntiguos(limitePurga);
            int carritosEliminados = carritoRepositorio.purgarCarritosAntiguos(limitePurga);
            int activosVaciosEliminados = carritoRepositorio.purgarCarritosActivosVaciosExpirados(ahora);
            if (carritosEliminados > 0 || itemsEliminados > 0 || activosVaciosEliminados > 0) {
                log.info("Purga de carritos completada: {} carritos históricos, {} items y {} carritos vacíos expirados eliminados",
                        carritosEliminados, itemsEliminados, activosVaciosEliminados);
            }
        } catch (Exception e) {
            log.error("Error durante la purga de carritos antiguos", e);
        }
    }
}