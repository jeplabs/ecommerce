package com.jeplabs.ecommerce.domain.cupon;

import com.jeplabs.ecommerce.domain.categoria.Categoria;
import com.jeplabs.ecommerce.domain.categoria.CategoriaRepository;
import com.jeplabs.ecommerce.domain.orden.Orden;
import com.jeplabs.ecommerce.domain.orden.OrdenRepository;
import com.jeplabs.ecommerce.domain.pack.PackPromocionService;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.producto.ProductoRepository;
import com.jeplabs.ecommerce.domain.promocion.EstadoVigenciaPromocion;
import com.jeplabs.ecommerce.domain.promocion.ProrrateadorDescuentoCalculator;
import com.jeplabs.ecommerce.domain.usuario.Usuario;
import com.jeplabs.ecommerce.infra.config.MonedaConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Objects;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class CuponService {

    private static final BigDecimal CIEN = BigDecimal.valueOf(100);

    private final CuponRepository cuponRepositorio;
    private final CuponRedencionRepository redencionRepositorio;
    private final ProductoRepository productoRepositorio;
    private final CategoriaRepository categoriaRepositorio;
    private final OrdenRepository ordenRepositorio;
    private final CuponAttemptService attemptService;

    @Autowired(required = false)
    private MonedaConfig monedaConfig;

    public record ResultadoEnvioGratis4B(
            boolean aplica,
            boolean incluyeExpress,
            String motivo
    ) {
        public static ResultadoEnvioGratis4B noAplica() {
            return new ResultadoEnvioGratis4B(false, false, null);
        }
    }

    public record ResultadoEtapa3(
            List<ProrrateadorDescuentoCalculator.LineaProrrateada> lineas,
            DatosBeneficioCarritoAplicado beneficioAplicado,
            Cupon cuponARedimir,
            BigDecimal descuentoCarrito,
            boolean envioGratisPromocional,
            boolean incluyeEnvioExpress,
            String motivoEnvioGratis,
            boolean cuponManualDescartado,
            String avisoPromocion
    ) {}

    @Transactional(readOnly = true)
    public List<DatosRespuestaCupon> listarAdmin(EstadoVigenciaPromocion estado) {
        LocalDateTime ahora = ahoraActual();
        return cuponRepositorio.findAllByOrderByFechaInicioDescIdDesc().stream()
                .filter(c -> estado == null || c.obtenerEstadoVigencia(ahora) == estado)
                .map(c -> new DatosRespuestaCupon(c, ahora))
                .toList();
    }

    @Transactional(readOnly = true)
    public DatosRespuestaCupon buscarPorId(Long id) {
        return new DatosRespuestaCupon(buscarEntidad(id), ahoraActual());
    }

    @Transactional
    public DatosRespuestaCupon crear(DatosCrearCupon datos) {
        LocalDateTime ahora = ahoraActual();
        boolean esAuto = Boolean.TRUE.equals(datos.aplicacionAutomatica());
        String codigoNorm = esAuto ? null : Cupon.normalizarCodigo(datos.codigo());

        validarReglasNegocio(
                null,
                codigoNorm,
                esAuto,
                datos.tipoBeneficio(),
                datos.valor(),
                datos.moneda(),
                datos.montoMinimoCompra(),
                datos.montoMaximoDescuento(),
                datos.restringidoAUsuarios(),
                datos.emailsPermitidos(),
                datos.fechaInicio(),
                datos.fechaFin()
        );

        List<Producto> productos = obtenerProductos(sanitizarIds(datos.productoIds()));
        List<Categoria> categorias = obtenerCategoriasPodadas(sanitizarIds(datos.categoriaIds()));
        Set<String> emails = normalizarEmails(datos.emailsPermitidos());

        Cupon cupon = new Cupon(datos, productos, categorias, emails, ahora);
        Cupon guardado = cuponRepositorio.save(cupon);
        return new DatosRespuestaCupon(guardado, ahora);
    }

    @Transactional
    public DatosRespuestaCupon actualizar(Long id, DatosActualizarCupon datos) {
        LocalDateTime ahora = ahoraActual();
        Cupon cupon = buscarEntidad(id);
        boolean esAuto = Boolean.TRUE.equals(datos.aplicacionAutomatica());
        String codigoNorm = esAuto ? null : Cupon.normalizarCodigo(datos.codigo());

        validarReglasNegocio(
                id,
                codigoNorm,
                esAuto,
                datos.tipoBeneficio(),
                datos.valor(),
                datos.moneda(),
                datos.montoMinimoCompra(),
                datos.montoMaximoDescuento(),
                datos.restringidoAUsuarios(),
                datos.emailsPermitidos(),
                datos.fechaInicio(),
                datos.fechaFin()
        );

        List<Producto> productos = obtenerProductos(sanitizarIds(datos.productoIds()));
        List<Categoria> categorias = obtenerCategoriasPodadas(sanitizarIds(datos.categoriaIds()));
        Set<String> emails = normalizarEmails(datos.emailsPermitidos());

        cupon.actualizar(datos, productos, categorias, emails, ahora);
        return new DatosRespuestaCupon(cupon, ahora);
    }

    @Transactional
    public DatosRespuestaCupon toggleActivo(Long id) {
        LocalDateTime ahora = ahoraActual();
        Cupon cupon = buscarEntidad(id);
        cupon.toggleActivo(ahora);
        return new DatosRespuestaCupon(cupon, ahora);
    }

    @Transactional
    public void eliminar(Long id) {
        Cupon cupon = buscarEntidad(id);
        cuponRepositorio.delete(cupon);
    }

    @Transactional(readOnly = true)
    public Cupon buscarYValidarCuponParaCarrito(
            String codigoRaw,
            Usuario usuario,
            List<PackPromocionService.LineaResultadoEtapa2> lineasEtapa2) {
        String email = usuario != null ? usuario.getEmail() : null;
        if (attemptService != null) {
            attemptService.verificarPermitido(email);
        }

        String codigoNorm = Cupon.normalizarCodigo(codigoRaw);
        if (codigoNorm == null) {
            throw new IllegalArgumentException("El código del cupón es obligatorio");
        }

        Cupon cupon = cuponRepositorio.findByCodigoIgnoreCase(codigoNorm).orElse(null);
        if (cupon == null || cupon.isAplicacionAutomatica() || !cupon.isActivo()) {
            if (attemptService != null) {
                attemptService.registrarFallo(email);
            }
            throw new IllegalArgumentException("El código promocional '" + codigoNorm + "' no es válido o está inactivo");
        }

        String errorValidacion = validarElegibilidadCompleta(cupon, usuario, lineasEtapa2, ahoraActual());
        if (errorValidacion != null) {
            throw new IllegalArgumentException(errorValidacion);
        }

        if (attemptService != null) {
            attemptService.limpiar(email);
        }
        return cupon;
    }

    @Transactional(readOnly = true)
    public ResultadoEtapa3 evaluarEtapa3(
            Cupon cuponManualEnCarrito,
            Usuario usuario,
            List<PackPromocionService.LineaResultadoEtapa2> lineasEtapa2,
            boolean modoEstrictoCheckout) {
        LocalDateTime ahora = ahoraActual();
        BigDecimal cero = normalizarMonto(BigDecimal.ZERO);
        if (lineasEtapa2 == null || lineasEtapa2.isEmpty()) {
            return new ResultadoEtapa3(List.of(), null, null, cero, false, false, null, false, null);
        }

        boolean cuponDescartado = false;
        String aviso = null;
        EvaluacionCandidato seleccionada = null;

        if (cuponManualEnCarrito != null) {
            String motivoInvalido = validarElegibilidadCompleta(cuponManualEnCarrito, usuario, lineasEtapa2, ahora);
            if (motivoInvalido != null) {
                if (modoEstrictoCheckout) {
                    throw new IllegalArgumentException(motivoInvalido);
                }
                cuponDescartado = true;
                aviso = "El cupón " + cuponManualEnCarrito.getCodigo() + " ya no aplica: " + motivoInvalido;
            } else {
                seleccionada = calcularImpactoCupon(cuponManualEnCarrito, lineasEtapa2);
            }
        }

        // Si no hay cupón manual aplicable, evaluar reglas automáticas 3C / 4B (Primera compra, VIP o campaña)
        List<Cupon> automaticas = cuponRepositorio.findAutomaticasVigentes(ahora);
        if (seleccionada == null && automaticas != null && !automaticas.isEmpty()) {
            for (Cupon auto : automaticas) {
                if (auto.getTipoBeneficio() == TipoBeneficioCupon.ENVIO_GRATIS) {
                    continue; // las campañas 4B de envío gratis se evalúan abajo para poder coexistir
                }
                if (validarElegibilidadCompleta(auto, usuario, lineasEtapa2, ahora) == null) {
                    EvaluacionCandidato eval = calcularImpactoCupon(auto, lineasEtapa2);
                    if (eval.descuentoMonetario().compareTo(BigDecimal.ZERO) > 0
                            && (seleccionada == null
                            || eval.descuentoMonetario().compareTo(seleccionada.descuentoMonetario()) > 0)) {
                        seleccionada = eval;
                    }
                }
            }
        }

        List<ProrrateadorDescuentoCalculator.LineaProrrateada> lineasFinales;
        DatosBeneficioCarritoAplicado beneficioDto = null;
        Cupon cuponARedimir = null;
        BigDecimal descuentoCarrito = cero;
        boolean envioGratis = false;
        boolean incluyeExpress = false;
        String motivoEnvioGratis = null;

        if (seleccionada != null) {
            lineasFinales = seleccionada.lineasProrrateadas();
            cuponARedimir = seleccionada.cupon();
            descuentoCarrito = seleccionada.descuentoMonetario();
            if (cuponARedimir.getTipoBeneficio() == TipoBeneficioCupon.ENVIO_GRATIS) {
                envioGratis = true;
                incluyeExpress = cuponARedimir.isIncluyeEnvioExpress();
                motivoEnvioGratis = cuponARedimir.getCodigo() != null
                        ? "Cupón " + cuponARedimir.getCodigo()
                        : cuponARedimir.getNombre();
            }
            beneficioDto = new DatosBeneficioCarritoAplicado(
                    cuponARedimir.getId(),
                    cuponARedimir.getCodigo(),
                    cuponARedimir.getNombre(),
                    cuponARedimir.isAplicacionAutomatica(),
                    cuponARedimir.getTipoBeneficio(),
                    cuponARedimir.getValor(),
                    descuentoCarrito,
                    envioGratis,
                    incluyeExpress
            );
        } else {
            lineasFinales = convertirSinDescuentoEtapa3(lineasEtapa2);
        }

        // Evaluar campañas automáticas de Envío Gratis (4B), que sí pueden coexistir con descuentos de producto
        if (!envioGratis && automaticas != null && !automaticas.isEmpty()) {
            for (Cupon autoEnvio : automaticas) {
                if (autoEnvio.getTipoBeneficio() == TipoBeneficioCupon.ENVIO_GRATIS
                        && validarElegibilidadCompleta(autoEnvio, usuario, lineasEtapa2, ahora) == null) {
                    envioGratis = true;
                    incluyeExpress = autoEnvio.isIncluyeEnvioExpress();
                    motivoEnvioGratis = autoEnvio.getNombre();
                    if (beneficioDto == null) {
                        cuponARedimir = autoEnvio;
                        beneficioDto = new DatosBeneficioCarritoAplicado(
                                autoEnvio.getId(),
                                null,
                                autoEnvio.getNombre(),
                                true,
                                TipoBeneficioCupon.ENVIO_GRATIS,
                                null,
                                cero,
                                true,
                                incluyeExpress
                        );
                    }
                    break;
                }
            }
        }

        return new ResultadoEtapa3(
                lineasFinales,
                beneficioDto,
                cuponARedimir,
                descuentoCarrito,
                envioGratis,
                incluyeExpress,
                motivoEnvioGratis,
                cuponDescartado,
                aviso
        );
    }

    @Transactional(readOnly = true)
    public ResultadoEnvioGratis4B evaluarCampanaEnvioGratisGlobalPorSubtotal(BigDecimal subtotal) {
        LocalDateTime ahora = ahoraActual();
        String monedaActiva = obtenerCodigoMoneda();
        List<Cupon> automaticas = cuponRepositorio.findAutomaticasVigentes(ahora);
        if (automaticas == null || automaticas.isEmpty()) {
            return ResultadoEnvioGratis4B.noAplica();
        }
        BigDecimal sub = subtotal != null ? normalizarMonto(subtotal) : normalizarMonto(BigDecimal.ZERO);
        for (Cupon c : automaticas) {
            if (c.getTipoBeneficio() != TipoBeneficioCupon.ENVIO_GRATIS
                    || !c.estaVigente(ahora)
                    || !c.esCompatibleConMoneda(monedaActiva)
                    || c.isSoloPrimeraCompra()
                    || c.isRestringidoAUsuarios()
                    || c.tieneAlcanceEspecifico()
                    || !c.tieneCuposGlobalesDisponibles()) {
                continue;
            }
            if (c.getMontoMinimoCompra() != null
                    && sub.compareTo(normalizarMonto(c.getMontoMinimoCompra())) < 0) {
                continue;
            }
            return new ResultadoEnvioGratis4B(true, c.isIncluyeEnvioExpress(), c.getNombre());
        }
        return ResultadoEnvioGratis4B.noAplica();
    }

    @Transactional
    public void registrarRedencionEnOrden(
            Cupon cupon,
            Usuario usuario,
            Orden orden,
            BigDecimal montoDescuento) {
        if (cupon == null || usuario == null || orden == null) {
            return;
        }
        int filas = cuponRepositorio.incrementarUsoAtomico(cupon.getId());
        if (filas == 0) {
            throw new IllegalArgumentException("El cupón o promoción ha alcanzado su límite máximo de usos");
        }
        CuponRedencion redencion = new CuponRedencion(
                cupon, usuario, orden, normalizarMonto(montoDescuento), ahoraActual());
        redencionRepositorio.save(redencion);
    }

    @Transactional
    public void liberarRedencionesPorOrden(Long ordenId) {
        if (ordenId == null) {
            return;
        }
        List<CuponRedencion> activas = redencionRepositorio.findAllByOrdenIdAndEstado(
                ordenId, EstadoRedencionCupon.APLICADO);
        if (activas == null || activas.isEmpty()) {
            return;
        }
        LocalDateTime ahora = ahoraActual();
        for (CuponRedencion redencion : activas) {
            redencion.liberar(ahora);
            cuponRepositorio.decrementarUsoAtomico(redencion.getCupon().getId());
        }
        redencionRepositorio.saveAll(activas);
    }

    private record EvaluacionCandidato(
            Cupon cupon,
            BigDecimal descuentoMonetario,
            List<ProrrateadorDescuentoCalculator.LineaProrrateada> lineasProrrateadas
    ) {}

    private EvaluacionCandidato calcularImpactoCupon(
            Cupon cupon,
            List<PackPromocionService.LineaResultadoEtapa2> lineasEtapa2) {
        BigDecimal cero = normalizarMonto(BigDecimal.ZERO);
        if (cupon.getTipoBeneficio() == TipoBeneficioCupon.ENVIO_GRATIS) {
            return new EvaluacionCandidato(cupon, cero, convertirSinDescuentoEtapa3(lineasEtapa2));
        }

        Set<Long> prodsAlcance = extraerProductoIds(cupon);
        Set<Long> catsAlcance = extraerCategoriasExpandidasIds(cupon);
        boolean tieneFiltroAlcance = !prodsAlcance.isEmpty() || !catsAlcance.isEmpty();

        List<ProrrateadorDescuentoCalculator.LineaEntrada> entradas = new ArrayList<>();
        BigDecimal subtotalElegible = cero;

        for (PackPromocionService.LineaResultadoEtapa2 l : lineasEtapa2) {
            boolean coincideAlcance = !tieneFiltroAlcance || perteneceAlAlcance(l.producto(), prodsAlcance, catsAlcance);
            boolean permitidoPorOferta = cupon.isAplicaSobreOfertas() || !l.tieneOfertaOPack();
            boolean elegible = coincideAlcance && permitidoPorOferta;
            BigDecimal subLinea = normalizarMonto(l.precioEfectivoUnitario()).multiply(BigDecimal.valueOf(l.cantidad()));
            if (elegible) {
                subtotalElegible = subtotalElegible.add(subLinea);
            }
            entradas.add(new ProrrateadorDescuentoCalculator.LineaEntrada(
                    l.producto(),
                    l.cantidad(),
                    l.precioOriginalUnitario(),
                    l.precioEfectivoUnitario(),
                    elegible,
                    l.etiquetaPromocion()
            ));
        }

        BigDecimal descuentoDeseado;
        if (cupon.getTipoBeneficio() == TipoBeneficioCupon.PORCENTAJE) {
            descuentoDeseado = normalizarMonto(
                    subtotalElegible.multiply(cupon.getValor())
                            .divide(CIEN, 6, RoundingMode.HALF_UP)
            );
            if (cupon.getMontoMaximoDescuento() != null) {
                descuentoDeseado = descuentoDeseado.min(normalizarMonto(cupon.getMontoMaximoDescuento()));
            }
        } else {
            descuentoDeseado = normalizarMonto(cupon.getValor());
        }

        String etiqueta = cupon.getCodigo() != null ? "Cupón " + cupon.getCodigo() : cupon.getNombre();
        List<ProrrateadorDescuentoCalculator.LineaProrrateada> prorrateadas =
                ProrrateadorDescuentoCalculator.prorratear(
                        entradas, descuentoDeseado, this::normalizarMonto, etiqueta);

        BigDecimal subAntes = entradas.stream()
                .map(e -> normalizarMonto(e.subtotalActual()))
                .reduce(cero, BigDecimal::add);
        BigDecimal subDespues = prorrateadas.stream()
                .map(ProrrateadorDescuentoCalculator.LineaProrrateada::subtotalFinal)
                .reduce(cero, BigDecimal::add);

        return new EvaluacionCandidato(cupon, subAntes.subtract(subDespues).max(cero), prorrateadas);
    }

    private String validarElegibilidadCompleta(
            Cupon cupon,
            Usuario usuario,
            List<PackPromocionService.LineaResultadoEtapa2> lineasEtapa2,
            LocalDateTime ahora) {
        if (!cupon.isActivo()) {
            return "El cupón no está activo";
        }
        if (ahora.isBefore(cupon.getFechaInicio())) {
            return "El cupón aún no ha iniciado su vigencia";
        }
        if (ahora.isAfter(cupon.getFechaFin())) {
            return "El cupón ha expirado";
        }
        if (!cupon.esCompatibleConMoneda(obtenerCodigoMoneda())) {
            return "El cupón no es válido para la moneda activa";
        }
        if (!cupon.tieneCuposGlobalesDisponibles()) {
            return "El cupón ha agotado su límite máximo de usos";
        }
        if (usuario == null) {
            return "Debes iniciar sesión para aplicar este beneficio";
        }
        if (!cupon.esEmailPermitido(usuario.getEmail())) {
            return "Este beneficio no está habilitado para tu cuenta";
        }
        if (cupon.isSoloPrimeraCompra() && ordenRepositorio.tieneOrdenesEfectivasOPendientes(usuario.getId())) {
            return "Este beneficio es exclusivo para tu primera compra";
        }
        if (cupon.getMaxUsosPorUsuario() != null && usuario.getId() != null && cupon.getId() != null) {
            long usosUsuario = redencionRepositorio.countByCuponIdAndUsuarioIdAndEstado(
                    cupon.getId(), usuario.getId(), EstadoRedencionCupon.APLICADO);
            if (usosUsuario >= cupon.getMaxUsosPorUsuario()) {
                return "Ya utilizaste este cupón el máximo de veces permitido";
            }
        }
        if (lineasEtapa2 == null || lineasEtapa2.isEmpty()) {
            return "El carrito está vacío";
        }

        Set<Long> prodsAlcance = extraerProductoIds(cupon);
        Set<Long> catsAlcance = extraerCategoriasExpandidasIds(cupon);
        boolean tieneFiltroAlcance = !prodsAlcance.isEmpty() || !catsAlcance.isEmpty();

        BigDecimal cero = normalizarMonto(BigDecimal.ZERO);
        BigDecimal subtotalAlcance = cero;
        BigDecimal subtotalElegibleDescuento = cero;
        boolean algunProductoCoincideAlcance = false;

        for (PackPromocionService.LineaResultadoEtapa2 l : lineasEtapa2) {
            boolean coincideAlcance = !tieneFiltroAlcance || perteneceAlAlcance(l.producto(), prodsAlcance, catsAlcance);
            if (coincideAlcance) {
                algunProductoCoincideAlcance = true;
                BigDecimal subLinea = normalizarMonto(l.precioEfectivoUnitario())
                        .multiply(BigDecimal.valueOf(l.cantidad()));
                subtotalAlcance = subtotalAlcance.add(subLinea);
                if (cupon.isAplicaSobreOfertas() || !l.tieneOfertaOPack()) {
                    subtotalElegibleDescuento = subtotalElegibleDescuento.add(subLinea);
                }
            }
        }

        if (!algunProductoCoincideAlcance) {
            return "Tu carrito no incluye productos aplicables para este cupón";
        }

        if (cupon.getTipoBeneficio() != TipoBeneficioCupon.ENVIO_GRATIS
                && subtotalElegibleDescuento.compareTo(BigDecimal.ZERO) <= 0) {
            return "Este cupón no es acumulable con productos que ya tienen promoción o pack activo";
        }

        BigDecimal baseParaMinimo = cupon.getTipoBeneficio() == TipoBeneficioCupon.ENVIO_GRATIS
                ? subtotalAlcance
                : subtotalElegibleDescuento;

        if (cupon.getMontoMinimoCompra() != null) {
            BigDecimal minimo = normalizarMonto(cupon.getMontoMinimoCompra());
            if (baseParaMinimo.compareTo(minimo) < 0) {
                return "Se requiere una compra mínima elegible de " + minimo.toPlainString();
            }
        }

        return null;
    }

    private List<ProrrateadorDescuentoCalculator.LineaProrrateada> convertirSinDescuentoEtapa3(
            List<PackPromocionService.LineaResultadoEtapa2> lineas) {
        List<ProrrateadorDescuentoCalculator.LineaEntrada> entradas = lineas.stream()
                .map(l -> new ProrrateadorDescuentoCalculator.LineaEntrada(
                        l.producto(),
                        l.cantidad(),
                        l.precioOriginalUnitario(),
                        l.precioEfectivoUnitario(),
                        false,
                        l.etiquetaPromocion()
                ))
                .toList();
        return ProrrateadorDescuentoCalculator.prorratear(entradas, BigDecimal.ZERO, this::normalizarMonto, null);
    }

    private void validarReglasNegocio(
            Long idExistente,
            String codigoNorm,
            boolean esAuto,
            TipoBeneficioCupon tipo,
            BigDecimal valor,
            String moneda,
            BigDecimal montoMinimoCompra,
            BigDecimal montoMaximoDescuento,
            Boolean restringidoAUsuarios,
            List<String> emails,
            LocalDateTime inicio,
            LocalDateTime fin) {
        if (inicio == null || fin == null || !fin.isAfter(inicio)) {
            throw new IllegalArgumentException("La fecha de fin debe ser posterior a la fecha de inicio");
        }
        if (!esAuto) {
            if (codigoNorm == null || codigoNorm.isBlank()) {
                throw new IllegalArgumentException("El código del cupón es obligatorio cuando no es de aplicación automática");
            }
            boolean duplicado = idExistente == null
                    ? cuponRepositorio.existsByCodigoIgnoreCase(codigoNorm)
                    : cuponRepositorio.existsByCodigoIgnoreCaseAndIdNot(codigoNorm, idExistente);
            if (duplicado) {
                throw new IllegalArgumentException("Ya existe un cupón registrado con el código: " + codigoNorm);
            }
        }
        if (tipo != TipoBeneficioCupon.ENVIO_GRATIS) {
            if (valor == null || valor.compareTo(BigDecimal.ZERO) <= 0) {
                throw new IllegalArgumentException("El valor del descuento debe ser mayor a 0");
            }
            if (tipo == TipoBeneficioCupon.PORCENTAJE && valor.compareTo(CIEN) >= 0) {
                throw new IllegalArgumentException("El porcentaje de descuento del cupón debe ser menor a 100");
            }
        }
        boolean requiereMoneda = tipo == TipoBeneficioCupon.MONTO_FIJO
                || montoMinimoCompra != null
                || montoMaximoDescuento != null;
        if (requiereMoneda && (moneda == null || moneda.isBlank())) {
            throw new IllegalArgumentException("La moneda es obligatoria cuando se definen montos fijos, mínimos o topes");
        }
        if (Boolean.TRUE.equals(restringidoAUsuarios) && normalizarEmails(emails).isEmpty()) {
            throw new IllegalArgumentException("Debe indicar al menos un email permitido cuando el cupón está restringido a usuarios");
        }
    }

    private Set<Long> extraerProductoIds(Cupon cupon) {
        Set<Long> ids = new HashSet<>();
        if (cupon.getProductos() != null) {
            for (Producto p : cupon.getProductos()) {
                if (p != null && p.getId() != null) {
                    ids.add(p.getId());
                }
            }
        }
        return ids;
    }

    private Set<Long> extraerCategoriasExpandidasIds(Cupon cupon) {
        Set<Long> ids = new HashSet<>();
        if (cupon.getCategorias() != null) {
            for (Categoria c : cupon.getCategorias()) {
                recolectarSubcategorias(c, ids);
            }
        }
        return ids;
    }

    private static void recolectarSubcategorias(Categoria cat, Set<Long> visitados) {
        if (cat == null || cat.getId() == null || !visitados.add(cat.getId())) {
            return;
        }
        if (cat.getSubcategorias() != null) {
            for (Categoria sub : cat.getSubcategorias()) {
                recolectarSubcategorias(sub, visitados);
            }
        }
    }

    private static boolean perteneceAlAlcance(Producto prod, Set<Long> prodsIds, Set<Long> catsIds) {
        if (prod == null) {
            return false;
        }
        if (prod.getId() != null && prodsIds.contains(prod.getId())) {
            return true;
        }
        if (!catsIds.isEmpty() && prod.getCategorias() != null) {
            for (Categoria c : prod.getCategorias()) {
                if (c != null && c.getId() != null && catsIds.contains(c.getId())) {
                    return true;
                }
            }
        }
        return false;
    }

    private List<Long> sanitizarIds(List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        return ids.stream().filter(Objects::nonNull).distinct().toList();
    }

    private Set<String> normalizarEmails(List<String> emails) {
        if (emails == null || emails.isEmpty()) {
            return Set.of();
        }
        Set<String> norm = new HashSet<>();
        for (String e : emails) {
            if (e != null && !e.isBlank()) {
                norm.add(e.trim().toLowerCase(Locale.ROOT));
            }
        }
        return norm;
    }

    private List<Producto> obtenerProductos(List<Long> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        List<Producto> productos = productoRepositorio.findAllById(ids);
        if (productos.size() != ids.size()) {
            throw new IllegalArgumentException("Uno o más productos indicados no existen");
        }
        return productos;
    }

    private List<Categoria> obtenerCategoriasPodadas(List<Long> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        List<Categoria> categorias = categoriaRepositorio.findAllById(ids);
        if (categorias.size() != ids.size()) {
            throw new IllegalArgumentException("Una o más categorías indicadas no existen");
        }
        if (categorias.size() <= 1) {
            return categorias;
        }
        Set<Long> seleccionados = new HashSet<>(ids);
        return categorias.stream()
                .filter(cat -> !tieneAncestroEn(cat, seleccionados))
                .toList();
    }

    private boolean tieneAncestroEn(Categoria cat, Set<Long> seleccionados) {
        Set<Long> visitados = new HashSet<>();
        if (cat.getId() != null) {
            visitados.add(cat.getId());
        }
        Categoria cursor = cat.getParent();
        while (cursor != null) {
            Long pid = cursor.getId();
            if (pid == null || !visitados.add(pid)) {
                break;
            }
            if (seleccionados.contains(pid)) {
                return true;
            }
            cursor = cursor.getParent();
        }
        return false;
    }

    private Cupon buscarEntidad(Long id) {
        return cuponRepositorio.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Cupón no encontrado con ID: " + id));
    }

    private String obtenerCodigoMoneda() {
        return monedaConfig != null ? monedaConfig.getCodigo() : null;
    }

    private LocalDateTime ahoraActual() {
        if (monedaConfig != null) {
            LocalDateTime ahoraPais = monedaConfig.ahoraPais();
            if (ahoraPais != null) {
                return ahoraPais;
            }
        }
        return LocalDateTime.now();
    }

    private BigDecimal normalizarMonto(BigDecimal monto) {
        if (monto == null) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        if (monedaConfig != null) {
            BigDecimal norm = monedaConfig.normalizarMonto(monto);
            if (norm != null) {
                return norm;
            }
        }
        return monto.setScale(2, RoundingMode.HALF_UP);
    }
}
