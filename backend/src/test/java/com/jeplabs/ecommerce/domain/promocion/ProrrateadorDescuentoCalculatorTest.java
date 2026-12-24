package com.jeplabs.ecommerce.domain.promocion;

import com.jeplabs.ecommerce.domain.producto.Producto;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

@DisplayName("Tests de ProrrateadorDescuentoCalculator")
class ProrrateadorDescuentoCalculatorTest {

    @Test
    @DisplayName("GTQ (2 decimales): desglosa residuo indivisible para cumplir precioUnitario * cantidad == subtotal")
    void prorratear_gtqConResiduoIndivisible_desglosaExacto() {
        Producto mouse = mock(Producto.class);
        List<ProrrateadorDescuentoCalculator.LineaEntrada> entrada = List.of(
                new ProrrateadorDescuentoCalculator.LineaEntrada(
                        mouse, 3, new BigDecimal("100.00"), new BigDecimal("100.00"), true, null
                )
        );

        List<ProrrateadorDescuentoCalculator.LineaProrrateada> res = ProrrateadorDescuentoCalculator.prorratear(
                entrada,
                new BigDecimal("10.00"),
                m -> m.setScale(2, RoundingMode.HALF_UP),
                "Cupón DIEZ"
        );

        assertThat(res).hasSize(2);
        BigDecimal sumaSubtotales = BigDecimal.ZERO;
        int sumaCantidades = 0;
        for (ProrrateadorDescuentoCalculator.LineaProrrateada l : res) {
            assertThat(l.precioUnitarioFinal().multiply(BigDecimal.valueOf(l.cantidad())))
                    .isEqualByComparingTo(l.subtotalFinal());
            sumaSubtotales = sumaSubtotales.add(l.subtotalFinal());
            sumaCantidades += l.cantidad();
        }
        assertThat(sumaCantidades).isEqualTo(3);
        assertThat(sumaSubtotales).isEqualByComparingTo("290.00");
    }

    @Test
    @DisplayName("CLP (0 decimales): prorratea enteros estrictos sin generar decimales para Webpay Plus")
    void prorratear_clpEnteroSinDecimales_cuadraExacto() {
        Producto teclado = mock(Producto.class);
        List<ProrrateadorDescuentoCalculator.LineaEntrada> entrada = List.of(
                new ProrrateadorDescuentoCalculator.LineaEntrada(
                        teclado, 3, new BigDecimal("10000"), new BigDecimal("10000"), true, null
                )
        );

        List<ProrrateadorDescuentoCalculator.LineaProrrateada> res = ProrrateadorDescuentoCalculator.prorratear(
                entrada,
                new BigDecimal("1000"),
                m -> m.setScale(0, RoundingMode.HALF_UP),
                "Cupón MIL"
        );

        assertThat(res).hasSize(2);
        BigDecimal suma = BigDecimal.ZERO;
        for (ProrrateadorDescuentoCalculator.LineaProrrateada l : res) {
            assertThat(l.precioUnitarioFinal().scale()).isZero();
            assertThat(l.subtotalFinal().scale()).isZero();
            assertThat(l.precioUnitarioFinal().multiply(BigDecimal.valueOf(l.cantidad())))
                    .isEqualByComparingTo(l.subtotalFinal());
            suma = suma.add(l.subtotalFinal());
        }
        assertThat(suma).isEqualByComparingTo("29000");
    }

    @Test
    @DisplayName("Reparte proporcionalmente entre líneas elegibles e ignora las no elegibles")
    void prorratear_multiplesLineasConNoElegibles_reparteSoloEnElegibles() {
        Producto prodA = mock(Producto.class);
        Producto prodB = mock(Producto.class);
        Producto prodEnOferta = mock(Producto.class);

        List<ProrrateadorDescuentoCalculator.LineaEntrada> entrada = List.of(
                new ProrrateadorDescuentoCalculator.LineaEntrada(
                        prodA, 1, new BigDecimal("300.00"), new BigDecimal("300.00"), true, null),
                new ProrrateadorDescuentoCalculator.LineaEntrada(
                        prodB, 1, new BigDecimal("700.00"), new BigDecimal("700.00"), true, null),
                new ProrrateadorDescuentoCalculator.LineaEntrada(
                        prodEnOferta, 1, new BigDecimal("500.00"), new BigDecimal("400.00"), false, "Oferta 1A")
        );

        List<ProrrateadorDescuentoCalculator.LineaProrrateada> res = ProrrateadorDescuentoCalculator.prorratear(
                entrada,
                new BigDecimal("100.00"),
                m -> m.setScale(2, RoundingMode.HALF_UP),
                "Cupón 100"
        );

        assertThat(res).hasSize(3);
        assertThat(res.get(0).subtotalFinal()).isEqualByComparingTo("270.00");
        assertThat(res.get(1).subtotalFinal()).isEqualByComparingTo("630.00");
        assertThat(res.get(2).subtotalFinal()).isEqualByComparingTo("400.00");
        assertThat(res.get(2).etiquetaPromocion()).isEqualTo("Oferta 1A");
    }
}
