import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { formatCurrency, formatDateTime } from '@/utils/format';
import { useAdminPaymentPromotions } from '../../hooks/useAdminPaymentPromotions';
import type {
    CreatePaymentPromotionRequest,
    PaymentPromotionApi,
    PromotionStatus,
    UpdatePaymentPromotionRequest,
} from '../../types';
import { PaymentPromotionModalForm } from './PaymentPromotionModalForm';
import viewStyles from '../AdminPromotionsView/AdminPromotionsView.module.css';
import tableStyles from '../AdminPromotionsTable/AdminPromotionsTable.module.css';

export type AdminPaymentPromotionsPanelProps = {
    statusFilter?: PromotionStatus;
    isCreateOpen: boolean;
    onCloseCreate: () => void;
};

export function AdminPaymentPromotionsPanel({
    statusFilter,
    isCreateOpen,
    onCloseCreate,
}: AdminPaymentPromotionsPanelProps) {
    const {
        paymentPromotions,
        loading,
        error,
        saving,
        createPaymentPromotion,
        updatePaymentPromotion,
        toggleEstado,
        deletePaymentPromotion,
    } = useAdminPaymentPromotions(statusFilter);

    const [promoToEdit, setPromoToEdit] = useState<PaymentPromotionApi | null>(null);
    const [promoToDelete, setPromoToDelete] = useState<PaymentPromotionApi | null>(null);

    const stats = useMemo(() => {
        const total = paymentPromotions.length;
        const vigentes = paymentPromotions.filter((p) => p.estadoVigencia === 'VIGENTE').length;
        const programadas = paymentPromotions.filter((p) => p.estadoVigencia === 'PROGRAMADA').length;
        return { total, vigentes, programadas };
    }, [paymentPromotions]);

    const isModalOpen = isCreateOpen || promoToEdit !== null;

    const handleCloseModal = () => {
        setPromoToEdit(null);
        onCloseCreate();
    };

    const handleSave = async (
        payload: CreatePaymentPromotionRequest | UpdatePaymentPromotionRequest
    ): Promise<boolean> => {
        if (promoToEdit) {
            return updatePaymentPromotion(promoToEdit.id, payload);
        }
        return createPaymentPromotion(payload);
    };

    const handleConfirmDelete = async () => {
        if (!promoToDelete) return;
        const ok = await deletePaymentPromotion(promoToDelete.id);
        if (ok) setPromoToDelete(null);
    };

    return (
        <>
            <div className={viewStyles.statsBar}>
                <div className={viewStyles.statItem}>
                    <span>Mostrando:</span>
                    <span className={viewStyles.statValue}>{stats.total}</span>
                </div>
                <div className={viewStyles.statItem}>
                    <span>Vigentes:</span>
                    <span className={viewStyles.statValue} style={{ color: '#4ade80' }}>
                        {stats.vigentes}
                    </span>
                </div>
                <div className={viewStyles.statItem}>
                    <span>Programadas:</span>
                    <span className={viewStyles.statValue} style={{ color: '#a5b4fc' }}>
                        {stats.programadas}
                    </span>
                </div>
            </div>

            {error && (
                <div className={viewStyles.errorState} role="alert">
                    <p>{error}</p>
                </div>
            )}

            <div
                className={tableStyles.tableWrap}
                role="region"
                aria-label="Tabla de promociones por medio de pago"
                tabIndex={0}
            >
                {loading ? (
                    <p style={{ padding: '1.5rem', color: 'var(--muted)' }}>
                        Cargando promociones de pago...
                    </p>
                ) : paymentPromotions.length === 0 ? (
                    <p style={{ padding: '1.5rem', color: 'var(--muted)' }}>
                        No hay promociones por medio de pago para el filtro seleccionado.
                    </p>
                ) : (
                    <table className={tableStyles.table}>
                        <thead>
                            <tr>
                                <th scope="col">Promoción</th>
                                <th scope="col">Método de pago</th>
                                <th scope="col">Descuento / Tope</th>
                                <th scope="col">Vigencia</th>
                                <th scope="col">Estado</th>
                                <th scope="col">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paymentPromotions.map((promo) => (
                                <tr key={promo.id}>
                                    <td>
                                        <div className={tableStyles.nameCell}>
                                            <span className={tableStyles.promoName}>{promo.nombre}</span>
                                            {promo.descripcion && (
                                                <span className={tableStyles.promoDesc}>
                                                    {promo.descripcion}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td>
                                        <span className={tableStyles.scopeTag}>
                                            {promo.metodoPagoCodigo}
                                        </span>
                                    </td>
                                    <td>
                                        <div className={tableStyles.dateCell}>
                                            <span className={tableStyles.discountPill}>
                                                −{promo.porcentajeDescuento}%
                                            </span>
                                            {promo.montoMaximoDescuento != null && (
                                                <span>
                                                    Tope {formatCurrency(promo.montoMaximoDescuento)}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td>
                                        <div className={tableStyles.dateCell}>
                                            <span>{formatDateTime(promo.fechaInicio)}</span>
                                            <span>{formatDateTime(promo.fechaFin)}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <span className={tableStyles.scopeTag}>
                                            {promo.estadoVigencia}
                                        </span>
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                disabled={saving}
                                                onClick={() => setPromoToEdit(promo)}
                                            >
                                                Editar
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                disabled={saving}
                                                onClick={() => void toggleEstado(promo.id)}
                                            >
                                                {promo.activo ? 'Pausar' : 'Activar'}
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outlineDanger"
                                                disabled={saving}
                                                onClick={() => setPromoToDelete(promo)}
                                            >
                                                Eliminar
                                            </Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            <PaymentPromotionModalForm
                isOpen={isModalOpen}
                promoToEdit={promoToEdit}
                isSaving={saving}
                onClose={handleCloseModal}
                onSave={handleSave}
            />

            {promoToDelete && (
                <div
                    className={viewStyles.confirmOverlay}
                    role="presentation"
                    onClick={() => !saving && setPromoToDelete(null)}
                >
                    <div
                        className={viewStyles.confirmDialog}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-payment-promo-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 id="delete-payment-promo-title">Eliminar promoción de pago</h2>
                        <p>
                            ¿Seguro que deseas eliminar la promoción{' '}
                            <strong>{promoToDelete.nombre}</strong>?
                        </p>
                        <div className={viewStyles.confirmActions}>
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setPromoToDelete(null)}
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="button"
                                variant="primary"
                                disabled={saving}
                                onClick={handleConfirmDelete}
                            >
                                {saving ? 'Eliminando...' : 'Eliminar'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
