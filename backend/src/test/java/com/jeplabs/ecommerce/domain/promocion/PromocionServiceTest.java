package com.jeplabs.ecommerce.domain.promocion;

import com.jeplabs.ecommerce.domain.categoria.Categoria;
import com.jeplabs.ecommerce.domain.categoria.CategoriaRepository;
import com.jeplabs.ecommerce.domain.producto.EstadoProducto;
import com.jeplabs.ecommerce.domain.producto.PrecioHistorial;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.producto.ProductoRepository;
import com.jeplabs.ecommerce.infra.config.MonedaConfig;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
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
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("Tests de PromocionService")
class PromocionServiceTest {

    @Mock
    private PromocionRepository promocionRepositorio;

    @Mock
    private ProductoRepository productoRepositorio;

    @Mock
    private CategoriaRepository categoriaRepositorio;

    @Mock
    private MonedaConfig monedaConfig;

    @InjectMocks
    private PromocionService promocionService;

    private Categoria categoriaPadre;
    private Categoria categoriaHija;
    private Producto productoDirecto;
    private Producto productoPorCategoria;
    private LocalDateTime ahora;

    @BeforeEach
    void setUp() {
        ahora = LocalDateTime.of(2026, 12, 10, 12, 0);

        categoriaPadre = new Categoria(10L, "Computación", "computacion", null, new ArrayList<>());
        categoriaHija = new Categoria(20L, "Notebooks", "notebooks", categoriaPadre, new ArrayList<>());
        categoriaPadre.getSubcategorias().add(categoriaHija);

        productoDirecto = crearProducto(1L, "SKU-001", "Laptop Pro", List.of(categoriaHija));
        productoPorCategoria = crearProducto(2L, "SKU-002", "Laptop Air", List.of(categoriaHija));
    }

    private Producto crearProducto(Long id, String sku, String nombre, List<Categoria> categorias) {
        List<PrecioHistorial> precios = new ArrayList<>();
        Producto producto = new Producto(
                id, sku, nombre, nombre.toLowerCase().replace(" ", "-"),
                "Descripción", Map.of(), 10, EstadoProducto.DISPONIBLE, 1,
                ahora.minusDays(5), ahora.minusDays(5),
                categorias, precios, new ArrayList<>()
        );
        precios.add(new PrecioHistorial(
                id * 100, producto, new BigDecimal("1000.00"), new BigDecimal("600.00"),
                "GTQ", ahora.minusDays(5), null
        ));
        return producto;
    }

    @Nested
    @DisplayName("Cálculo y vigencia de promociones")
    class CalculoVigenciaTests {

        @Test
        @DisplayName("Aplica promoción vigente directa con 2 decimales (GTQ)")
        void calcularParaProducto_promocionDirectaGTQ_calculaDescuentoYPrecio() {
            ReflectionTestUtils.setField(promocionService, "monedaConfig", monedaConfig);
            when(monedaConfig.normalizarMonto(any(BigDecimal.class)))
                    .thenAnswer(inv -> ((BigDecimal) inv.getArgument(0)).setScale(2, RoundingMode.HALF_UP));

            Promocion promo = new Promocion(
                    1L, "Navidad", "Descuento navideño",
                    new BigDecimal("15.00"),
                    ahora.minusDays(1), ahora.plusDays(1),
                    true, ahora.minusDays(2), ahora.minusDays(2),
                    List.of(productoDirecto), List.of()
            );
            when(promocionRepositorio.findVigentes(ahora)).thenReturn(List.of(promo));

            PromocionService.ContextoPromocionesVigentes ctx = promocionService.prepararContextoVigentes(ahora);
            DatosPromocionAplicada resultado = ctx.calcularParaProducto(productoDirecto, new BigDecimal("999.99"));

            assertThat(resultado.tienePromocion()).isTrue();
            assertThat(resultado.porcentajeDescuento()).isEqualByComparingTo("15.00");
            assertThat(resultado.montoDescuento()).isEqualByComparingTo("150.00");
            assertThat(resultado.precioConDescuento()).isEqualByComparingTo("849.99");
            assertThat(resultado.precioConDescuento().add(resultado.montoDescuento()))
                    .isEqualByComparingTo("999.99");
        }

        @Test
        @DisplayName("Aplica promoción vigente con 0 decimales estrictos en CLP")
        void calcularParaProducto_monedaCLP_redondeaEnterosSinDecimales() {
            ReflectionTestUtils.setField(promocionService, "monedaConfig", monedaConfig);
            when(monedaConfig.normalizarMonto(any(BigDecimal.class)))
                    .thenAnswer(inv -> ((BigDecimal) inv.getArgument(0)).setScale(0, RoundingMode.HALF_UP));

            Promocion promo = new Promocion(
                    2L, "Cyber Chile", null,
                    new BigDecimal("17.00"),
                    ahora.minusHours(2), ahora.plusHours(2),
                    true, ahora.minusDays(1), ahora.minusDays(1),
                    List.of(productoDirecto), List.of()
            );
            when(promocionRepositorio.findVigentes(ahora)).thenReturn(List.of(promo));

            PromocionService.ContextoPromocionesVigentes ctx = promocionService.prepararContextoVigentes(ahora);
            DatosPromocionAplicada resultado = ctx.calcularParaProducto(productoDirecto, new BigDecimal("19990"));

            assertThat(resultado.tienePromocion()).isTrue();
            assertThat(resultado.montoDescuento().scale()).isZero();
            assertThat(resultado.precioConDescuento().scale()).isZero();
            assertThat(resultado.montoDescuento()).isEqualByComparingTo("3398");
            assertThat(resultado.precioConDescuento()).isEqualByComparingTo("16592");
            assertThat(resultado.precioConDescuento().add(resultado.montoDescuento()))
                    .isEqualByComparingTo("19990");
        }

        @Test
        @DisplayName("Hereda promoción asignada a categoría padre hacia productos en subcategoría")
        void calcularParaProducto_herenciaCategoriaPadre_aplicaDescuento() {
            Promocion promo = new Promocion(
                    3L, "Semana Tech", null,
                    new BigDecimal("20.00"),
                    ahora.minusDays(1), ahora.plusDays(2),
                    true, ahora.minusDays(2), ahora.minusDays(2),
                    List.of(), List.of(categoriaPadre)
            );
            when(promocionRepositorio.findVigentes(ahora)).thenReturn(List.of(promo));

            PromocionService.ContextoPromocionesVigentes ctx = promocionService.prepararContextoVigentes(ahora);
            DatosPromocionAplicada resultado = ctx.calcularParaProducto(productoPorCategoria, new BigDecimal("1000.00"));

            assertThat(resultado.tienePromocion()).isTrue();
            assertThat(resultado.promocionNombre()).isEqualTo("Semana Tech");
            assertThat(resultado.precioConDescuento()).isEqualByComparingTo("800.00");
            assertThat(resultado.montoDescuento()).isEqualByComparingTo("200.00");
        }

        @Test
        @DisplayName("Cuando coinciden múltiples promociones vigentes gana la de mayor porcentaje")
        void calcularParaProducto_multiplesPromociones_ganaMayorPorcentaje() {
            Promocion promo10 = new Promocion(
                    1L, "Promo 10%", null,
                    new BigDecimal("10.00"),
                    ahora.minusDays(1), ahora.plusDays(1),
                    true, ahora.minusDays(2), ahora.minusDays(2),
                    List.of(productoDirecto), List.of()
            );
            Promocion promo25 = new Promocion(
                    2L, "Promo 25%", null,
                    new BigDecimal("25.00"),
                    ahora.minusDays(1), ahora.plusDays(1),
                    true, ahora.minusDays(2), ahora.minusDays(2),
                    List.of(), List.of(categoriaPadre)
            );
            when(promocionRepositorio.findVigentes(ahora)).thenReturn(List.of(promo10, promo25));

            PromocionService.ContextoPromocionesVigentes ctx = promocionService.prepararContextoVigentes(ahora);
            DatosPromocionAplicada resultado = ctx.calcularParaProducto(productoDirecto, new BigDecimal("1000.00"));

            assertThat(resultado.tienePromocion()).isTrue();
            assertThat(resultado.promocionId()).isEqualTo(2L);
            assertThat(resultado.porcentajeDescuento()).isEqualByComparingTo("25.00");
            assertThat(resultado.precioConDescuento()).isEqualByComparingTo("750.00");
        }

        @Test
        @DisplayName("Ignora promociones inactivas o fuera de rango de fechas")
        void calcularParaProducto_fueraDeFechaOInactiva_noAplica() {
            Promocion expirada = new Promocion(
                    1L, "Expirada", null,
                    new BigDecimal("30.00"),
                    ahora.minusDays(5), ahora.minusMinutes(1),
                    true, ahora.minusDays(6), ahora.minusDays(6),
                    List.of(productoDirecto), List.of()
            );
            Promocion inactiva = new Promocion(
                    2L, "Inactiva", null,
                    new BigDecimal("40.00"),
                    ahora.minusDays(1), ahora.plusDays(1),
                    false, ahora.minusDays(2), ahora.minusDays(2),
                    List.of(productoDirecto), List.of()
            );
            when(promocionRepositorio.findVigentes(ahora)).thenReturn(List.of(expirada, inactiva));

            PromocionService.ContextoPromocionesVigentes ctx = promocionService.prepararContextoVigentes(ahora);
            DatosPromocionAplicada resultado = ctx.calcularParaProducto(productoDirecto, new BigDecimal("1000.00"));

            assertThat(resultado.tienePromocion()).isFalse();
            assertThat(resultado.precioConDescuento()).isNull();
        }
    }

    @Nested
    @DisplayName("CRUD y validaciones administrativas")
    class CrudTests {

        @Test
        @DisplayName("Crea promoción válida asignada a productos")
        void crear_datosValidos_retornaPromocionCreada() {
            DatosCrearPromocion datos = new DatosCrearPromocion(
                    "Black Friday", "Descuento especial",
                    new BigDecimal("20.00"),
                    ahora.minusHours(1), ahora.plusDays(2),
                    true, List.of(1L), List.of()
            );
            when(productoRepositorio.findAllById(List.of(1L))).thenReturn(List.of(productoDirecto));
            when(promocionRepositorio.save(any(Promocion.class))).thenAnswer(inv -> {
                Promocion p = inv.getArgument(0);
                ReflectionTestUtils.setField(p, "id", 99L);
                return p;
            });

            DatosRespuestaPromocion respuesta = promocionService.crear(datos);

            assertThat(respuesta.id()).isEqualTo(99L);
            assertThat(respuesta.nombre()).isEqualTo("Black Friday");
            assertThat(respuesta.porcentajeDescuento()).isEqualByComparingTo("20.00");
            assertThat(respuesta.productos()).hasSize(1);
        }

        @Test
        @DisplayName("Rechaza promoción cuando fechaFin no es posterior a fechaInicio")
        void crear_fechasInvalidas_lanzaExcepcion() {
            DatosCrearPromocion datos = new DatosCrearPromocion(
                    "Inválida", null,
                    new BigDecimal("15.00"),
                    ahora, ahora,
                    true, List.of(1L), List.of()
            );

            assertThatThrownBy(() -> promocionService.crear(datos))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("fecha de fin");
        }

        @Test
        @DisplayName("Rechaza promoción sin productos ni categorías")
        void crear_sinAlcance_lanzaExcepcion() {
            DatosCrearPromocion datos = new DatosCrearPromocion(
                    "Sin alcance", null,
                    new BigDecimal("15.00"),
                    ahora.minusHours(1), ahora.plusDays(1),
                    true, List.of(), List.of()
            );

            assertThatThrownBy(() -> promocionService.crear(datos))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("al menos a un producto o a una categoría");
        }

        @Test
        @DisplayName("buscarPorId inexistente lanza NoSuchElementException (404)")
        void buscarPorId_inexistente_lanzaNoSuchElement() {
            when(promocionRepositorio.findById(999L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> promocionService.buscarPorId(999L))
                    .isInstanceOf(NoSuchElementException.class);
        }

        @Test
        @DisplayName("crear poda subcategoría directa cuando también se envía su categoría padre")
        void crear_padreEHijaDirecta_podaSubcategoriaRedundante() {
            DatosCrearPromocion datos = new DatosCrearPromocion(
                    "Test Poda Backend", "Prueba de redundancia padre + hija",
                    new BigDecimal("10.00"),
                    ahora.minusDays(1), ahora.plusDays(10),
                    false, List.of(), List.of(10L, 20L)
            );
            when(categoriaRepositorio.findAllById(List.of(10L, 20L)))
                    .thenReturn(List.of(categoriaPadre, categoriaHija));
            when(promocionRepositorio.save(any(Promocion.class))).thenAnswer(inv -> {
                Promocion p = inv.getArgument(0);
                ReflectionTestUtils.setField(p, "id", 101L);
                return p;
            });

            DatosRespuestaPromocion respuesta = promocionService.crear(datos);

            assertThat(respuesta.categorias())
                    .extracting(DatosRespuestaPromocion.DatosCategoriaPromocion::id)
                    .containsExactly(10L);
        }

        @Test
        @DisplayName("crear poda descendiente multinivel (nivel 5) cuando un ancestro raíz está seleccionado")
        void crear_ancestroYDescendienteNivel5_podaDescendienteLejano() {
            Categoria nivel3 = new Categoria(30L, "Ultrabooks", "ultrabooks", categoriaHija, new ArrayList<>());
            Categoria nivel4 = new Categoria(40L, "Ultrabooks 14", "ultrabooks-14", nivel3, new ArrayList<>());
            Categoria nivel5 = new Categoria(50L, "Ultrabooks 14 OLED", "ultrabooks-14-oled", nivel4, new ArrayList<>());

            DatosCrearPromocion datos = new DatosCrearPromocion(
                    "Promo Multinivel", null,
                    new BigDecimal("15.00"),
                    ahora.minusDays(1), ahora.plusDays(5),
                    true, List.of(), List.of(50L, 10L)
            );
            when(categoriaRepositorio.findAllById(List.of(50L, 10L)))
                    .thenReturn(List.of(nivel5, categoriaPadre));
            when(promocionRepositorio.save(any(Promocion.class))).thenAnswer(inv -> inv.getArgument(0));

            DatosRespuestaPromocion respuesta = promocionService.crear(datos);

            assertThat(respuesta.categorias())
                    .extracting(DatosRespuestaPromocion.DatosCategoriaPromocion::id)
                    .containsExactly(10L);
        }

        @Test
        @DisplayName("crear conserva categorías hermanas o independientes sin relación ancestro-descendiente")
        void crear_categoriasHermanasOIndependientes_conservaAmbas() {
            Categoria categoriaHermana = new Categoria(21L, "Monitores", "monitores", categoriaPadre, new ArrayList<>());
            Categoria otraRaiz = new Categoria(90L, "Audio", "audio", null, new ArrayList<>());

            DatosCrearPromocion datos = new DatosCrearPromocion(
                    "Promo Mixta", null,
                    new BigDecimal("12.00"),
                    ahora.minusDays(1), ahora.plusDays(5),
                    true, List.of(), List.of(20L, 21L, 90L)
            );
            when(categoriaRepositorio.findAllById(List.of(20L, 21L, 90L)))
                    .thenReturn(List.of(categoriaHija, categoriaHermana, otraRaiz));
            when(promocionRepositorio.save(any(Promocion.class))).thenAnswer(inv -> inv.getArgument(0));

            DatosRespuestaPromocion respuesta = promocionService.crear(datos);

            assertThat(respuesta.categorias())
                    .extracting(DatosRespuestaPromocion.DatosCategoriaPromocion::id)
                    .containsExactly(20L, 21L, 90L);
        }

        @Test
        @DisplayName("actualizar también poda subcategorías redundantes al agregar su categoría padre")
        void actualizar_padreEHija_reemplazaSoloConPadre() {
            Promocion existente = new Promocion(
                    77L, "Promo Inicial", null,
                    new BigDecimal("10.00"),
                    ahora.minusDays(2), ahora.plusDays(2),
                    true, ahora.minusDays(3), ahora.minusDays(3),
                    new ArrayList<>(), new ArrayList<>(List.of(categoriaHija))
            );
            DatosActualizarPromocion datos = new DatosActualizarPromocion(
                    "Promo Ampliada", null,
                    new BigDecimal("10.00"),
                    ahora.minusDays(2), ahora.plusDays(5),
                    true, List.of(), List.of(10L, 20L)
            );

            when(promocionRepositorio.findById(77L)).thenReturn(Optional.of(existente));
            when(categoriaRepositorio.findAllById(List.of(10L, 20L)))
                    .thenReturn(List.of(categoriaPadre, categoriaHija));

            DatosRespuestaPromocion respuesta = promocionService.actualizar(77L, datos);

            assertThat(respuesta.categorias())
                    .extracting(DatosRespuestaPromocion.DatosCategoriaPromocion::id)
                    .containsExactly(10L);
            assertThat(existente.getCategorias())
                    .extracting(Categoria::getId)
                    .containsExactly(10L);
        }

        @Test
        @DisplayName("crear valida existencia de todos los categoriaIds antes de podar")
        void crear_padreValidoEIdInexistente_lanzaExcepcion() {
            DatosCrearPromocion datos = new DatosCrearPromocion(
                    "Promo ID Inválido", null,
                    new BigDecimal("10.00"),
                    ahora.minusDays(1), ahora.plusDays(5),
                    true, List.of(), List.of(10L, 999L)
            );
            when(categoriaRepositorio.findAllById(List.of(10L, 999L)))
                    .thenReturn(List.of(categoriaPadre));

            assertThatThrownBy(() -> promocionService.crear(datos))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("categorías indicadas no existen");
        }
    }
}
