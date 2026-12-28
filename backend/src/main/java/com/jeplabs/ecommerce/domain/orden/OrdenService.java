package com.jeplabs.ecommerce.domain.orden;

import com.jeplabs.ecommerce.domain.banco.CuentaBancariaRepository;
import com.jeplabs.ecommerce.domain.banco.DatosRespuestaCuentaBancaria;
import com.jeplabs.ecommerce.domain.carrito.*;
import com.jeplabs.ecommerce.domain.cupon.Cupon;
import com.jeplabs.ecommerce.domain.cupon.CuponService;
import com.jeplabs.ecommerce.domain.direccion.Direccion;
import com.jeplabs.ecommerce.domain.direccion.DireccionRepository;
import com.jeplabs.ecommerce.domain.envio.EnvioCalculator;
import com.jeplabs.ecommerce.domain.envio.ServicioEnvio;
import com.jeplabs.ecommerce.domain.envio.ServicioEnvioRepository;
import com.jeplabs.ecommerce.domain.pago.MetodoPago;
import com.jeplabs.ecommerce.domain.pago.MetodoPagoService;
import com.jeplabs.ecommerce.domain.pago.PromocionMedioPagoService;
import com.jeplabs.ecommerce.domain.pago.TipoMetodoPago;
import com.jeplabs.ecommerce.domain.pago.qpaypro.EstadoQPayPro;
import com.jeplabs.ecommerce.domain.pago.qpaypro.QPayProTransaccion;
import com.jeplabs.ecommerce.domain.pago.qpaypro.QPayProTransaccionRepository;
import com.jeplabs.ecommerce.domain.producto.PrecioHistorial;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.producto.ProductoRepository;
import com.jeplabs.ecommerce.domain.promocion.PromocionService;
import com.jeplabs.ecommerce.domain.promocion.ProrrateadorDescuentoCalculator;
import com.jeplabs.ecommerce.domain.sucursal.Sucursal;
import com.jeplabs.ecommerce.domain.sucursal.SucursalRepository;
import com.jeplabs.ecommerce.domain.usuario.Usuario;
import com.jeplabs.ecommerce.domain.usuario.UsuarioRepository;
import com.jeplabs.ecommerce.domain.usuario.Rol; // ← Importado
import com.jeplabs.ecommerce.infra.config.MonedaConfig;
import com.jeplabs.ecommerce.infra.email.EmailService;
import com.jeplabs.ecommerce.infra.exceptions.CarritoExpiradoException;
import com.jeplabs.ecommerce.infra.exceptions.CarritoNoEncontradoException;
import com.jeplabs.ecommerce.infra.exceptions.CarritoVacioException;
import com.jeplabs.ecommerce.infra.exceptions.OrdenNoEncontradaException;
import com.jeplabs.ecommerce.infra.exceptions.ProductoNoDisponibleException;
import com.jeplabs.ecommerce.infra.exceptions.StockInsuficienteException;
import com.jeplabs.ecommerce.infra.storage.ArchivoValidator;
import com.jeplabs.ecommerce.infra.storage.StorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile; // ← Importado

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class OrdenService {

    private final OrdenRepository ordenRepositorio;
    private final OrdenItemRepository itemRepositorio;
    private final CarritoRepository carritoRepositorio;
    private final CarritoItemRepository carritoItemRepositorio;
    private final ProductoRepository productoRepositorio;
    private final DireccionRepository direccionRepositorio;
    private final SucursalRepository sucursalRepositorio;
    private final UsuarioRepository usuarioRepositorio;
    private final IvaCalculator ivaCalculator;
    private final EmailService emailService;
    private final ServicioEnvioRepository servicioEnvioRepositorio;
    private final EnvioCalculator envioCalculator;
    private final CuentaBancariaRepository cuentaBancariaRepositorio;
    private final StorageService storageService;
    private final ArchivoValidator archivoValidator;
    private final MetodoPagoService metodoPagoService;
    private final QPayProTransaccionRepository qpayproTransaccionRepositorio;

    @Autowired(required = false)
    private MonedaConfig monedaConfig;

    @Autowired(required = false)
    private PromocionService promocionService;

    @Autowired(required = false)
    private MotorPromocionesCarritoService motorPromociones;

    @Autowired(required = false)
    private CuponService cuponService;

    @Autowired(required = false)
    private PromocionMedioPagoService promocionMedioPagoService;

    private PromocionService.ContextoPromocionesVigentes obtenerContextoPromociones() {
        if (promocionService == null) {
            return PromocionService.ContextoPromocionesVigentes.vacio();
        }
        PromocionService.ContextoPromocionesVigentes ctx = promocionService.prepararContextoVigentes();
        return ctx != null ? ctx : PromocionService.ContextoPromocionesVigentes.vacio();
    }

    private BigDecimal resolverPrecioUnitarioVigente(
            Producto producto,
            CarritoItem carritoItem,
            PromocionService.ContextoPromocionesVigentes contextoPromo) {
        if (producto.getPrecios() != null) {
            BigDecimal precioNormal = producto.getPrecios().stream()
                    .filter(p -> p.getFechaFin() == null)
                    .findFirst()
                    .map(PrecioHistorial::getPrecioVenta)
                    .orElse(null);
            if (precioNormal != null) {
                return normalizarMonto(contextoPromo.obtenerPrecioEfectivo(producto, precioNormal));
            }
        }
        return normalizarMonto(carritoItem.getPrecioUnitario());
    }

    private BigDecimal normalizarMonto(BigDecimal monto) {
        if (monto == null) {
            return BigDecimal.ZERO;
        }
        return monedaConfig != null ? monedaConfig.normalizarMonto(monto) : monto;
    }

    // Cliente lista sus propias órdenes
    public Page<DatosRespuestaOrden> listarMisOrdenes(String email, Pageable pageable) {
        Usuario usuario = buscarUsuario(email);
        return ordenRepositorio
                .findByUsuarioIdOrderByCreadoAtDesc(usuario.getId(), pageable)
                .map(DatosRespuestaOrden::new);
    }

    // Cliente ve el detalle de una orden propia
    public DatosRespuestaOrden buscarMiOrden(String email, Long ordenId) {
        Usuario usuario = buscarUsuario(email);
        return new DatosRespuestaOrden(
                ordenRepositorio.findByIdAndUsuarioId(ordenId, usuario.getId())
                        .orElseThrow(() -> new OrdenNoEncontradaException(ordenId))
        );
    }

    // Admin lista todas las órdenes
    public Page<DatosRespuestaOrden> listarTodas(EstadoOrden estado, Pageable pageable) {
        return ordenRepositorio.buscarTodas(estado, pageable)
                .map(DatosRespuestaOrden::new);
    }

    // Admin ve cualquier orden
    public DatosRespuestaOrden buscarPorId(Long ordenId) {
        return new DatosRespuestaOrden(
                ordenRepositorio.findById(ordenId)
                        .orElseThrow(() -> new OrdenNoEncontradaException(ordenId))
        );
    }

    @Transactional
    public DatosRespuestaOrden crear(String email, DatosCrearOrden datos) {
        Usuario usuario = buscarUsuario(email);

        // Verificar que tiene carrito activo con items
        Carrito carrito = carritoRepositorio
                .findByUsuarioIdAndEstado(usuario.getId(), EstadoCarrito.ACTIVO)
                .orElseThrow(CarritoNoEncontradoException::new);

        if (carrito.estaExpirado()) {
            throw new CarritoExpiradoException();
        }

        if (carrito.getItems().isEmpty()) {
            throw new CarritoVacioException();
        }

        // Buscar servicio de envío
        ServicioEnvio servicioEnvio = servicioEnvioRepositorio
                .findById(datos.servicioEnvioId())
                .orElseThrow(() -> new IllegalArgumentException("Servicio de envío no encontrado"));

        if (!servicioEnvio.isActivo()) {
            throw new IllegalArgumentException("El servicio de envío seleccionado no está disponible");
        }

        // Validar que express no se use con contra entrega
        servicioEnvio.validarDisponibilidad(datos.formaPagoEnvio());

        // Resolver ubicación según sea retiro en tienda o envío a domicilio
        Direccion direccion = null;
        Sucursal sucursal = null;

        if (servicioEnvio.esRetiroEnTienda()) {
            if (datos.sucursalId() == null) {
                throw new IllegalArgumentException("La sucursal de retiro es obligatoria");
            }
            sucursal = sucursalRepositorio
                    .findById(datos.sucursalId())
                    .orElseThrow(() -> new IllegalArgumentException("Sucursal no encontrada"));
            if (!sucursal.isActivo()) {
                throw new IllegalArgumentException("La sucursal seleccionada no está disponible");
            }
        } else {
            if (datos.direccionId() == null) {
                throw new IllegalArgumentException("La dirección de envío es obligatoria");
            }
            direccion = direccionRepositorio
                    .findByIdAndUsuarioId(datos.direccionId(), usuario.getId())
                    .orElseThrow(() -> new IllegalArgumentException("Dirección no encontrada"));
            if (!direccion.isActivo()) {
                throw new IllegalArgumentException("La dirección seleccionada no está disponible");
            }
        }

        MetodoPago metodoPago = metodoPagoService.buscarPorCodigo(datos.metodoPagoCodigo());

        if (!metodoPago.isActivo()) {
            throw new IllegalArgumentException(
                    "El método de pago seleccionado no está disponible");
        }

        try {
            List<OrdenItem> ordenItems = new ArrayList<>();
            BigDecimal subtotal = BigDecimal.ZERO;

            // Se calcula costo inicial provisional y se mapea completo el constructor incluyendo metodoPago
            BigDecimal costoEnvio = envioCalculator.calcularCostoEnvio(subtotal, servicioEnvio, datos.formaPagoEnvio());
            Orden orden;

            if (motorPromociones != null) {
                java.util.Map<Long, Producto> productosFrescos = new java.util.LinkedHashMap<>();
                for (CarritoItem carritoItem : carrito.getItems()) {
                    Producto producto = productoRepositorio
                            .findById(carritoItem.getProducto().getId())
                            .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado"));

                    if (!producto.getEstado().esComprable()) {
                        throw new ProductoNoDisponibleException(producto.getNombre());
                    }

                    if (producto.getStock() < carritoItem.getCantidad()) {
                        throw new StockInsuficienteException(producto.getNombre(), producto.getStock());
                    }
                    productosFrescos.put(producto.getId(), producto);
                }

                // Evaluar pipeline ANTES de persistir la Orden para evitar que el auto-flush de Hibernate
                // inserte una orden PENDIENTE y falsee la validación de soloPrimeraCompra (3C).
                MotorPromocionesCarritoService.ResultadoPipeline pipeline =
                        motorPromociones.evaluarPipeline(
                                carrito, usuario, datos.metodoPagoCodigo(), true, false);

                orden = instanciarOrdenInicial(usuario, direccion, sucursal, servicioEnvio, datos);
                ordenRepositorio.save(orden);

                for (CarritoItem carritoItem : carrito.getItems()) {
                    Producto producto = productosFrescos.get(carritoItem.getProducto().getId());
                    producto.descontarStock(carritoItem.getCantidad());
                    productoRepositorio.save(producto);
                }

                for (ProrrateadorDescuentoCalculator.LineaProrrateada lp : pipeline.lineasFinales()) {
                    Producto producto = productosFrescos.getOrDefault(lp.producto().getId(), lp.producto());
                    BigDecimal precioUnitario = normalizarMonto(lp.precioUnitarioFinal());
                    BigDecimal precioBase     = normalizarMonto(ivaCalculator.extraerPrecioBase(precioUnitario));
                    BigDecimal ivaUnitario    = normalizarMonto(ivaCalculator.extraerIva(precioUnitario));

                    OrdenItem ordenItem = new OrdenItem(
                            orden,
                            producto,
                            lp.cantidad(),
                            normalizarMonto(lp.precioOriginalUnitario()),
                            normalizarMonto(lp.precioPreEtapaUnitario()),
                            normalizarMonto(lp.descuentoTotalUnitario()),
                            lp.etiquetaPromocion(),
                            precioUnitario,
                            precioBase,
                            ivaUnitario
                    );
                    ordenItems.add(ordenItem);
                    subtotal = subtotal.add(ordenItem.getSubtotal());
                }

                subtotal = normalizarMonto(subtotal);
                costoEnvio = normalizarMonto(envioCalculator.calcularCostoEnvio(
                        subtotal,
                        servicioEnvio,
                        datos.formaPagoEnvio(),
                        pipeline.envioGratisPromocional(),
                        pipeline.incluyeEnvioExpress()
                ));
                BigDecimal ivaProductos = normalizarMonto(ivaCalculator.calcularIvaTotal(subtotal));
                BigDecimal ivaEnvio     = normalizarMonto(ivaCalculator.extraerIva(costoEnvio));
                BigDecimal ivaTotal     = normalizarMonto(ivaProductos.add(ivaEnvio));

                Cupon cuponAplicado = pipeline.cuponARedimir();
                String codigoCuponSnapshot = cuponAplicado != null
                        ? (cuponAplicado.getCodigo() != null ? cuponAplicado.getCodigo() : cuponAplicado.getNombre())
                        : null;

                if (cuponAplicado != null && cuponService != null) {
                    cuponService.registrarRedencionEnOrden(
                            cuponAplicado, usuario, orden, pipeline.descuentoCupon());
                }

                orden.registrarResumenPromociones(
                        cuponAplicado,
                        codigoCuponSnapshot,
                        normalizarMonto(pipeline.descuentoCupon()),
                        normalizarMonto(pipeline.descuentoMedioPago()),
                        pipeline.promocionPagoNombre(),
                        pipeline.envioGratisPromocional()
                );
                orden.actualizarTotales(subtotal, ivaTotal, costoEnvio);
            } else {
                orden = instanciarOrdenInicial(usuario, direccion, sucursal, servicioEnvio, datos);
                ordenRepositorio.save(orden);

                PromocionService.ContextoPromocionesVigentes contextoPromo = obtenerContextoPromociones();

                for (CarritoItem carritoItem : carrito.getItems()) {
                    Producto producto = productoRepositorio
                            .findById(carritoItem.getProducto().getId())
                            .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado"));

                    if (!producto.getEstado().esComprable()) {
                        throw new ProductoNoDisponibleException(producto.getNombre());
                    }

                    if (producto.getStock() < carritoItem.getCantidad()) {
                        throw new StockInsuficienteException(producto.getNombre(), producto.getStock());
                    }

                    BigDecimal precioUnitario = resolverPrecioUnitarioVigente(producto, carritoItem, contextoPromo);
                    BigDecimal precioBase     = normalizarMonto(ivaCalculator.extraerPrecioBase(precioUnitario));
                    BigDecimal ivaUnitario    = normalizarMonto(ivaCalculator.extraerIva(precioUnitario));

                    OrdenItem ordenItem = new OrdenItem(
                            orden, producto, carritoItem.getCantidad(),
                            precioUnitario, precioBase, ivaUnitario
                    );
                    ordenItems.add(ordenItem);

                    producto.descontarStock(carritoItem.getCantidad());
                    productoRepositorio.save(producto);

                    subtotal = subtotal.add(ordenItem.getSubtotal());
                }

                // Recalcular costo de envío con subtotal real y desglosar IVA
                subtotal = normalizarMonto(subtotal);
                costoEnvio = normalizarMonto(envioCalculator.calcularCostoEnvio(subtotal, servicioEnvio, datos.formaPagoEnvio()));
                BigDecimal ivaProductos = normalizarMonto(ivaCalculator.calcularIvaTotal(subtotal));
                BigDecimal ivaEnvio     = normalizarMonto(ivaCalculator.extraerIva(costoEnvio));
                BigDecimal ivaTotal     = normalizarMonto(ivaProductos.add(ivaEnvio));

                // Actualizar totales de la orden de forma definitiva
                orden.actualizarTotales(subtotal, ivaTotal, costoEnvio);
            }

            itemRepositorio.saveAll(ordenItems);
            orden.getItems().addAll(ordenItems);

            // Marcar carrito como convertido y vaciarlo
            carritoItemRepositorio.deleteAll(carrito.getItems());
            carrito.getItems().clear();
            carrito.marcarComoConvertido();

            // Lógica de notificaciones unificada después de calcular los montos reales
            if (metodoPago.getTipo() == TipoMetodoPago.TRANSFERENCIA) {
                List<DatosRespuestaCuentaBancaria> cuentas = cuentaBancariaRepositorio
                        .findByActivoTrueOrderByOrdenVisualizacionAsc()
                        .stream()
                        .map(DatosRespuestaCuentaBancaria::new)
                        .toList();

                emailService.enviarDatosBancarios(
                        usuario.getEmail(),
                        usuario.getNombre(),
                        orden.getId(),
                        orden.getTotal(),
                        cuentas
                );
            } else {
                emailService.enviarConfirmacionOrden(
                        usuario.getEmail(),
                        usuario.getNombre(),
                        orden.getId()
                );
            }

            return new DatosRespuestaOrden(orden);

        } catch (ObjectOptimisticLockingFailureException e) {
            throw new IllegalArgumentException(
                    "Uno o más productos fueron modificados durante el proceso. Por favor intenta nuevamente"
            );
        }
    }

    // Cliente cancela su propia orden
    @Transactional
    public DatosRespuestaOrden cancelarMiOrden(String email, Long ordenId) {
        Usuario usuario = buscarUsuario(email);
        Orden orden = ordenRepositorio.findByIdAndUsuarioId(ordenId, usuario.getId())
                .orElseThrow(() -> new IllegalArgumentException("Orden no encontrada con ID: " + ordenId));
        
        if (orden.getEstado() == EstadoOrden.PENDIENTE) {
            orden.cancelar(); // Pasa a CANCELADA
            devolverStock(orden);
            liberarCuponSiAplica(orden.getId());
            anularTransaccionesQPayProPendientes(orden.getId());
        } else if (orden.getEstado() == EstadoOrden.CONFIRMADA) {
            // Caso 3: Orden ya pagada. Pasa a ANULADO en espera de que Admin apruebe reembolso.
            // NO se devuelve el stock inmediatamente.
            orden.cambiarEstado(EstadoOrden.ANULADO);
        } else {
            throw new com.jeplabs.ecommerce.infra.exceptions.EstadoInvalidoException(orden.getEstado().name(), "CANCELADA");
        }
        
        return new DatosRespuestaOrden(orden);
    }

    // Cliente actualiza el método de pago de una orden propia aún en PENDIENTE (reintento/cambio en checkout)
    @Transactional
    public DatosRespuestaOrden actualizarMetodoPago(
            String email,
            Long ordenId,
            DatosActualizarMetodoPago datos) {
        Usuario usuario = buscarUsuario(email);
        Orden orden = ordenRepositorio.findByIdAndUsuarioId(ordenId, usuario.getId())
                .orElseThrow(() -> new OrdenNoEncontradaException(ordenId));

        if (orden.getEstado() != EstadoOrden.PENDIENTE) {
            throw new com.jeplabs.ecommerce.infra.exceptions.EstadoInvalidoException(
                    orden.getEstado().name(), EstadoOrden.PENDIENTE.name());
        }

        MetodoPago metodoPago = metodoPagoService.buscarPorCodigo(datos.metodoPagoCodigo());
        if (!metodoPago.isActivo()) {
            throw new IllegalArgumentException("El método de pago seleccionado no está disponible");
        }

        ServicioEnvio servicioEnvio = orden.getServicioEnvio();
        if (servicioEnvio != null) {
            servicioEnvio.validarDisponibilidad(datos.formaPagoEnvio());
        }

        anularTransaccionesQPayProPendientes(orden.getId());

        if (promocionMedioPagoService != null
                && orden.getItems() != null
                && !orden.getItems().isEmpty()
                && orden.getItems().stream().allMatch(i -> i.getPrecioPreMedioPago() != null)) {

            String promoPagoAnterior = orden.getPromocionPagoNombre();
            boolean tieneCuponMonetario = orden.getDescuentoCarrito() != null
                    && orden.getDescuentoCarrito().compareTo(BigDecimal.ZERO) > 0;

            List<PromocionMedioPagoService.LineaPreMedioPago> lineasPrePago = orden.getItems().stream()
                    .map(i -> {
                        BigDecimal orig = i.getPrecioOriginal() != null ? i.getPrecioOriginal() : i.getPrecioPreMedioPago();
                        BigDecimal pre = i.getPrecioPreMedioPago();
                        boolean teniaOfertaOPack = !tieneCuponMonetario && pre.compareTo(orig) < 0;
                        return new PromocionMedioPagoService.LineaPreMedioPago(
                                i.getProducto(),
                                i.getCantidad(),
                                orig,
                                pre,
                                teniaOfertaOPack,
                                limpiarEtiquetaMedioPagoAnterior(i.getEtiquetaPromocion(), promoPagoAnterior)
                        );
                    })
                    .toList();

            PromocionMedioPagoService.ResultadoEtapa4 resEtapa4 =
                    promocionMedioPagoService.evaluarEtapa4(
                            datos.metodoPagoCodigo(), tieneCuponMonetario, lineasPrePago);

            List<OrdenItem> nuevosItems = new ArrayList<>();
            BigDecimal nuevoSubtotal = BigDecimal.ZERO;
            for (ProrrateadorDescuentoCalculator.LineaProrrateada lp : resEtapa4.lineas()) {
                BigDecimal precioUnitario = normalizarMonto(lp.precioUnitarioFinal());
                BigDecimal precioBase     = normalizarMonto(ivaCalculator.extraerPrecioBase(precioUnitario));
                BigDecimal ivaUnitario    = normalizarMonto(ivaCalculator.extraerIva(precioUnitario));

                OrdenItem nuevoItem = new OrdenItem(
                        orden,
                        lp.producto(),
                        lp.cantidad(),
                        normalizarMonto(lp.precioOriginalUnitario()),
                        normalizarMonto(lp.precioPreEtapaUnitario()),
                        normalizarMonto(lp.descuentoTotalUnitario()),
                        lp.etiquetaPromocion(),
                        precioUnitario,
                        precioBase,
                        ivaUnitario
                );
                nuevosItems.add(nuevoItem);
                nuevoSubtotal = nuevoSubtotal.add(nuevoItem.getSubtotal());
            }

            nuevoSubtotal = normalizarMonto(nuevoSubtotal);
            boolean incluyeExpress = orden.getCupon() != null && orden.getCupon().isIncluyeEnvioExpress();
            BigDecimal nuevoCostoEnvio = servicioEnvio != null
                    ? normalizarMonto(envioCalculator.calcularCostoEnvio(
                            nuevoSubtotal,
                            servicioEnvio,
                            datos.formaPagoEnvio(),
                            orden.isEnvioGratisPromocional(),
                            incluyeExpress))
                    : normalizarMonto(orden.getCostoEnvio());

            BigDecimal ivaProductos = normalizarMonto(ivaCalculator.calcularIvaTotal(nuevoSubtotal));
            BigDecimal ivaEnvio = normalizarMonto(ivaCalculator.extraerIva(nuevoCostoEnvio));
            BigDecimal nuevoIvaTotal = normalizarMonto(ivaProductos.add(ivaEnvio));

            itemRepositorio.deleteAll(orden.getItems());
            orden.getItems().clear();
            itemRepositorio.saveAll(nuevosItems);
            orden.getItems().addAll(nuevosItems);

            orden.recalcularPorCambioMetodoPago(
                    datos.metodoPagoCodigo(),
                    datos.formaPagoEnvio(),
                    nuevoSubtotal,
                    normalizarMonto(resEtapa4.descuentoMedioPago()),
                    resEtapa4.promocionPagoNombre(),
                    nuevoCostoEnvio,
                    nuevoIvaTotal
            );
            ordenRepositorio.save(orden);
            return new DatosRespuestaOrden(orden);
        }

        BigDecimal subtotal = normalizarMonto(orden.getSubtotal());
        BigDecimal nuevoCostoEnvio = servicioEnvio != null
                ? normalizarMonto(envioCalculator.calcularCostoEnvio(subtotal, servicioEnvio, datos.formaPagoEnvio()))
                : normalizarMonto(orden.getCostoEnvio());
        BigDecimal ivaProductos = normalizarMonto(ivaCalculator.calcularIvaTotal(subtotal));
        BigDecimal ivaEnvio = normalizarMonto(ivaCalculator.extraerIva(nuevoCostoEnvio));
        BigDecimal nuevoIvaTotal = normalizarMonto(ivaProductos.add(ivaEnvio));

        orden.actualizarMetodoPagoYEnvio(
                datos.metodoPagoCodigo(),
                datos.formaPagoEnvio(),
                nuevoCostoEnvio,
                nuevoIvaTotal
        );
        ordenRepositorio.save(orden);

        return new DatosRespuestaOrden(orden);
    }

    // Admin cambia estado de una orden
    @Transactional
    public DatosRespuestaOrden cambiarEstado(Long ordenId, DatosActualizarEstadoOrden datos) {
        Orden orden = buscarOrden(ordenId);

        if (datos.estado() == EstadoOrden.CANCELADA) {
            if (orden.getEstado() == EstadoOrden.PENDIENTE) {
                orden.cancelar();
                devolverStock(orden);
                liberarCuponSiAplica(orden.getId());
                anularTransaccionesQPayProPendientes(orden.getId());
            } else {
                throw new com.jeplabs.ecommerce.infra.exceptions.EstadoInvalidoException(orden.getEstado().name(), "CANCELADA");
            }
        } else if (datos.estado() == EstadoOrden.ANULADO) {
            orden.cambiarEstado(EstadoOrden.ANULADO);
        } else {
            orden.cambiarEstado(datos.estado());
        }

        return new DatosRespuestaOrden(orden);
    }

    // Completar el flujo de reembolso una vez ejecutado en Transbank (Caso 3)
    @Transactional
    public void completarReembolso(Long ordenId) {
        Orden orden = buscarOrden(ordenId);
        orden.cambiarEstado(EstadoOrden.REEMBOLSADO);
        devolverStock(orden); // Ahora sí devolvemos el stock al inventario
        liberarCuponSiAplica(orden.getId());
        ordenRepositorio.save(orden);
    }

    // Expiración automática ejecutada por el Scheduler (Caso 4)
    @Transactional
    public void expiracionAutomatica(Long ordenId) {
        Orden orden = buscarOrden(ordenId); // Buscamos la orden fresca con la sesión activa
        orden.cancelar();        // PENDIENTE -> CANCELADA
        devolverStock(orden);    // Devuelve los productos al inventario
        liberarCuponSiAplica(orden.getId());
        anularTransaccionesQPayProPendientes(orden.getId());
        ordenRepositorio.save(orden);
    }

    private void liberarCuponSiAplica(Long ordenId) {
        if (cuponService != null) {
            cuponService.liberarRedencionesPorOrden(ordenId);
        }
    }

    private static String limpiarEtiquetaMedioPagoAnterior(String etiquetaActual, String promoPagoAnterior) {
        if (etiquetaActual == null || promoPagoAnterior == null || promoPagoAnterior.isBlank()) {
            return etiquetaActual;
        }
        String sufijo = " + " + promoPagoAnterior;
        if (etiquetaActual.endsWith(sufijo)) {
            return etiquetaActual.substring(0, etiquetaActual.length() - sufijo.length());
        }
        if (etiquetaActual.equals(promoPagoAnterior)) {
            return null;
        }
        return etiquetaActual;
    }

    private void anularTransaccionesQPayProPendientes(Long ordenId) {
        List<QPayProTransaccion> pendientes = qpayproTransaccionRepositorio
                .findAllByOrdenIdAndEstado(ordenId, EstadoQPayPro.PENDIENTE);
        if (pendientes != null && !pendientes.isEmpty()) {
            pendientes.forEach(QPayProTransaccion::marcarComoAnulada);
            qpayproTransaccionRepositorio.saveAll(pendientes);
        }
    }

    private void devolverStock(Orden orden) {
        for (OrdenItem item : orden.getItems()) {
            Producto producto = productoRepositorio.findById(item.getProducto().getId())
                    .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado"));
            producto.devolverStock(item.getCantidad());
            productoRepositorio.save(producto);
        }
    }

    private Usuario buscarUsuario(String email) {
        return usuarioRepositorio.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("Usuario no encontrado"));
    }

    private Orden instanciarOrdenInicial(
            Usuario usuario,
            Direccion direccion,
            Sucursal sucursal,
            ServicioEnvio servicioEnvio,
            DatosCrearOrden datos) {
        return (sucursal != null)
                ? new Orden(
                        usuario, sucursal, servicioEnvio,
                        datos.formaPagoEnvio(),
                        datos.metodoPagoCodigo(),
                        BigDecimal.ZERO, datos.notas(),
                        BigDecimal.ZERO, BigDecimal.ZERO
                )
                : new Orden(
                        usuario, direccion, servicioEnvio,
                        datos.formaPagoEnvio(),
                        datos.metodoPagoCodigo(),
                        BigDecimal.ZERO, datos.notas(),
                        BigDecimal.ZERO, BigDecimal.ZERO
                );
    }

    private Orden buscarOrden(Long id) {
        return ordenRepositorio.findById(id)
                .orElseThrow(() -> new OrdenNoEncontradaException(id));
    }

    // Subir comprobante
    @Transactional
    public DatosRespuestaOrden subirComprobante(String email, Long ordenId, MultipartFile archivo) {
        archivoValidator.validar(archivo);

        Usuario usuario = buscarUsuario(email);
        Orden orden = ordenRepositorio.findByIdAndUsuarioId(ordenId, usuario.getId())
                .orElseThrow(() -> new OrdenNoEncontradaException(ordenId));

        if (orden.getEstado() == EstadoOrden.CANCELADA) {
            throw new IllegalArgumentException("No se puede subir comprobante a una orden cancelada");
        }

        if (orden.getMetodoPago() == null ||
                orden.getMetodoPago().getTipo() != TipoMetodoPago.TRANSFERENCIA) {
            throw new IllegalArgumentException(
                    "Esta orden no requiere comprobante de transferencia");
        }

        if (orden.getComprobanteUrl() != null) {
            storageService.eliminar(orden.getComprobanteUrl());
        }

        String url = storageService.guardar(archivo, "comprobantes");
        orden.agregarComprobante(url, archivo.getOriginalFilename());

        usuarioRepositorio.findByRolAndActivo(Rol.ROLE_ADMIN, true)
                .forEach(admin -> emailService.enviarNotificacionComprobante(
                        admin.getEmail(), orden.getId(),
                        usuario.getNombre() + " " + usuario.getApellido()
                ));

        return new DatosRespuestaOrden(orden);
    }
}
