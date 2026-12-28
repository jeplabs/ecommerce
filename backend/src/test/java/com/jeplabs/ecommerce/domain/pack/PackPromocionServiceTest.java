package com.jeplabs.ecommerce.domain.pack;

import com.jeplabs.ecommerce.domain.producto.EstadoProducto;
import com.jeplabs.ecommerce.domain.producto.PrecioHistorial;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.producto.ProductoRepository;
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
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("Tests de PackPromocionService (2C)")
class PackPromocionServiceTest {

    @Mock
    private PackPromocionRepository packRepositorio;

    @Mock
    private ProductoRepository productoRepositorio;

    @Mock
    private MonedaConfig monedaConfig;

    @InjectMocks
    private PackPromocionService packService;

    private LocalDateTime ahora;
    private Producto laptop;
    private Producto mouse;

    @BeforeEach
    void setUp() {
        ahora = LocalDateTime.of(2026, 12, 23, 12, 0);
        ReflectionTestUtils.setField(packService, "monedaConfig", monedaConfig);
        lenient().when(monedaConfig.ahoraPais()).thenReturn(ahora);
        lenient().when(monedaConfig.getCodigo()).thenReturn("GTQ");
        lenient().when(monedaConfig.normalizarMonto(any(BigDecimal.class)))
                .thenAnswer(inv -> ((BigDecimal) inv.getArgument(0)).setScale(2, RoundingMode.HALF_UP));

        laptop = crearProducto(1L, "SKU-LAP", "Laptop Gamer", "5000.00", 6);
        mouse = crearProducto(2L, "SKU-MOU", "Mouse Gamer", "500.00", 2);
    }

    private Producto crearProducto(Long id, String sku, String nombre, String precio, int stock) {
        List<PrecioHistorial> precios = new ArrayList<>();
        Producto p = new Producto(
                id, sku, nombre, sku.toLowerCase(), "Desc", Map.of(),
                stock, EstadoProducto.DISPONIBLE, 1, ahora, ahora,
                new ArrayList<>(), precios, new ArrayList<>()
        );
        precios.add(new PrecioHistorial(id * 10, p, new BigDecimal(precio), new BigDecimal("100.00"), "GTQ", ahora, null));
        return p;
    }

    @Test
    @DisplayName("Calcula combos completos y deja unidades sobrantes a su precio individual")
    void evaluarPacksEnCarrito_unidadesMixtas_aplicaPackASoloUnCombo() {
        PackPromocion pack = new PackPromocion(
                10L, "Pack Gamer 20%", null, null,
                TipoDescuentoPack.PORCENTAJE, new BigDecimal("20.00"),
                null, null, ahora.minusDays(1), ahora.plusDays(5), true,
                ahora, ahora, new ArrayList<>()
        );
        pack.getItems().add(new PackPromocionItem(1L, pack, laptop, 1));
        pack.getItems().add(new PackPromocionItem(2L, pack, mouse, 1));

        when(packRepositorio.findVigentes(ahora)).thenReturn(List.of(pack));

        // Cliente lleva 2 Laptops y 1 Mouse -> 1 Pack completo (4000 + 400 = 4400) + 1 Laptop suelta (5000) = 9400
        List<PackPromocionService.EntradaProductoCarrito> entradas = List.of(
                new PackPromocionService.EntradaProductoCarrito(
                        laptop, 2, new BigDecimal("5000.00"), new BigDecimal("5000.00"), false, null),
                new PackPromocionService.EntradaProductoCarrito(
                        mouse, 1, new BigDecimal("500.00"), new BigDecimal("500.00"), false, null)
        );

        PackPromocionService.ResultadoEvaluacionPacks res = packService.evaluarPacksEnCarrito(entradas, ahora);

        assertThat(res.packsAplicados()).hasSize(1);
        assertThat(res.packsAplicados().get(0).combosAplicados()).isEqualTo(1);
        assertThat(res.descuentoTotalPacks()).isEqualByComparingTo("1100.00");

        BigDecimal subtotalResultante = res.lineas().stream()
                .map(l -> l.precioEfectivoUnitario().multiply(BigDecimal.valueOf(l.cantidad())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        assertThat(subtotalResultante).isEqualByComparingTo("9400.00");
        assertThat(pack.calcularStockDisponiblePack()).isEqualTo(2); // limitado por stock de mouse = 2
    }

    @Test
    @DisplayName("No aplica el pack si las ofertas individuales 1A ya otorgan mejor precio que el pack")
    void evaluarPacksEnCarrito_oferta1ASuperiorAlPack_conservaOferta1A() {
        PackPromocion pack10 = new PackPromocion(
                11L, "Pack 10%", null, null,
                TipoDescuentoPack.PORCENTAJE, new BigDecimal("10.00"),
                null, null, ahora.minusDays(1), ahora.plusDays(5), true,
                ahora, ahora, new ArrayList<>()
        );
        pack10.getItems().add(new PackPromocionItem(1L, pack10, laptop, 1));
        pack10.getItems().add(new PackPromocionItem(2L, pack10, mouse, 1));

        when(packRepositorio.findVigentes(ahora)).thenReturn(List.of(pack10));

        // Laptop ya tiene 25% OFF en catálogo 1A (3750.00) -> 3750 + 500 = 4250 < Pack 10% (4950)
        List<PackPromocionService.EntradaProductoCarrito> entradas = List.of(
                new PackPromocionService.EntradaProductoCarrito(
                        laptop, 1, new BigDecimal("5000.00"), new BigDecimal("3750.00"), true, "Cyber 25%"),
                new PackPromocionService.EntradaProductoCarrito(
                        mouse, 1, new BigDecimal("500.00"), new BigDecimal("500.00"), false, null)
        );

        PackPromocionService.ResultadoEvaluacionPacks res = packService.evaluarPacksEnCarrito(entradas, ahora);

        assertThat(res.packsAplicados()).isEmpty();
        assertThat(res.descuentoTotalPacks()).isEqualByComparingTo("0.00");
        BigDecimal subtotal = res.lineas().stream()
                .map(l -> l.precioEfectivoUnitario().multiply(BigDecimal.valueOf(l.cantidad())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        assertThat(subtotal).isEqualByComparingTo("4250.00");
    }

    @Test
    @DisplayName("Actualizar pack manteniendo los mismos productos conserva las instancias e IDs existentes sin reinsertar")
    void actualizar_mismosProductosCambiandoCabeceraYCantidades_conservaIdsExistentes() {
        PackPromocion pack = new PackPromocion(
                10L, "Pack Gamer 20%", "Desc original", null,
                TipoDescuentoPack.PORCENTAJE, new BigDecimal("20.00"),
                null, 2, ahora.minusDays(1), ahora.plusDays(5), true,
                ahora.minusDays(2), ahora.minusDays(2), new ArrayList<>()
        );
        PackPromocionItem itemLaptopOriginal = new PackPromocionItem(101L, pack, laptop, 1);
        PackPromocionItem itemMouseOriginal = new PackPromocionItem(102L, pack, mouse, 1);
        pack.getItems().add(itemLaptopOriginal);
        pack.getItems().add(itemMouseOriginal);

        when(packRepositorio.findById(10L)).thenReturn(java.util.Optional.of(pack));
        when(productoRepositorio.findAllById(any())).thenReturn(List.of(laptop, mouse));

        DatosActualizarPackPromocion datosActualizar = new DatosActualizarPackPromocion(
                "Pack Gamer 25%",
                "Desc actualizada",
                null,
                TipoDescuentoPack.PORCENTAJE,
                new BigDecimal("25.00"),
                null,
                3,
                ahora.minusHours(2),
                ahora.plusDays(10),
                true,
                List.of(
                        new DatosItemPackInput(laptop.getId(), 1),
                        new DatosItemPackInput(mouse.getId(), 2)
                )
        );

        DatosRespuestaPackPromocion respuesta = packService.actualizar(10L, datosActualizar);

        assertThat(respuesta.nombre()).isEqualTo("Pack Gamer 25%");
        assertThat(respuesta.valorDescuento()).isEqualByComparingTo("25.00");
        assertThat(pack.getItems()).hasSize(2);
        assertThat(pack.getItems().get(0)).isSameAs(itemLaptopOriginal);
        assertThat(pack.getItems().get(0).getId()).isEqualTo(101L);
        assertThat(pack.getItems().get(0).getCantidadRequerida()).isEqualTo(1);
        assertThat(pack.getItems().get(1)).isSameAs(itemMouseOriginal);
        assertThat(pack.getItems().get(1).getId()).isEqualTo(102L);
        assertThat(pack.getItems().get(1).getCantidadRequerida()).isEqualTo(2);
    }

    @Test
    @DisplayName("Actualizar pack quitando un producto, conservando otro y agregando uno nuevo reconcilia en sitio")
    void actualizar_quitandoConservandoYAgregandoProductos_reconciliaEnSitio() {
        Producto teclado = crearProducto(3L, "SKU-TEC", "Teclado Mecánico", "800.00", 5);

        PackPromocion pack = new PackPromocion(
                12L, "Combo Escritorio", null, null,
                TipoDescuentoPack.PORCENTAJE, new BigDecimal("15.00"),
                null, null, ahora.minusDays(1), ahora.plusDays(5), true,
                ahora.minusDays(1), ahora.minusDays(1), new ArrayList<>()
        );
        PackPromocionItem itemLaptopOriginal = new PackPromocionItem(201L, pack, laptop, 1);
        PackPromocionItem itemMouseOriginal = new PackPromocionItem(202L, pack, mouse, 1);
        pack.getItems().add(itemLaptopOriginal);
        pack.getItems().add(itemMouseOriginal);

        when(packRepositorio.findById(12L)).thenReturn(java.util.Optional.of(pack));
        when(productoRepositorio.findAllById(any())).thenReturn(List.of(laptop, teclado));

        DatosActualizarPackPromocion datosActualizar = new DatosActualizarPackPromocion(
                "Combo Escritorio Pro",
                null,
                null,
                TipoDescuentoPack.PORCENTAJE,
                new BigDecimal("18.00"),
                null,
                null,
                ahora.minusDays(1),
                ahora.plusDays(7),
                true,
                List.of(
                        new DatosItemPackInput(laptop.getId(), 2),
                        new DatosItemPackInput(teclado.getId(), 1)
                )
        );

        packService.actualizar(12L, datosActualizar);

        assertThat(pack.getItems()).hasSize(2);
        assertThat(pack.getItems()).doesNotContain(itemMouseOriginal);

        PackPromocionItem itemLaptopActual = pack.getItems().stream()
                .filter(i -> i.getProducto().getId().equals(laptop.getId()))
                .findFirst()
                .orElseThrow();
        assertThat(itemLaptopActual).isSameAs(itemLaptopOriginal);
        assertThat(itemLaptopActual.getId()).isEqualTo(201L);
        assertThat(itemLaptopActual.getCantidadRequerida()).isEqualTo(2);

        PackPromocionItem itemTecladoNuevo = pack.getItems().stream()
                .filter(i -> i.getProducto().getId().equals(teclado.getId()))
                .findFirst()
                .orElseThrow();
        assertThat(itemTecladoNuevo.getId()).isNull();
        assertThat(itemTecladoNuevo.getCantidadRequerida()).isEqualTo(1);
    }
}
