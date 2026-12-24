package com.jeplabs.ecommerce.domain.envio;

import com.jeplabs.ecommerce.domain.cupon.CuponService;
import com.jeplabs.ecommerce.domain.orden.FormaPagoEnvio;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ServicioEnvioService {

    private final ServicioEnvioRepository repositorio;
    private final EnvioCalculator envioCalculator;

    @Autowired(required = false)
    private CuponService cuponService;

    // Lista servicios activos con costos calculados según subtotal y campañas 4B
    public DatosRespuestaOpcionesEnvio listarOpcionesEnvio(BigDecimal subtotal, FormaPagoEnvio formaPagoEnvio) {
        List<ServicioEnvio> servicios = repositorio.findByActivoTrueOrderByIdAsc();

        // Si es contra entrega, excluir servicios express
        if (formaPagoEnvio == FormaPagoEnvio.CONTRA_ENTREGA) {
            servicios = servicios.stream()
                    .filter(s -> !s.isSinContraEntrega())
                    .toList();
        }

        CuponService.ResultadoEnvioGratis4B promo4B = (cuponService != null && formaPagoEnvio != FormaPagoEnvio.CONTRA_ENTREGA)
                ? cuponService.evaluarCampanaEnvioGratisGlobalPorSubtotal(subtotal)
                : CuponService.ResultadoEnvioGratis4B.noAplica();

        boolean envioGratis = servicios.stream()
                .filter(s -> !s.esRetiroEnTienda())
                .anyMatch(s -> envioCalculator.aplicaEnvioGratis(
                        subtotal, s, formaPagoEnvio, promo4B.aplica(), promo4B.incluyeExpress()));

        String motivo = promo4B.aplica()
                ? promo4B.motivo()
                : (envioGratis ? "Compra alcanza el mínimo para envío gratis" : null);

        List<DatosRespuestaServicioEnvio> opciones = servicios.stream()
                .map(DatosRespuestaServicioEnvio::new)
                .toList();

        return new DatosRespuestaOpcionesEnvio(
                envioGratis,
                envioGratis ? BigDecimal.ZERO : null,
                envioCalculator.getMontoMinimoGratis(),
                promo4B.aplica(),
                motivo,
                opciones
        );
    }

    public DatosRespuestaServicioEnvio buscarPorId(Long id) {
        return new DatosRespuestaServicioEnvio(buscarServicio(id));
    }

    @Transactional
    public DatosRespuestaServicioEnvio crear(DatosCrearServicioEnvio datos) {
        boolean esRetiro = datos.retiroTienda() != null
                ? datos.retiroTienda()
                : (datos.nombre() != null && datos.nombre().toLowerCase().contains("retiro"));
        ServicioEnvio servicio = new ServicioEnvio(
                null,
                datos.nombre(),
                datos.descripcion(),
                datos.tarifa(),
                datos.recargoContraEntrega(),
                true,
                datos.logoUrl(),
                datos.sinContraEntrega(),
                esRetiro
        );
        repositorio.save(servicio);
        return new DatosRespuestaServicioEnvio(servicio);
    }

    @Transactional
    public DatosRespuestaServicioEnvio actualizar(Long id, DatosActualizarServicioEnvio datos) {
        ServicioEnvio servicio = buscarServicio(id);
        servicio.actualizar(datos);
        return new DatosRespuestaServicioEnvio(servicio);
    }

    @Transactional
    public void desactivar(Long id) {
        buscarServicio(id).desactivar();
    }

    @Transactional
    public void activar(Long id) {
        buscarServicio(id).activar();
    }

    private ServicioEnvio buscarServicio(Long id) {
        return repositorio.findById(id)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Servicio de envío no encontrado con ID: " + id));
    }
}
