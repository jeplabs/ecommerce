package com.jeplabs.ecommerce.infra.scheduler;

import com.jeplabs.ecommerce.domain.carrito.Carrito;
import com.jeplabs.ecommerce.domain.carrito.CarritoItem;
import com.jeplabs.ecommerce.domain.carrito.CarritoItemRepository;
import com.jeplabs.ecommerce.domain.carrito.CarritoRepository;
import com.jeplabs.ecommerce.domain.usuario.Usuario;
import com.jeplabs.ecommerce.infra.email.EmailService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("Tests de CarritoScheduler")
class CarritoSchedulerTest {

    @Mock
    private CarritoRepository carritoRepositorio;

    @Mock
    private CarritoItemRepository itemRepositorio;

    @Mock
    private EmailService emailService;

    @InjectMocks
    private CarritoScheduler carritoScheduler;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(carritoScheduler, "expiracionMinutos", 30L);
        ReflectionTestUtils.setField(carritoScheduler, "notificacionMinutosAntes", 10L);
        ReflectionTestUtils.setField(carritoScheduler, "diasRetencionExpirados", 30L);
    }

    @Nested
    @DisplayName("procesarCarritos()")
    class ProcesarCarritosTests {

        @Test
        @DisplayName("Debe notificar y expirar carritos sin ejecutar purga física")
        void debeNotificarYExpirarSinPurgar() {
            Usuario usuario = mock(Usuario.class);
            when(usuario.getEmail()).thenReturn("cliente@test.com");
            when(usuario.getNombre()).thenReturn("Ana");

            Carrito carritoPorExpirar = mock(Carrito.class);
            when(carritoPorExpirar.getItems()).thenReturn(List.of(mock(CarritoItem.class)));
            when(carritoPorExpirar.getExpiraAt()).thenReturn(LocalDateTime.now().plusMinutes(5));
            when(carritoPorExpirar.getUsuario()).thenReturn(usuario);

            Carrito carritoExpirado = mock(Carrito.class);
            when(carritoExpirado.getItems()).thenReturn(List.of(mock(CarritoItem.class)));
            when(carritoExpirado.getUsuario()).thenReturn(usuario);

            when(carritoRepositorio.findCarritosParaNotificar(any(LocalDateTime.class)))
                    .thenReturn(List.of(carritoPorExpirar));
            when(carritoRepositorio.findCarritosExpirados(any(LocalDateTime.class)))
                    .thenReturn(List.of(carritoExpirado));

            carritoScheduler.procesarCarritos();

            verify(emailService).enviarEmailCarritoAbandonado(eq("cliente@test.com"), eq("Ana"), anyLong());
            verify(carritoPorExpirar).marcarNotificacionEnviada();
            verify(emailService).enviarEmailCarritoVaciado("cliente@test.com", "Ana");
            verify(carritoExpirado).marcarComoExpirado();

            // La purga física ahora corre exclusivamente en el cron nocturno
            verify(itemRepositorio, never()).purgarItemsDeCarritosAntiguos(any());
            verify(carritoRepositorio, never()).purgarCarritosAntiguos(any());
        }

        @Test
        @DisplayName("No debe enviar emails ni modificar carritos cuando no hay pendientes")
        void debePermanecerSilenciosoCuandoNoHayCarritos() {
            when(carritoRepositorio.findCarritosParaNotificar(any(LocalDateTime.class)))
                    .thenReturn(List.of());
            when(carritoRepositorio.findCarritosExpirados(any(LocalDateTime.class)))
                    .thenReturn(List.of());

            carritoScheduler.procesarCarritos();

            verifyNoInteractions(emailService);
            verify(itemRepositorio, never()).purgarItemsDeCarritosAntiguos(any());
            verify(carritoRepositorio, never()).purgarCarritosAntiguos(any());
        }

        @Test
        @DisplayName("Nunca debe enviar email ni marcar EXPIRADO un carrito sin ítems")
        void debeIgnorarCarritoExpiradoSinItems() {
            Carrito carritoExpiradoVacio = mock(Carrito.class);
            when(carritoExpiradoVacio.getItems()).thenReturn(List.of());

            when(carritoRepositorio.findCarritosParaNotificar(any(LocalDateTime.class)))
                    .thenReturn(List.of());
            when(carritoRepositorio.findCarritosExpirados(any(LocalDateTime.class)))
                    .thenReturn(List.of(carritoExpiradoVacio));

            carritoScheduler.procesarCarritos();

            verifyNoInteractions(emailService);
            verify(carritoExpiradoVacio, never()).marcarComoExpirado();
        }
    }

    @Nested
    @DisplayName("purgarCarritosAntiguos()")
    class PurgarCarritosTests {

        @Test
        @DisplayName("Debe purgar primero los ítems, luego carritos históricos y finalmente vacíos expirados")
        void debePurgarItemsAntesQueCarritos() {
            when(itemRepositorio.purgarItemsDeCarritosAntiguos(any(LocalDateTime.class))).thenReturn(12);
            when(carritoRepositorio.purgarCarritosAntiguos(any(LocalDateTime.class))).thenReturn(4);
            when(carritoRepositorio.purgarCarritosActivosVaciosExpirados(any(LocalDateTime.class))).thenReturn(2);

            carritoScheduler.purgarCarritosAntiguos();

            InOrder orden = inOrder(itemRepositorio, carritoRepositorio);
            orden.verify(itemRepositorio).purgarItemsDeCarritosAntiguos(any(LocalDateTime.class));
            orden.verify(carritoRepositorio).purgarCarritosAntiguos(any(LocalDateTime.class));
            orden.verify(carritoRepositorio).purgarCarritosActivosVaciosExpirados(any(LocalDateTime.class));
        }
    }
}
