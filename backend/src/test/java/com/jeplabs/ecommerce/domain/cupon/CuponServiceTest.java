package com.jeplabs.ecommerce.domain.cupon;

import com.jeplabs.ecommerce.domain.categoria.CategoriaRepository;
import com.jeplabs.ecommerce.domain.orden.Orden;
import com.jeplabs.ecommerce.domain.orden.OrdenRepository;
import com.jeplabs.ecommerce.domain.pack.PackPromocionService;
import com.jeplabs.ecommerce.domain.producto.EstadoProducto;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.producto.ProductoRepository;
import com.jeplabs.ecommerce.domain.usuario.Usuario;
import com.jeplabs.ecommerce.infra.config.MonedaConfig;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("Tests de CuponService (3A, 3C y 4B)")
class CuponServiceTest {

    @Mock private CuponRepository cuponRepositorio;
    @Mock private CuponRedencionRepository redencionRepositorio;
    @Mock private ProductoRepository productoRepositorio;
    @Mock private CategoriaRepository categoriaRepositorio;
    @Mock private OrdenRepository ordenRepositorio;
    @Mock private CuponAttemptService attemptService;
    @Mock private MonedaConfig monedaConfig;

    @InjectMocks
    private CuponService cuponService;

    private LocalDateTime ahora;
    private Usuario usuario;
    private Producto productoNormal;
    private Producto productoEnOferta;

    @BeforeEach
    void setUp() {
        ahora = LocalDateTime.of(2026, 12, 23, 15, 0);
        ReflectionTestUtils.setField(cuponService, "monedaConfig", monedaConfig);
        lenient().when(monedaConfig.ahoraPais()).thenReturn(ahora);
        lenient().when(monedaConfig.getCodigo()).thenReturn("GTQ");
        lenient().when(monedaConfig.normalizarMonto(any(BigDecimal.class)))
                .thenAnswer(inv -> ((BigDecimal) inv.getArgument(0)).setScale(2, RoundingMode.HALF_UP));

        usuario = mock(Usuario.class);
        lenient().when(usuario.getId()).thenReturn(1L);
        lenient().when(usuario.getEmail()).thenReturn("cliente@jeplabs.com");

        productoNormal = new Producto(
                1L, "SKU-1", "Teclado", "teclado", "Desc", Map.of(),
                10, EstadoProducto.DISPONIBLE, 1, ahora, ahora,
                new ArrayList<>(), new ArrayList<>(), new ArrayList<>()
        );
        productoEnOferta = new Producto(
                2L, "SKU-2", "Monitor", "monitor", "Desc", Map.of(),
                10, EstadoProducto.DISPONIBLE, 1, ahora, ahora,
                new ArrayList<>(), new ArrayList<>(), new ArrayList<>()
        );
    }

    @Test
    @DisplayName("3A: Cupón porcentual con tope máximo y aplicaSobreOfertas=false solo descuenta sobre productos sin oferta")
    void evaluarEtapa3_cuponPorcentajeConTopeYSinAcumularOfertas_aplicaCorrectamente() {
        Cupon cupon = new Cupon(
                10L, "NAVIDAD20", false, "Navidad 20%", null,
                TipoBeneficioCupon.PORCENTAJE, new BigDecimal("20.00"), "GTQ",
                new BigDecimal("500.00"), new BigDecimal("150.00"), // tope Q150
                false, false, false, false, 100, 0, 1,
                ahora.minusDays(1), ahora.plusDays(5), true, ahora, ahora,
                new ArrayList<>(), new ArrayList<>(), new HashSet<>()
        );

        List<PackPromocionService.LineaResultadoEtapa2> lineas = List.of(
                new PackPromocionService.LineaResultadoEtapa2(
                        productoNormal, 1, new BigDecimal("1000.00"), new BigDecimal("1000.00"), false, null),
                new PackPromocionService.LineaResultadoEtapa2(
                        productoEnOferta, 1, new BigDecimal("800.00"), new BigDecimal("640.00"), true, "Oferta 20%")
        );

        // 20% de 1000 = 200, pero limitado al tope de Q150.00; productoEnOferta queda intacto en 640.00
        CuponService.ResultadoEtapa3 res = cuponService.evaluarEtapa3(cupon, usuario, lineas, false);

        assertThat(res.descuentoCarrito()).isEqualByComparingTo("150.00");
        assertThat(res.lineas()).hasSize(2);
        assertThat(res.lineas().get(0).subtotalFinal()).isEqualByComparingTo("850.00");
        assertThat(res.lineas().get(1).subtotalFinal()).isEqualByComparingTo("640.00");
    }

    @Test
    @DisplayName("3C: Bloquea cupón soloPrimeraCompra si el usuario ya posee una orden efectiva o PENDIENTE")
    void buscarYValidarCupon_soloPrimeraCompraConOrdenPrevia_rechaza() {
        Cupon primeraCompra = new Cupon(
                20L, "BIENVENIDO10", false, "Bienvenida", null,
                TipoBeneficioCupon.PORCENTAJE, new BigDecimal("10.00"), null,
                null, null, false, false, true, false, null, 0, 1,
                ahora.minusDays(1), ahora.plusDays(5), true, ahora, ahora,
                new ArrayList<>(), new ArrayList<>(), new HashSet<>()
        );
        when(cuponRepositorio.findByCodigoIgnoreCase("BIENVENIDO10")).thenReturn(Optional.of(primeraCompra));
        when(ordenRepositorio.tieneOrdenesEfectivasOPendientes(1L)).thenReturn(true);

        List<PackPromocionService.LineaResultadoEtapa2> lineas = List.of(
                new PackPromocionService.LineaResultadoEtapa2(
                        productoNormal, 1, new BigDecimal("500.00"), new BigDecimal("500.00"), false, null)
        );

        assertThatThrownBy(() -> cuponService.buscarYValidarCuponParaCarrito("bienvenido10", usuario, lineas))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("primera compra");
    }

    @Test
    @DisplayName("3C + 4B: Aplica automáticamente descuento VIP por email y coexiste con campaña automática de Envío Gratis")
    void evaluarEtapa3_reglaAutomaticaVipYCampanaEnvioGratis_coexisten() {
        Cupon autoVip = new Cupon(
                30L, null, true, "VIP 10% Automático", null,
                TipoBeneficioCupon.PORCENTAJE, new BigDecimal("10.00"), null,
                null, null, false, false, false, true, null, 0, 5,
                ahora.minusDays(1), ahora.plusDays(5), true, ahora, ahora,
                new ArrayList<>(), new ArrayList<>(), new HashSet<>(Set.of("cliente@jeplabs.com"))
        );
        Cupon freeShippingWeekend = new Cupon(
                31L, null, true, "Fin de Semana Envío Gratis", null,
                TipoBeneficioCupon.ENVIO_GRATIS, null, null,
                null, null, true, false, false, false, null, 0, 10,
                ahora.minusDays(1), ahora.plusDays(2), true, ahora, ahora,
                new ArrayList<>(), new ArrayList<>(), new HashSet<>()
        );

        when(cuponRepositorio.findAutomaticasVigentes(ahora)).thenReturn(List.of(autoVip, freeShippingWeekend));

        List<PackPromocionService.LineaResultadoEtapa2> lineas = List.of(
                new PackPromocionService.LineaResultadoEtapa2(
                        productoNormal, 1, new BigDecimal("300.00"), new BigDecimal("300.00"), false, null)
        );

        CuponService.ResultadoEtapa3 res = cuponService.evaluarEtapa3(null, usuario, lineas, false);

        assertThat(res.descuentoCarrito()).isEqualByComparingTo("30.00");
        assertThat(res.envioGratisPromocional()).isTrue();
        assertThat(res.motivoEnvioGratis()).isEqualTo("Fin de Semana Envío Gratis");
    }

    @Test
    @DisplayName("3A: Redime cupo atómicamente al crear orden y lo libera al cancelar/expirar")
    void redencionYLiberacion_actualizaCuposCorrectamente() {
        Cupon cupon = new Cupon(
                40L, "FLASH50", false, "Flash", null,
                TipoBeneficioCupon.PORCENTAJE, new BigDecimal("15.00"), null,
                null, null, false, false, false, false, 50, 49, 1,
                ahora.minusHours(1), ahora.plusHours(5), true, ahora, ahora,
                new ArrayList<>(), new ArrayList<>(), new HashSet<>()
        );
        Orden orden = mock(Orden.class);
        when(cuponRepositorio.incrementarUsoAtomico(40L)).thenReturn(1);

        cuponService.registrarRedencionEnOrden(cupon, usuario, orden, new BigDecimal("75.00"));
        verify(redencionRepositorio).save(any(CuponRedencion.class));

        CuponRedencion redencionActiva = new CuponRedencion(cupon, usuario, orden, new BigDecimal("75.00"), ahora);
        when(redencionRepositorio.findAllByOrdenIdAndEstado(99L, EstadoRedencionCupon.APLICADO))
                .thenReturn(List.of(redencionActiva));

        cuponService.liberarRedencionesPorOrden(99L);

        assertThat(redencionActiva.getEstado()).isEqualTo(EstadoRedencionCupon.LIBERADO);
        verify(cuponRepositorio).decrementarUsoAtomico(40L);
    }
}
