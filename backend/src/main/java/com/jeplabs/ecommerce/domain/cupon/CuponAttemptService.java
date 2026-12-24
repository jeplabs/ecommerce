package com.jeplabs.ecommerce.domain.cupon;

import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class CuponAttemptService {

    private static final int MAX_INTENTOS_FALLIDOS = 10;
    private static final long VENTANA_SEGUNDOS = 300L; // 5 minutos

    private record RegistroIntentos(int fallos, Instant inicioVentana) {}

    private final ConcurrentHashMap<String, RegistroIntentos> intentosPorUsuario = new ConcurrentHashMap<>();

    public void verificarPermitido(String email) {
        if (email == null || email.isBlank()) {
            return;
        }
        String key = email.trim().toLowerCase(Locale.ROOT);
        RegistroIntentos reg = intentosPorUsuario.get(key);
        if (reg == null) {
            return;
        }
        if (Instant.now().isAfter(reg.inicioVentana().plusSeconds(VENTANA_SEGUNDOS))) {
            intentosPorUsuario.remove(key);
            return;
        }
        if (reg.fallos() >= MAX_INTENTOS_FALLIDOS) {
            throw new IllegalArgumentException(
                    "Demasiados intentos con códigos inválidos. Espera unos minutos antes de volver a intentarlo");
        }
    }

    public void registrarFallo(String email) {
        if (email == null || email.isBlank()) {
            return;
        }
        String key = email.trim().toLowerCase(Locale.ROOT);
        Instant ahora = Instant.now();
        intentosPorUsuario.compute(key, (k, actual) -> {
            if (actual == null || ahora.isAfter(actual.inicioVentana().plusSeconds(VENTANA_SEGUNDOS))) {
                return new RegistroIntentos(1, ahora);
            }
            return new RegistroIntentos(actual.fallos() + 1, actual.inicioVentana());
        });
    }

    public void limpiar(String email) {
        if (email == null || email.isBlank()) {
            return;
        }
        intentosPorUsuario.remove(email.trim().toLowerCase(Locale.ROOT));
    }
}
