package com.jeplabs.ecommerce.domain.envio;

import com.jeplabs.ecommerce.domain.orden.FormaPagoEnvio;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

@Component
public class EnvioCalculator {

    @Value("${api.envio.monto-minimo-gratis}")
    private BigDecimal montoMinimoGratis;

    public boolean aplicaEnvioGratis(
            BigDecimal subtotal,
            ServicioEnvio servicio,
            FormaPagoEnvio formaPagoEnvio) {
        return aplicaEnvioGratis(subtotal, servicio, formaPagoEnvio, false, false);
    }

    public boolean aplicaEnvioGratis(
            BigDecimal subtotal,
            ServicioEnvio servicio,
            FormaPagoEnvio formaPagoEnvio,
            boolean envioGratisPromocional,
            boolean incluyeExpress) {
        if (servicio.esRetiroEnTienda()) {
            return true;
        }
        // Contra entrega nunca aplica envío gratis
        if (formaPagoEnvio == FormaPagoEnvio.CONTRA_ENTREGA) {
            return false;
        }
        // Express solo aplica si una campaña/cupón 4B habilita explícitamente incluyeExpress
        if (servicio.isSinContraEntrega()) {
            return envioGratisPromocional && incluyeExpress;
        }
        if (envioGratisPromocional) {
            return true;
        }
        return subtotal != null && montoMinimoGratis != null
                && subtotal.compareTo(montoMinimoGratis) >= 0;
    }

    public BigDecimal calcularCostoEnvio(
            BigDecimal subtotal,
            ServicioEnvio servicio,
            FormaPagoEnvio formaPagoEnvio) {
        return calcularCostoEnvio(subtotal, servicio, formaPagoEnvio, false, false);
    }

    public BigDecimal calcularCostoEnvio(
            BigDecimal subtotal,
            ServicioEnvio servicio,
            FormaPagoEnvio formaPagoEnvio,
            boolean envioGratisPromocional,
            boolean incluyeExpress) {
        if (servicio.esRetiroEnTienda()) {
            return BigDecimal.ZERO;
        }
        // Contra entrega → costo cero en el sistema (lo cobra el servicio físicamente)
        if (formaPagoEnvio == FormaPagoEnvio.CONTRA_ENTREGA) {
            return BigDecimal.ZERO;
        }
        // Express → se cobra salvo que 4B habilite incluyeExpress explícitamente
        if (servicio.isSinContraEntrega()) {
            return (envioGratisPromocional && incluyeExpress) ? BigDecimal.ZERO : servicio.getTarifa();
        }
        // Normal en línea/transferencia → gratis si supera el mínimo (4A) o aplica promoción (4B)
        if (aplicaEnvioGratis(subtotal, servicio, formaPagoEnvio, envioGratisPromocional, incluyeExpress)) {
            return BigDecimal.ZERO;
        }
        return servicio.getTarifa();
    }

    public BigDecimal calcularMontoFaltanteEnvioGratis(BigDecimal subtotal, boolean envioGratisPromocional) {
        if (envioGratisPromocional || montoMinimoGratis == null) {
            return BigDecimal.ZERO;
        }
        BigDecimal sub = subtotal != null ? subtotal : BigDecimal.ZERO;
        if (sub.compareTo(montoMinimoGratis) >= 0) {
            return BigDecimal.ZERO;
        }
        return montoMinimoGratis.subtract(sub);
    }

    public BigDecimal getMontoMinimoGratis() {
        return montoMinimoGratis;
    }
}
