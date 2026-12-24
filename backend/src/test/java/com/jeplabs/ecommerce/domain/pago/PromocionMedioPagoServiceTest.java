package com.jeplabs.ecommerce.domain.pago;

import com.jeplabs.ecommerce.domain.envio.EnvioCalculator;
import com.jeplabs.ecommerce.domain.envio.ServicioEnvio;
import com.jeplabs.ecommerce.domain.orden.*;
import com.jeplabs.ecommerce.domain.pago.qpaypro.QPayProTransaccionRepository;
import com.jeplabs.ecommerce.domain.producto.EstadoProducto;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.usuario.Usuario;
import com.jeplabs.ecommerce.domain.usuario.UsuarioRepository;
import com.jeplabs.ecommerce.infra.config.MonedaConfig;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("Tests de PromocionMedioPagoService (5A) y recálculo en Orden PENDIENTE")
class PromocionMedioPagoServiceTest {

    @Mock private PromocionMedioPagoRepository promoPagoRepo;
    @Mock private MetodoPagoRepository metodoPagoRepo;
    @Mock private MonedaConfig monedaConfig;

    private PromocionMedioPagoService promoPagoService;
    private LocalDateTime ahora;
    private Producto laptop;

    @BeforeEach
    void setUp() {
        ahora = LocalDateTime.of(2026, 12, 23, 16, 0);
        promoPagoService = new PromocionMedioPagoService(promoPagoRepo, metodoPagoRepo);
        ReflectionTestUtils.setField(promoPagoService, "monedaConfig", monedaConfig);

        lenient().when(monedaConfig.ahoraPais()).thenReturn(ahora);
        lenient().when(monedaConfig.getCodigo()).thenReturn("GTQ");
        lenient().when(monedaConfig.normalizarMonto(any(BigDecimal.class)))
                .thenAnswer(inv -> ((BigDecimal) inv.getArgument(0)).setScale(2, RoundingMode.HALF_UP));

        laptop = new Producto(
                1L, "SKU-LAP", "Laptop", "laptop", "Desc", Map.of(),
                5, EstadoProducto.DISPONIBLE, 1, ahora, ahora,
                new ArrayList<>(), new ArrayList<>(), new ArrayList<>()
        );
    }

    @Test
    @DisplayName("5A: Aplica 5% de descuento pagando con TRANSFERENCIA y respeta aplicaConCupon=false")
    void evaluarEtapa4_transferencia5PorCiento_aplicaYRespetaNoAcumulacionConCupon() {
        PromocionMedioPago promoTransferencia = new PromocionMedioPago(
                1L, "5% OFF Transferencia", null, "TRANSFERENCIA",
                new BigDecimal("5.00"), null, null, null,
                true, false, // aplicaConCupon = false
                ahora.minusDays(1), ahora.plusDays(5), true, ahora, ahora
        );
        when(promoPagoRepo.findVigentesPorMetodoPago("TRANSFERENCIA", ahora))
                .thenReturn(List.of(promoTransferencia));

        List<PromocionMedioPagoService.LineaPreMedioPago> lineas = List.of(
                new PromocionMedioPagoService.LineaPreMedioPago(
                        laptop, 1, new BigDecimal("2000.00"), new BigDecimal("2000.00"), false, null)
        );

        // Sin cupón: aplica 5% -> descuento Q100.00, neto Q1900.00
        PromocionMedioPagoService.ResultadoEtapa4 sinCupon =
                promoPagoService.evaluarEtapa4("TRANSFERENCIA", false, lineas);
        assertThat(sinCupon.descuentoMedioPago()).isEqualByComparingTo("100.00");
        assertThat(sinCupon.lineas().get(0).subtotalFinal()).isEqualByComparingTo("1900.00");

        // Con cupón previo y aplicaConCupon=false: descuento Q0.00, mantiene Q2000.00
        PromocionMedioPagoService.ResultadoEtapa4 conCupon =
                promoPagoService.evaluarEtapa4("TRANSFERENCIA", true, lineas);
        assertThat(conCupon.descuentoMedioPago()).isEqualByComparingTo("0.00");
        assertThat(conCupon.lineas().get(0).subtotalFinal()).isEqualByComparingTo("2000.00");
    }

    @Test
    @DisplayName("5A Anti-abuso: Al cambiar una orden PENDIENTE de TRANSFERENCIA (-5%) a QPAYPRO revierte el descuento")
    void actualizarMetodoPago_deTransferenciaATarjeta_revierteDescuentoMedioPago() {
        OrdenRepository ordenRepo = mock(OrdenRepository.class);
        OrdenItemRepository itemRepo = mock(OrdenItemRepository.class);
        UsuarioRepository usuarioRepo = mock(UsuarioRepository.class);
        IvaCalculator ivaCalc = new IvaCalculator();
        ReflectionTestUtils.setField(ivaCalc, "porcentajeIva", new BigDecimal("0.12"));
        ReflectionTestUtils.setField(ivaCalc, "monedaConfig", monedaConfig);

        EnvioCalculator envioCalc = new EnvioCalculator();
        ReflectionTestUtils.setField(envioCalc, "montoMinimoGratis", new BigDecimal("500.00"));

        MetodoPagoService metodoPagoSvc = mock(MetodoPagoService.class);
        QPayProTransaccionRepository qpayRepo = mock(QPayProTransaccionRepository.class);

        OrdenService ordenService = new OrdenService(
                ordenRepo, itemRepo, null, null, null, null, null,
                usuarioRepo, ivaCalc, null, null, envioCalc, null, null, null,
                metodoPagoSvc, qpayRepo
        );
        ReflectionTestUtils.setField(ordenService, "monedaConfig", monedaConfig);
        ReflectionTestUtils.setField(ordenService, "promocionMedioPagoService", promoPagoService);

        Usuario cliente = mock(Usuario.class);
        when(cliente.getId()).thenReturn(1L);
        when(usuarioRepo.findByEmail("cliente@test.com")).thenReturn(Optional.of(cliente));

        ServicioEnvio envioNormal = new ServicioEnvio(
                2L, "Cargo Express", "Normal", new BigDecimal("35.00"), new BigDecimal("10.00"),
                true, null, false, false
        );
        com.jeplabs.ecommerce.domain.direccion.Direccion dir = new com.jeplabs.ecommerce.domain.direccion.Direccion(
                1L, cliente, "Casa", "Calle 1", "Guatemala", "Guatemala", "01001", "GT", "12345678", null, true, true
        );

        // Orden creada originalmente con TRANSFERENCIA y 5% OFF: precioPreMedioPago=1000, precioUnitario=950
        Orden orden = new Orden(
                cliente, dir, envioNormal, FormaPagoEnvio.EN_LINEA, "TRANSFERENCIA",
                BigDecimal.ZERO, null, new BigDecimal("950.00"), new BigDecimal("101.79")
        );
        ReflectionTestUtils.setField(orden, "id", 55L);
        orden.registrarResumenPromociones(
                null, null, BigDecimal.ZERO, new BigDecimal("50.00"), "5% OFF Transferencia", false);

        OrdenItem itemConDescuentoPago = new OrdenItem(
                orden, laptop, 1,
                new BigDecimal("1000.00"), // precioOriginal
                new BigDecimal("1000.00"), // precioPreMedioPago
                new BigDecimal("50.00"),
                "5% OFF Transferencia",
                new BigDecimal("950.00"),  // precioUnitario con transferencia
                new BigDecimal("848.21"),
                new BigDecimal("101.79")
        );
        orden.getItems().add(itemConDescuentoPago);

        when(ordenRepo.findByIdAndUsuarioId(55L, 1L)).thenReturn(Optional.of(orden));
        when(metodoPagoSvc.buscarPorCodigo("QPAYPRO")).thenReturn(
                new MetodoPago(6L, "QPAYPRO", "QPayPro", "Tarjeta", TipoMetodoPago.PASARELA, true, 1, null)
        );
        when(promoPagoRepo.findVigentesPorMetodoPago("QPAYPRO", ahora)).thenReturn(List.of());

        DatosRespuestaOrden actualizada = ordenService.actualizarMetodoPago(
                "cliente@test.com",
                55L,
                new com.jeplabs.ecommerce.domain.orden.DatosActualizarMetodoPago("QPAYPRO", FormaPagoEnvio.EN_LINEA)
        );

        assertThat(actualizada.metodoPago()).isEqualTo("QPAYPRO");
        assertThat(actualizada.descuentoMedioPago()).isEqualByComparingTo("0.00");
        assertThat(actualizada.promocionPagoNombre()).isNull();
        assertThat(actualizada.subtotal()).isEqualByComparingTo("1000.00");
        assertThat(actualizada.total()).isEqualByComparingTo("1000.00");
        assertThat(actualizada.items()).hasSize(1);
        assertThat(actualizada.items().get(0).precioUnitario()).isEqualByComparingTo("1000.00");
    }
}
