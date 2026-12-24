package com.jeplabs.ecommerce.domain.promocion;

import com.jeplabs.ecommerce.domain.producto.Producto;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.function.UnaryOperator;

/**
 * Distribuye descuentos globales (cupones, reglas automáticas de carrito o medio de pago)
 * proporcionalmente entre líneas elegibles y desglosa automáticamente líneas con residuo
 * indivisible (centavos en GTQ o pesos enteros en CLP), garantizando siempre:
 * {@code precioUnitarioFinal * cantidad == subtotalFinal} en el 100% de las filas.
 */
public final class ProrrateadorDescuentoCalculator {

    private ProrrateadorDescuentoCalculator() {
    }

    public record LineaEntrada(
            Producto producto,
            int cantidad,
            BigDecimal precioOriginalUnitario,
            BigDecimal precioActualUnitario,
            boolean elegible,
            String etiquetaActual
    ) {
        public BigDecimal subtotalActual() {
            return precioActualUnitario.multiply(BigDecimal.valueOf(cantidad));
        }
    }

    public record LineaProrrateada(
            Producto producto,
            int cantidad,
            BigDecimal precioOriginalUnitario,
            BigDecimal precioPreEtapaUnitario,
            BigDecimal precioUnitarioFinal,
            BigDecimal descuentoTotalUnitario,
            BigDecimal subtotalFinal,
            String etiquetaPromocion
    ) {}

    public static List<LineaProrrateada> prorratear(
            List<LineaEntrada> lineas,
            BigDecimal descuentoSolicitado,
            UnaryOperator<BigDecimal> normalizador,
            String etiquetaDescuento) {

        if (lineas == null || lineas.isEmpty()) {
            return List.of();
        }

        UnaryOperator<BigDecimal> norm = normalizador != null
                ? normalizador
                : m -> m == null ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP) : m.setScale(2, RoundingMode.HALF_UP);

        int escala = norm.apply(BigDecimal.ZERO).scale();
        BigDecimal unidadMinima = BigDecimal.ONE.movePointLeft(escala);
        BigDecimal cero = BigDecimal.ZERO.setScale(escala, RoundingMode.HALF_UP);

        if (descuentoSolicitado == null || descuentoSolicitado.compareTo(BigDecimal.ZERO) <= 0) {
            return lineas.stream()
                    .map(l -> crearSinNuevoDescuento(l, norm))
                    .toList();
        }

        List<Integer> indicesElegibles = new ArrayList<>();
        BigDecimal subtotalElegible = cero;
        BigDecimal maximoDescontable = cero;

        for (int i = 0; i < lineas.size(); i++) {
            LineaEntrada l = lineas.get(i);
            BigDecimal sub = norm.apply(l.subtotalActual());
            // Cada unidad debe quedar al menos en unidadMinima (Q0.01 o $1 CLP) para no facturar 0 o negativo
            BigDecimal minimoLinea = unidadMinima.multiply(BigDecimal.valueOf(l.cantidad()));
            BigDecimal capLinea = sub.subtract(minimoLinea);
            if (l.elegible() && capLinea.compareTo(BigDecimal.ZERO) > 0) {
                indicesElegibles.add(i);
                subtotalElegible = subtotalElegible.add(sub);
                maximoDescontable = maximoDescontable.add(capLinea);
            }
        }

        BigDecimal descuentoEfectivoTotal = norm.apply(descuentoSolicitado).min(maximoDescontable);
        if (indicesElegibles.isEmpty() || descuentoEfectivoTotal.compareTo(BigDecimal.ZERO) <= 0) {
            return lineas.stream()
                    .map(l -> crearSinNuevoDescuento(l, norm))
                    .toList();
        }

        BigDecimal[] descuentosPorLinea = new BigDecimal[lineas.size()];
        for (int i = 0; i < lineas.size(); i++) {
            descuentosPorLinea[i] = cero;
        }

        BigDecimal asignado = cero;
        for (int pos = 0; pos < indicesElegibles.size(); pos++) {
            int idx = indicesElegibles.get(pos);
            LineaEntrada l = lineas.get(idx);
            BigDecimal sub = norm.apply(l.subtotalActual());
            BigDecimal capLinea = sub.subtract(unidadMinima.multiply(BigDecimal.valueOf(l.cantidad())));

            BigDecimal desc;
            if (pos == indicesElegibles.size() - 1) {
                desc = descuentoEfectivoTotal.subtract(asignado);
            } else {
                desc = norm.apply(
                        descuentoEfectivoTotal.multiply(sub)
                                .divide(subtotalElegible, 6, RoundingMode.HALF_UP)
                );
            }
            desc = desc.max(cero).min(capLinea);
            descuentosPorLinea[idx] = desc;
            asignado = asignado.add(desc);
        }

        // Si la última línea alcanzó su tope máximo y quedó residuo, repartir hacia atrás en líneas con holgura
        BigDecimal faltante = descuentoEfectivoTotal.subtract(asignado);
        if (faltante.compareTo(BigDecimal.ZERO) > 0) {
            for (int pos = indicesElegibles.size() - 1; pos >= 0 && faltante.compareTo(BigDecimal.ZERO) > 0; pos--) {
                int idx = indicesElegibles.get(pos);
                LineaEntrada l = lineas.get(idx);
                BigDecimal sub = norm.apply(l.subtotalActual());
                BigDecimal capLinea = sub.subtract(unidadMinima.multiply(BigDecimal.valueOf(l.cantidad())));
                BigDecimal holgura = capLinea.subtract(descuentosPorLinea[idx]);
                if (holgura.compareTo(BigDecimal.ZERO) > 0) {
                    BigDecimal extra = faltante.min(holgura);
                    descuentosPorLinea[idx] = descuentosPorLinea[idx].add(extra);
                    faltante = faltante.subtract(extra);
                }
            }
        }

        List<LineaProrrateada> resultado = new ArrayList<>();
        for (int i = 0; i < lineas.size(); i++) {
            LineaEntrada l = lineas.get(i);
            BigDecimal descLinea = descuentosPorLinea[i];
            if (descLinea.compareTo(BigDecimal.ZERO) <= 0) {
                resultado.add(crearSinNuevoDescuento(l, norm));
            } else {
                String etiquetaCombinada = combinarEtiquetas(l.etiquetaActual(), etiquetaDescuento);
                resultado.addAll(desglosarLineaConDescuento(l, descLinea, escala, unidadMinima, norm, etiquetaCombinada));
            }
        }
        return resultado;
    }

    private static LineaProrrateada crearSinNuevoDescuento(
            LineaEntrada l,
            UnaryOperator<BigDecimal> norm) {
        BigDecimal orig = norm.apply(l.precioOriginalUnitario());
        BigDecimal actual = norm.apply(l.precioActualUnitario());
        BigDecimal descUnit = orig.subtract(actual).max(norm.apply(BigDecimal.ZERO));
        BigDecimal sub = actual.multiply(BigDecimal.valueOf(l.cantidad()));
        return new LineaProrrateada(
                l.producto(),
                l.cantidad(),
                orig,
                actual,
                actual,
                descUnit,
                sub,
                l.etiquetaActual()
        );
    }

    private static List<LineaProrrateada> desglosarLineaConDescuento(
            LineaEntrada l,
            BigDecimal descLinea,
            int escala,
            BigDecimal unidadMinima,
            UnaryOperator<BigDecimal> norm,
            String etiqueta) {

        BigDecimal orig = norm.apply(l.precioOriginalUnitario());
        BigDecimal pre = norm.apply(l.precioActualUnitario());
        BigDecimal subNeto = norm.apply(l.subtotalActual()).subtract(descLinea);
        int cant = l.cantidad();

        if (cant <= 1) {
            BigDecimal descUnit = orig.subtract(subNeto).max(norm.apply(BigDecimal.ZERO));
            return List.of(new LineaProrrateada(
                    l.producto(), 1, orig, pre, subNeto, descUnit, subNeto, etiqueta
            ));
        }

        BigDecimal precioUnitBase = subNeto.divide(BigDecimal.valueOf(cant), escala, RoundingMode.DOWN);
        BigDecimal sumaBase = precioUnitBase.multiply(BigDecimal.valueOf(cant));
        BigDecimal residuo = subNeto.subtract(sumaBase);
        int unidadesConIncremento = residuo.movePointRight(escala).intValueExact();

        if (unidadesConIncremento == 0) {
            BigDecimal descUnit = orig.subtract(precioUnitBase).max(norm.apply(BigDecimal.ZERO));
            return List.of(new LineaProrrateada(
                    l.producto(), cant, orig, pre, precioUnitBase, descUnit, subNeto, etiqueta
            ));
        }

        int unidadesBase = cant - unidadesConIncremento;
        BigDecimal precioUnitAjustado = precioUnitBase.add(unidadMinima);

        List<LineaProrrateada> filas = new ArrayList<>(2);
        if (unidadesBase > 0) {
            BigDecimal descUnitBase = orig.subtract(precioUnitBase).max(norm.apply(BigDecimal.ZERO));
            filas.add(new LineaProrrateada(
                    l.producto(),
                    unidadesBase,
                    orig,
                    pre,
                    precioUnitBase,
                    descUnitBase,
                    precioUnitBase.multiply(BigDecimal.valueOf(unidadesBase)),
                    etiqueta
            ));
        }
        BigDecimal descUnitAjustado = orig.subtract(precioUnitAjustado).max(norm.apply(BigDecimal.ZERO));
        filas.add(new LineaProrrateada(
                l.producto(),
                unidadesConIncremento,
                orig,
                pre,
                precioUnitAjustado,
                descUnitAjustado,
                precioUnitAjustado.multiply(BigDecimal.valueOf(unidadesConIncremento)),
                etiqueta
        ));
        return filas;
    }

    private static String combinarEtiquetas(String actual, String nueva) {
        if (nueva == null || nueva.isBlank()) {
            return actual;
        }
        if (actual == null || actual.isBlank()) {
            return nueva;
        }
        return actual + " + " + nueva;
    }
}
