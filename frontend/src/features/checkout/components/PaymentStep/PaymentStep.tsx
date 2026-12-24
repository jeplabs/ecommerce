import { useMemo } from 'react';
import { useCheckout, useConfig } from '@/app/providers';
import clsx from 'clsx';
import type { PaymentPromotionApi } from '@/features/promotions';

import { PAYMENT_METHODS, isBankTransferPaymentMethod } from '../../types';
import { isExpressService, isPickupService } from '../../lib';
import { formatCurrency } from '@/utils/format';
import SimulatedQPayProForm from '../SimulatedQPayProForm/SimulatedQPayProForm';
import SimulatedWebpayForm from '../SimulatedWebpayForm/SimulatedWebpayForm';
import SimulatedBankTransferForm from '../SimulatedBankTransferForm/SimulatedBankTransferForm';
import ContraEntregaForm from '../ContraEntregaForm/ContraEntregaForm';
import sharedStyles from '../checkoutShared.module.css';
import styles from './PaymentStep.module.css';

function formatPaymentPromoCap(promo: PaymentPromotionApi): string {
    const base = `${promo.nombre}: −${promo.porcentajeDescuento}% de descuento`;
    if (promo.montoMaximoDescuento != null && promo.montoMaximoDescuento > 0) {
        return `${base} (tope ${formatCurrency(promo.montoMaximoDescuento)})`;
    }
    return base;
}

export default function PaymentStep() {
    const {
        paymentMethod,
        setPaymentMethod,
        orderTotal,
        selectedServicio,
        paymentPromotions = [],
    } = useCheckout();
    const { isChile, isGuatemala } = useConfig();
    const isExpress = isExpressService(selectedServicio);
    const isPickup = isPickupService(selectedServicio);
    const isContraEntregaDisabled = isExpress || isPickup;

    const promoByCode = useMemo(() => {
        const map = new Map<string, PaymentPromotionApi>();
        for (const promo of paymentPromotions) {
            if (!map.has(promo.metodoPagoCodigo)) {
                map.set(promo.metodoPagoCodigo, promo);
            }
        }
        return map;
    }, [paymentPromotions]);

    const qpayproPromo = promoByCode.get('QPAYPRO');
    const webpayPromo = promoByCode.get('WEBPAY');
    const transferPromo = promoByCode.get('TRANSFERENCIA');
    const contraEntregaPromo = promoByCode.get('CONTRA_ENTREGA');

    const activePromo =
        paymentMethod === PAYMENT_METHODS.QPAYPRO
            ? qpayproPromo
            : paymentMethod === PAYMENT_METHODS.WEBPAY
              ? webpayPromo
              : paymentMethod === PAYMENT_METHODS.BANK_TRANSFER
                ? transferPromo
                : paymentMethod === PAYMENT_METHODS.CONTRA_ENTREGA
                  ? contraEntregaPromo
                  : undefined;

    return (
        <div>
            <h2 className={sharedStyles.stepTitle}>Método de pago</h2>
            <div className={sharedStyles.stepSubtitle}>
                <p>
                    Total a pagar: <strong>{formatCurrency(orderTotal)}</strong>
                    {paymentMethod === PAYMENT_METHODS.CONTRA_ENTREGA
                        ? ' (productos + envío, pago al recibir). '
                        : ' (productos + servicio de envío). '}
                </p>
                <p>
                    {isBankTransferPaymentMethod(paymentMethod)
                        ? 'Con transferencia el pedido queda pendiente hasta validar el comprobante.'
                        : paymentMethod === PAYMENT_METHODS.CONTRA_ENTREGA
                          ? 'El cobro se realiza al entregar el pedido.'
                          : paymentMethod === PAYMENT_METHODS.WEBPAY
                            ? 'Serás redirigido al sitio seguro de Webpay Plus (Transbank) para completar el pago.'
                            : paymentMethod === PAYMENT_METHODS.QPAYPRO
                              ? 'Serás redirigido al sitio seguro de QPayPro (Guatemala) para completar el pago.'
                              : 'El pago es simulado en este entorno (sin cargos reales).'}
                </p>
            </div>

            <div className={styles.methods}>
                {(isGuatemala || !isChile) && (
                    <button
                        type="button"
                        className={clsx(
                            styles.method,
                            paymentMethod === PAYMENT_METHODS.QPAYPRO && styles.methodActive
                        )}
                        onClick={() => setPaymentMethod(PAYMENT_METHODS.QPAYPRO)}
                    >
                        <span className={styles.methodIcon}>💳</span>
                        <span className={styles.methodInfo}>
                            <span className={styles.methodTitleRow}>
                                <strong>QPayPro</strong>
                                {qpayproPromo && (
                                    <span className={styles.promoPill}>
                                        −{qpayproPromo.porcentajeDescuento}%
                                    </span>
                                )}
                            </span>
                            <small>Visa, Mastercard · Guatemala</small>
                        </span>
                    </button>
                )}

                {isChile && (
                    <button
                        type="button"
                        className={clsx(
                            styles.method,
                            paymentMethod === PAYMENT_METHODS.WEBPAY && styles.methodActive
                        )}
                        onClick={() => setPaymentMethod(PAYMENT_METHODS.WEBPAY)}
                    >
                        <span className={styles.methodIcon}>🏦</span>
                        <span className={styles.methodInfo}>
                            <span className={styles.methodTitleRow}>
                                <strong>Webpay Plus</strong>
                                {webpayPromo && (
                                    <span className={styles.promoPill}>
                                        −{webpayPromo.porcentajeDescuento}%
                                    </span>
                                )}
                            </span>
                            <small>Transbank · Chile</small>
                        </span>
                    </button>
                )}

                <button
                    type="button"
                    className={clsx(
                        styles.method,
                        paymentMethod === PAYMENT_METHODS.BANK_TRANSFER && styles.methodActive
                    )}
                    onClick={() => setPaymentMethod(PAYMENT_METHODS.BANK_TRANSFER)}
                >
                    <span className={styles.methodIcon}>🏛️</span>
                    <span className={styles.methodInfo}>
                        <span className={styles.methodTitleRow}>
                            <strong>Transferencia bancaria</strong>
                            {transferPromo && (
                                <span className={styles.promoPill}>
                                    −{transferPromo.porcentajeDescuento}%
                                </span>
                            )}
                        </span>
                        <small>Depósito · Pago pendiente, enviar comprobante</small>
                    </span>
                </button>

                {!isContraEntregaDisabled ? (
                    <button
                        type="button"
                        className={clsx(
                            styles.method,
                            paymentMethod === PAYMENT_METHODS.CONTRA_ENTREGA && styles.methodActive
                        )}
                        onClick={() => setPaymentMethod(PAYMENT_METHODS.CONTRA_ENTREGA)}
                    >
                        <span className={styles.methodIcon}>✉️</span>
                        <span className={styles.methodInfo}>
                            <span className={styles.methodTitleRow}>
                                <strong>Contra entrega</strong>
                                {contraEntregaPromo && (
                                    <span className={styles.promoPill}>
                                        −{contraEntregaPromo.porcentajeDescuento}%
                                    </span>
                                )}
                            </span>
                            <small>Entrega en destino · Pago al recibir el pedido</small>
                        </span>
                    </button>
                ) : (
                    <div className={styles.methodDisabled}>
                        <span className={styles.methodIcon}>✉️</span>
                        <span className={styles.methodInfo}>
                            <strong>Contra entrega</strong>
                            <span className={styles.expressBadge}>
                                {isPickup
                                    ? 'No aplica para retiro en tienda'
                                    : 'No aplica para contra entrega'}
                            </span>
                        </span>
                    </div>
                )}
            </div>

            {activePromo && (
                <p className={styles.activePromoBanner} role="status">
                    🎉 {formatPaymentPromoCap(activePromo)}
                </p>
            )}

            {paymentMethod === PAYMENT_METHODS.QPAYPRO && <SimulatedQPayProForm />}
            {paymentMethod === PAYMENT_METHODS.WEBPAY && <SimulatedWebpayForm />}
            {paymentMethod === PAYMENT_METHODS.BANK_TRANSFER && <SimulatedBankTransferForm />}
            {paymentMethod === PAYMENT_METHODS.CONTRA_ENTREGA && <ContraEntregaForm />}
        </div>
    );
}
