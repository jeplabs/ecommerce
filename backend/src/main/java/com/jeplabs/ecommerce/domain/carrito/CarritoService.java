package com.jeplabs.ecommerce.domain.carrito;

import com.jeplabs.ecommerce.domain.cupon.Cupon;
import com.jeplabs.ecommerce.domain.cupon.CuponService;
import com.jeplabs.ecommerce.domain.cupon.DatosAplicarCupon;
import com.jeplabs.ecommerce.domain.envio.EnvioCalculator;
import com.jeplabs.ecommerce.domain.envio.ServicioEnvio;
import com.jeplabs.ecommerce.domain.envio.ServicioEnvioRepository;
import com.jeplabs.ecommerce.domain.orden.FormaPagoEnvio;
import com.jeplabs.ecommerce.domain.orden.IvaCalculator;
import com.jeplabs.ecommerce.domain.pack.PackPromocion;
import com.jeplabs.ecommerce.domain.pack.PackPromocionItem;
import com.jeplabs.ecommerce.domain.pack.PackPromocionService;
import com.jeplabs.ecommerce.domain.producto.EstadoProducto;
import com.jeplabs.ecommerce.domain.producto.PrecioHistorial;
import com.jeplabs.ecommerce.domain.producto.Producto;
import com.jeplabs.ecommerce.domain.producto.ProductoRepository;
import com.jeplabs.ecommerce.domain.producto.PrecioHistorialRepository;
import com.jeplabs.ecommerce.domain.promocion.PromocionService;
import com.jeplabs.ecommerce.domain.usuario.Usuario;
import com.jeplabs.ecommerce.domain.usuario.UsuarioRepository;
import com.jeplabs.ecommerce.infra.config.MonedaConfig;
import com.jeplabs.ecommerce.infra.exceptions.CarritoExpiradoException;
import com.jeplabs.ecommerce.infra.exceptions.CarritoNoEncontradoException;
import com.jeplabs.ecommerce.infra.exceptions.CarritoVacioException;
import com.jeplabs.ecommerce.infra.exceptions.ProductoNoDisponibleException;
import com.jeplabs.ecommerce.infra.exceptions.StockInsuficienteException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CarritoService {

    private final CarritoRepository carritoRepositorio;
    private final CarritoItemRepository itemRepositorio;
    private final ProductoRepository productoRepositorio;
    private final PrecioHistorialRepository precioRepositorio;
    private final UsuarioRepository usuarioRepositorio;

    @Autowired(required = false)
    private PromocionService promocionService;

    @Autowired(required = false)
    private MotorPromocionesCarritoService motorPromociones;

    @Autowired(required = false)
    private PackPromocionService packPromocionService;

    @Autowired(required = false)
    private CuponService cuponService;

    @Autowired(required = false)
    private ServicioEnvioRepository servicioEnvioRepositorio;

    @Autowired(required = false)
    private EnvioCalculator envioCalculator;

    @Autowired(required = false)
    private IvaCalculator ivaCalculator;

    @Autowired(required = false)
    private MonedaConfig monedaConfig;

    @Value("${api.carrito.expiracion-minutos}")
    private long expiracionMinutos;

    @Value("${api.carrito.notificacion-minutos-antes:10}")
    private long notificacionMinutosAntes;

    private record ResultadoCarrito(Carrito carrito, boolean carritoAnteriorExpirado) {}

    // Ver carrito activo del usuario sin crear filas vacías en BD (creación perezosa al agregar el primer ítem)
    @Transactional
    public DatosRespuestaCarrito verOCrearCarrito(String email) {
        Usuario usuario = buscarUsuario(email);
        return carritoRepositorio
                .findByUsuarioIdAndEstado(usuario.getId(), EstadoCarrito.ACTIVO)
                .map(carrito -> resolverCarritoExistenteEnLectura(usuario, carrito))
                .orElseGet(() -> DatosRespuestaCarrito.vacio(DatosExpiracionCarrito.sinCarritoActivo(
                        expiracionMinutos,
                        notificacionMinutosAntes,
                        tieneCarritoExpiradoConItems(usuario.getId()))));
    }

    // Agregar producto al carrito (crea uno nuevo si el previo expiró)
    @Transactional
    public DatosRespuestaCarrito agregarItem(String email, DatosAgregarItem datos) {
        Usuario usuario = buscarUsuario(email);
        ResultadoCarrito resultado = obtenerOCrearCarritoVigente(usuario);
        Carrito carrito = resultado.carrito();
        Producto producto = buscarProductoDisponible(datos.productoId());

        validarStock(producto, datos.cantidad());

        // Si el producto ya está en el carrito, suma la cantidad
        itemRepositorio.findByCarritoIdAndProductoId(carrito.getId(), producto.getId())
                .ifPresentOrElse(
                        item -> {
                            int nuevaCantidad = item.getCantidad() + datos.cantidad();
                            validarStock(producto, nuevaCantidad);
                            item.actualizarCantidad(nuevaCantidad);
                        },
                        () -> {
                            BigDecimal precio = obtenerPrecioActual(producto);
                            CarritoItem nuevoItem = new CarritoItem(carrito, producto, datos.cantidad(), precio);
                            carrito.getItems().add(nuevoItem);
                            itemRepositorio.save(nuevoItem);
                        }
                );

        carrito.registrarActividad(expiracionMinutos);
        return mapearRespuesta(carrito, resultado.carritoAnteriorExpirado());
    }

    // Actualizar cantidad de un item con sliding expiration y control estricto de expiración
    @Transactional
    public DatosRespuestaCarrito actualizarCantidad(String email, Long itemId, DatosActualizarCantidad datos) {
        Carrito carrito = obtenerCarritoVigenteOFallar(email);

        CarritoItem item = buscarItemDelCarrito(itemId, carrito.getId());
        validarStock(item.getProducto(), datos.cantidad());

        item.actualizarCantidad(datos.cantidad());
        carrito.registrarActividad(expiracionMinutos);

        return mapearRespuesta(carrito, false);
    }

    // Eliminar un producto específico del carrito con sliding expiration
    @Transactional
    public DatosRespuestaCarrito eliminarItem(String email, Long itemId) {
        Carrito carrito = obtenerCarritoVigenteOFallar(email);
        CarritoItem item = buscarItemDelCarrito(itemId, carrito.getId());

        carrito.getItems().remove(item);
        itemRepositorio.delete(item);
        carrito.registrarActividad(expiracionMinutos);

        return mapearRespuesta(carrito, false);
    }

    // Vaciar el carrito completo
    @Transactional
    public DatosRespuestaCarrito vaciarCarrito(String email) {
        Carrito carrito = obtenerCarritoVigenteOFallar(email);

        itemRepositorio.deleteAll(carrito.getItems());
        carrito.getItems().clear();
        carrito.registrarActividad(expiracionMinutos);

        return mapearRespuesta(carrito, false);
    }

    // Extender manualmente el tiempo de vida del carrito (renovación)
    @Transactional
    public DatosRespuestaCarrito renovar(String email) {
        Carrito carrito = obtenerCarritoVigenteOFallar(email);
        carrito.renovarExpiracion(expiracionMinutos);
        return mapearRespuesta(carrito, false);
    }

    // Restaurar productos del último carrito expirado al carrito activo con stock y precio vigente
    @Transactional
    public DatosRespuestaRestauracion restaurar(String email) {
        Usuario usuario = buscarUsuario(email);

        Carrito carritoExpirado = carritoRepositorio
                .findCarritosExpiradosConItems(usuario.getId(), PageRequest.of(0, 1))
                .stream()
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("No hay ningún carrito expirado para restaurar"));

        ResultadoCarrito resultadoActivo = obtenerOCrearCarritoVigente(usuario);
        Carrito carritoActivo = resultadoActivo.carrito();

        List<DatosRespuestaRestauracion.ItemNoRestaurado> noRestaurados = new ArrayList<>();

        for (CarritoItem itemViejo : carritoExpirado.getItems()) {
            Producto prod = productoRepositorio.findById(itemViejo.getProducto().getId()).orElse(null);

            if (prod == null || !prod.getEstado().esComprable()) {
                noRestaurados.add(new DatosRespuestaRestauracion.ItemNoRestaurado(
                        itemViejo.getProducto().getId(),
                        itemViejo.getProducto().getNombre(),
                        "NO_DISPONIBLE",
                        itemViejo.getCantidad(),
                        0
                ));
                continue;
            }

            if (prod.getStock() <= 0) {
                noRestaurados.add(new DatosRespuestaRestauracion.ItemNoRestaurado(
                        prod.getId(),
                        prod.getNombre(),
                        "SIN_STOCK",
                        itemViejo.getCantidad(),
                        0
                ));
                continue;
            }

            BigDecimal precioActual;
            try {
                precioActual = obtenerPrecioActual(prod);
            } catch (Exception e) {
                noRestaurados.add(new DatosRespuestaRestauracion.ItemNoRestaurado(
                        prod.getId(),
                        prod.getNombre(),
                        "SIN_PRECIO",
                        itemViejo.getCantidad(),
                        0
                ));
                continue;
            }

            int cantidadDeseada = itemViejo.getCantidad();
            int cantidadARestaurar = Math.min(cantidadDeseada, prod.getStock());

            if (cantidadARestaurar < cantidadDeseada) {
                noRestaurados.add(new DatosRespuestaRestauracion.ItemNoRestaurado(
                        prod.getId(),
                        prod.getNombre(),
                        "STOCK_PARCIAL",
                        cantidadDeseada,
                        cantidadARestaurar
                ));
            }

            itemRepositorio.findByCarritoIdAndProductoId(carritoActivo.getId(), prod.getId())
                    .ifPresentOrElse(
                            itemActivo -> {
                                int finalCantidad = Math.min(itemActivo.getCantidad() + cantidadARestaurar, prod.getStock());
                                itemActivo.actualizarCantidad(finalCantidad);
                            },
                            () -> {
                                CarritoItem nuevo = new CarritoItem(carritoActivo, prod, cantidadARestaurar, precioActual);
                                carritoActivo.getItems().add(nuevo);
                                itemRepositorio.save(nuevo);
                            }
                    );
        }

        // Marcar el carrito viejo como ABANDONADO para garantizar idempotencia
        carritoExpirado.marcarComoAbandonado();
        carritoActivo.registrarActividad(expiracionMinutos);

        return new DatosRespuestaRestauracion(mapearRespuesta(carritoActivo, false), noRestaurados);
    }

    // Abandonar el carrito
    @Transactional
    public void abandonarCarrito(String email) {
        Carrito carrito = obtenerCarritoActivo(email);
        carrito.marcarComoAbandonado();
    }

    // Compra en 1 clic de Pack Predeterminado Virtual (2C)
    @Transactional
    public DatosRespuestaCarrito agregarPack(String email, Long packId, Integer cantidadPacksRaw) {
        if (packPromocionService == null) {
            throw new IllegalStateException("El servicio de packs no está disponible");
        }
        int cantidadPacks = cantidadPacksRaw != null ? cantidadPacksRaw : 1;
        if (cantidadPacks < 1) {
            throw new IllegalArgumentException("La cantidad de packs debe ser al menos 1");
        }

        Usuario usuario = buscarUsuario(email);
        PackPromocion pack = packPromocionService.buscarPackVigenteParaCarrito(packId);
        if (pack.getMaxPacksPorOrden() != null && cantidadPacks > pack.getMaxPacksPorOrden()) {
            throw new IllegalArgumentException(
                    "Solo se permiten hasta " + pack.getMaxPacksPorOrden() + " unidades de este pack por orden");
        }

        ResultadoCarrito resultado = obtenerOCrearCarritoVigente(usuario);
        Carrito carrito = resultado.carrito();

        // Pre-validación atómica de disponibilidad y stock de todos los componentes del pack
        for (PackPromocionItem req : pack.getItems()) {
            Producto prod = buscarProductoDisponible(req.getProducto().getId());
            int existenteEnCarrito = itemRepositorio
                    .findByCarritoIdAndProductoId(carrito.getId(), prod.getId())
                    .map(CarritoItem::getCantidad)
                    .orElse(0);
            int totalRequerido = existenteEnCarrito + (req.getCantidadRequerida() * cantidadPacks);
            validarStock(prod, totalRequerido);
        }

        // Si todos los componentes pasan la validación, se agregan o incrementan en el carrito
        for (PackPromocionItem req : pack.getItems()) {
            Producto prod = productoRepositorio.findById(req.getProducto().getId()).orElseThrow();
            int incremento = req.getCantidadRequerida() * cantidadPacks;
            itemRepositorio.findByCarritoIdAndProductoId(carrito.getId(), prod.getId())
                    .ifPresentOrElse(
                            item -> item.actualizarCantidad(item.getCantidad() + incremento),
                            () -> {
                                BigDecimal precio = obtenerPrecioActual(prod);
                                CarritoItem nuevoItem = new CarritoItem(carrito, prod, incremento, precio);
                                carrito.getItems().add(nuevoItem);
                                itemRepositorio.save(nuevoItem);
                            }
                    );
        }

        carrito.registrarActividad(expiracionMinutos);
        return mapearRespuesta(carrito, resultado.carritoAnteriorExpirado());
    }

    // Aplicar cupón promocional al carrito activo (3A / 3C / 4B)
    @Transactional
    public DatosRespuestaCarrito aplicarCupon(String email, DatosAplicarCupon datos) {
        if (cuponService == null || motorPromociones == null) {
            throw new IllegalStateException("El servicio de cupones no está disponible");
        }
        Carrito carrito = obtenerCarritoVigenteOFallar(email);
        if (carrito.getItems() == null || carrito.getItems().isEmpty()) {
            throw new CarritoVacioException();
        }

        List<PackPromocionService.LineaResultadoEtapa2> lineasEtapa2 =
                motorPromociones.evaluarHastaEtapa2(carrito);
        Cupon cupon = cuponService.buscarYValidarCuponParaCarrito(
                datos.codigo(), carrito.getUsuario(), lineasEtapa2);

        carrito.aplicarCupon(cupon);
        carrito.registrarActividad(expiracionMinutos);
        return mapearRespuesta(carrito, false);
    }

    // Quitar cupón promocional del carrito activo
    @Transactional
    public DatosRespuestaCarrito quitarCupon(String email) {
        Carrito carrito = obtenerCarritoVigenteOFallar(email);
        carrito.quitarCupon();
        carrito.registrarActividad(expiracionMinutos);
        return mapearRespuesta(carrito, false);
    }

    // Simulación sin efectos secundarios para la pantalla de Checkout (incluye 4B y 5A)
    @Transactional(readOnly = true)
    public DatosResumenCheckout previewCheckout(
            String email,
            Long servicioEnvioId,
            FormaPagoEnvio formaPagoEnvio,
            String metodoPagoCodigo) {
        if (motorPromociones == null) {
            throw new IllegalStateException("El motor de promociones no está disponible");
        }
        Carrito carrito = obtenerCarritoVigenteOFallar(email);
        if (carrito.getItems() == null || carrito.getItems().isEmpty()) {
            throw new CarritoVacioException();
        }

        FormaPagoEnvio formaEfectiva = formaPagoEnvio != null ? formaPagoEnvio : FormaPagoEnvio.EN_LINEA;
        MotorPromocionesCarritoService.ResultadoPipeline pipeline =
                motorPromociones.evaluarPipeline(
                        carrito, carrito.getUsuario(), metodoPagoCodigo, false, false);

        BigDecimal cero = normalizarMontoLocal(BigDecimal.ZERO);
        BigDecimal costoEnvio = cero;
        boolean envioGratisAplicado = false;

        if (servicioEnvioId != null && servicioEnvioRepositorio != null && envioCalculator != null) {
            ServicioEnvio servicio = servicioEnvioRepositorio.findById(servicioEnvioId)
                    .orElseThrow(() -> new IllegalArgumentException("Servicio de envío no encontrado"));
            servicio.validarDisponibilidad(formaEfectiva);
            costoEnvio = normalizarMontoLocal(envioCalculator.calcularCostoEnvio(
                    pipeline.subtotalFinalProductos(),
                    servicio,
                    formaEfectiva,
                    pipeline.envioGratisPromocional(),
                    pipeline.incluyeEnvioExpress()
            ));
            envioGratisAplicado = !servicio.esRetiroEnTienda()
                    && formaEfectiva != FormaPagoEnvio.CONTRA_ENTREGA
                    && costoEnvio.compareTo(BigDecimal.ZERO) == 0;
        } else if (pipeline.envioGratisPromocional() && formaEfectiva != FormaPagoEnvio.CONTRA_ENTREGA) {
            envioGratisAplicado = true;
        }

        BigDecimal subtotalNeto = pipeline.subtotalFinalProductos();
        BigDecimal ivaProductos = ivaCalculator != null
                ? normalizarMontoLocal(ivaCalculator.calcularIvaTotal(subtotalNeto))
                : cero;
        BigDecimal ivaEnvio = ivaCalculator != null
                ? normalizarMontoLocal(ivaCalculator.extraerIva(costoEnvio))
                : cero;
        BigDecimal ivaTotal = normalizarMontoLocal(ivaProductos.add(ivaEnvio));
        BigDecimal totalPagar = normalizarMontoLocal(subtotalNeto.add(costoEnvio));

        return new DatosResumenCheckout(
                pipeline.subtotalSinDescuentos(),
                pipeline.descuentoCatalogo(),
                pipeline.descuentoPacks(),
                pipeline.packsAplicados(),
                pipeline.beneficioCarrito(),
                pipeline.descuentoCupon(),
                metodoPagoCodigo,
                pipeline.promocionPagoNombre(),
                pipeline.porcentajeDescuentoPago(),
                pipeline.descuentoMedioPago(),
                subtotalNeto,
                costoEnvio,
                envioGratisAplicado,
                pipeline.envioGratisPromocional(),
                pipeline.motivoEnvioGratis(),
                pipeline.montoFaltanteEnvioGratis(),
                ivaTotal,
                totalPagar
        );
    }

    private BigDecimal normalizarMontoLocal(BigDecimal monto) {
        if (monto == null) {
            return BigDecimal.ZERO;
        }
        if (monedaConfig != null) {
            BigDecimal norm = monedaConfig.normalizarMonto(monto);
            if (norm != null) {
                return norm;
            }
        }
        return monto;
    }

    // Métodos privados auxiliares
    private PromocionService.ContextoPromocionesVigentes obtenerContextoPromociones() {
        if (promocionService == null) {
            return PromocionService.ContextoPromocionesVigentes.vacio();
        }
        PromocionService.ContextoPromocionesVigentes ctx = promocionService.prepararContextoVigentes();
        return ctx != null ? ctx : PromocionService.ContextoPromocionesVigentes.vacio();
    }

    private void sincronizarPreciosVigentes(
            Carrito carrito,
            PromocionService.ContextoPromocionesVigentes contexto) {
        if (carrito == null || carrito.getItems() == null || carrito.getItems().isEmpty()) {
            return;
        }
        for (CarritoItem item : carrito.getItems()) {
            Producto prod = item.getProducto();
            if (prod == null || prod.getId() == null) {
                continue;
            }
            BigDecimal precioNormal = precioRepositorio.findByProductoIdAndFechaFinIsNull(prod.getId())
                    .map(PrecioHistorial::getPrecioVenta)
                    .orElse(null);
            if (precioNormal != null) {
                BigDecimal precioEfectivo = contexto.obtenerPrecioEfectivo(prod, precioNormal);
                if (item.getPrecioUnitario() == null
                        || item.getPrecioUnitario().compareTo(precioEfectivo) != 0) {
                    item.actualizarPrecioUnitario(precioEfectivo);
                }
            }
        }
    }

    private DatosRespuestaCarrito mapearRespuesta(Carrito carrito, boolean carritoAnteriorExpirado) {
        DatosExpiracionCarrito expiracion = new DatosExpiracionCarrito(
                carrito, expiracionMinutos, notificacionMinutosAntes, carritoAnteriorExpirado);
        if (motorPromociones != null) {
            MotorPromocionesCarritoService.ResultadoPipeline pipeline =
                    motorPromociones.evaluarPipeline(
                            carrito, carrito.getUsuario(), null, false, true);
            return new DatosRespuestaCarrito(carrito, expiracion, pipeline);
        }
        PromocionService.ContextoPromocionesVigentes contexto = obtenerContextoPromociones();
        sincronizarPreciosVigentes(carrito, contexto);
        return new DatosRespuestaCarrito(carrito, expiracion, contexto);
    }

    private Usuario buscarUsuario(String email) {
        return usuarioRepositorio.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("Usuario no encontrado"));
    }

    private DatosRespuestaCarrito resolverCarritoExistenteEnLectura(Usuario usuario, Carrito carrito) {
        boolean tieneItems = carrito.getItems() != null && !carrito.getItems().isEmpty();

        if (!carrito.estaExpirado()) {
            if (!tieneItems) {
                DatosExpiracionCarrito expiracion = DatosExpiracionCarrito.sinCarritoActivo(
                        expiracionMinutos,
                        notificacionMinutosAntes,
                        tieneCarritoExpiradoConItems(usuario.getId()));
                return new DatosRespuestaCarrito(carrito, expiracion);
            }
            return mapearRespuesta(carrito, false);
        }

        if (!tieneItems) {
            // Un carrito vacío vencido (ej. vaciado manualmente) se limpia sin marcarlo EXPIRADO
            // ni activar la señal carritoAnteriorExpirado.
            carritoRepositorio.delete(carrito);
            return DatosRespuestaCarrito.vacio(DatosExpiracionCarrito.sinCarritoActivo(
                    expiracionMinutos,
                    notificacionMinutosAntes,
                    tieneCarritoExpiradoConItems(usuario.getId())));
        }

        // Expiración perezosa de un carrito real con ítems: conserva EXPIRADO para restauración
        carrito.marcarComoExpirado();
        carritoRepositorio.save(carrito);
        return DatosRespuestaCarrito.vacio(DatosExpiracionCarrito.sinCarritoActivo(
                expiracionMinutos, notificacionMinutosAntes, true));
    }

    private ResultadoCarrito obtenerOCrearCarritoVigente(Usuario usuario) {
        return carritoRepositorio
                .findByUsuarioIdAndEstado(usuario.getId(), EstadoCarrito.ACTIVO)
                .map(c -> {
                    if (!c.estaExpirado()) {
                        return new ResultadoCarrito(c, false);
                    }
                    boolean tieneItems = c.getItems() != null && !c.getItems().isEmpty();
                    if (!tieneItems) {
                        // Reutiliza el carrito vacío vencido renovando su expiración sin crear filas basura
                        c.renovarExpiracion(expiracionMinutos);
                        return new ResultadoCarrito(c, false);
                    }
                    c.marcarComoExpirado();
                    carritoRepositorio.save(c);
                    Carrito nuevo = crearNuevoCarrito(usuario);
                    return new ResultadoCarrito(nuevo, true);
                })
                .orElseGet(() -> {
                    Carrito nuevo = crearNuevoCarrito(usuario);
                    return new ResultadoCarrito(nuevo, tieneCarritoExpiradoConItems(usuario.getId()));
                });
    }

    private boolean tieneCarritoExpiradoConItems(Long usuarioId) {
        return !carritoRepositorio
                .findCarritosExpiradosConItems(usuarioId, PageRequest.of(0, 1))
                .isEmpty();
    }

    private Carrito crearNuevoCarrito(Usuario usuario) {
        Carrito nuevo = new Carrito(usuario);
        nuevo.renovarExpiracion(expiracionMinutos);
        return carritoRepositorio.save(nuevo);
    }

    private Carrito obtenerCarritoActivo(String email) {
        Usuario usuario = buscarUsuario(email);
        return carritoRepositorio
                .findByUsuarioIdAndEstado(usuario.getId(), EstadoCarrito.ACTIVO)
                .orElseThrow(CarritoNoEncontradoException::new);
    }

    private Carrito obtenerCarritoVigenteOFallar(String email) {
        Carrito c = obtenerCarritoActivo(email);
        if (c.estaExpirado()) {
            throw new CarritoExpiradoException();
        }
        return c;
    }

    private Producto buscarProductoDisponible(Long productoId) {
        Producto producto = productoRepositorio.findById(productoId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Producto no encontrado con ID: " + productoId));
        if (!producto.getEstado().esComprable()) {
            throw new ProductoNoDisponibleException(producto.getNombre());
        }
        return producto;
    }

    private void validarStock(Producto producto, Integer cantidad) {
        if (producto.getStock() < cantidad) {
            throw new StockInsuficienteException(producto.getNombre(), producto.getStock());
        }
    }

    private BigDecimal obtenerPrecioActual(Producto producto) {
        BigDecimal precioNormal = precioRepositorio.findByProductoIdAndFechaFinIsNull(producto.getId())
                .orElseThrow(() -> new IllegalArgumentException(
                        "El producto no tiene precio definido"))
                .getPrecioVenta();
        return obtenerContextoPromociones().obtenerPrecioEfectivo(producto, precioNormal);
    }

    private CarritoItem buscarItemDelCarrito(Long itemId, Long carritoId) {
        return itemRepositorio.findByIdAndCarritoId(itemId, carritoId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Item no encontrado en el carrito"));
    }
}
