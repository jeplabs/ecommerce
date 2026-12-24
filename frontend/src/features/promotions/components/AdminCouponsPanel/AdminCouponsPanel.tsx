import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { formatCurrency, formatDateTime } from '@/utils/format';
import { useAdminCoupons } from '../../hooks/useAdminCoupons';
import type {
    CouponApi,
    CreateCouponRequest,
    PromotionStatus,
    UpdateCouponRequest,
} from '../../types';
import { CouponModalForm } from './CouponModalForm';
import viewStyles from '../AdminPromotionsView/AdminPromotionsView.module.css';
import tableStyles from '../AdminPromotionsTable/AdminPromotionsTable.module.css';

export type AdminCouponsPanelProps = {
    statusFilter?: PromotionStatus;
    isCreateOpen: boolean;
    onCloseCreate: () => void;
};

export function AdminCouponsPanel({
    statusFilter,
    isCreateOpen,
    onCloseCreate,
}: AdminCouponsPanelProps) {
    const {
        coupons,
        loading,
        error,
        saving,
        createCoupon,
        updateCoupon,
        toggleEstado,
        deleteCoupon,
    } = useAdminCoupons(statusFilter);

    const [couponToEdit, setCouponToEdit] = useState<CouponApi | null>(null);
    const [couponToDelete, setCouponToDelete] = useState<CouponApi | null>(null);

    const stats = useMemo(() => {
        const total = coupons.length;
        const vigentes = coupons.filter((c) => c.estadoVigencia === 'VIGENTE').length;
        const automaticos = coupons.filter((c) => c.aplicacionAutomatica).length;
        return { total, vigentes, automaticos };
    }, [coupons]);

    const isModalOpen = isCreateOpen || couponToEdit !== null;

    const handleCloseModal = () => {
        setCouponToEdit(null);
        onCloseCreate();
    };

    const handleSave = async (
        payload: CreateCouponRequest | UpdateCouponRequest
    ): Promise<boolean> => {
        if (couponToEdit) {
            return updateCoupon(couponToEdit.id, payload);
        }
        return createCoupon(payload);
    };

    const handleConfirmDelete = async () => {
        if (!couponToDelete) return;
        const ok = await deleteCoupon(couponToDelete.id);
        if (ok) setCouponToDelete(null);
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
                    <span>Reglas automáticas:</span>
                    <span className={viewStyles.statValue} style={{ color: '#93c5fd' }}>
                        {stats.automaticos}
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
                aria-label="Tabla de cupones y reglas"
                tabIndex={0}
            >
                {loading ? (
                    <p style={{ padding: '1.5rem', color: 'var(--muted)' }}>
                        Cargando cupones y reglas...
                    </p>
                ) : coupons.length === 0 ? (
                    <p style={{ padding: '1.5rem', color: 'var(--muted)' }}>
                        No hay cupones ni reglas automáticas para el filtro seleccionado.
                    </p>
                ) : (
                    <table className={tableStyles.table}>
                        <thead>
                            <tr>
                                <th scope="col">Cupón / Regla</th>
                                <th scope="col">Beneficio</th>
                                <th scope="col">Usos</th>
                                <th scope="col">Vigencia</th>
                                <th scope="col">Estado</th>
                                <th scope="col">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {coupons.map((coupon) => (
                                <tr key={coupon.id}>
                                    <td>
                                        <div className={tableStyles.nameCell}>
                                            <span className={tableStyles.promoName}>
                                                {coupon.aplicacionAutomatica
                                                    ? `[Automática] ${coupon.nombre}`
                                                    : `${coupon.codigo} — ${coupon.nombre}`}
                                            </span>
                                            {coupon.descripcion && (
                                                <span className={tableStyles.promoDesc}>
                                                    {coupon.descripcion}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td>
                                        <span className={tableStyles.discountPill}>
                                            {coupon.tipoBeneficio === 'ENVIO_GRATIS'
                                                ? 'Envío gratis'
                                                : coupon.tipoBeneficio === 'PORCENTAJE'
                                                  ? `−${coupon.valor ?? 0}%`
                                                  : `−${formatCurrency(coupon.valor ?? 0)}`}
                                        </span>
                                    </td>
                                    <td>
                                        <div className={tableStyles.dateCell}>
                                            <span>
                                                {coupon.usosActuales}
                                                {coupon.maxUsosTotales != null
                                                    ? ` / ${coupon.maxUsosTotales}`
                                                    : ' / ∞'}
                                            </span>
                                            {coupon.montoMinimoCompra != null && (
                                                <span>
                                                    Mín. {formatCurrency(coupon.montoMinimoCompra)}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td>
                                        <div className={tableStyles.dateCell}>
                                            <span>{formatDateTime(coupon.fechaInicio)}</span>
                                            <span>{formatDateTime(coupon.fechaFin)}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <span className={tableStyles.scopeTag}>
                                            {coupon.estadoVigencia}
                                        </span>
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                disabled={saving}
                                                onClick={() => setCouponToEdit(coupon)}
                                            >
                                                Editar
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                disabled={saving}
                                                onClick={() => void toggleEstado(coupon.id)}
                                            >
                                                {coupon.activo ? 'Pausar' : 'Activar'}
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outlineDanger"
                                                disabled={saving}
                                                onClick={() => setCouponToDelete(coupon)}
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

            <CouponModalForm
                isOpen={isModalOpen}
                couponToEdit={couponToEdit}
                isSaving={saving}
                onClose={handleCloseModal}
                onSave={handleSave}
            />

            {couponToDelete && (
                <div
                    className={viewStyles.confirmOverlay}
                    role="presentation"
                    onClick={() => !saving && setCouponToDelete(null)}
                >
                    <div
                        className={viewStyles.confirmDialog}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-coupon-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 id="delete-coupon-title">Eliminar cupón / regla</h2>
                        <p>
                            ¿Seguro que deseas eliminar{' '}
                            <strong>{couponToDelete.codigo || couponToDelete.nombre}</strong>?
                        </p>
                        <div className={viewStyles.confirmActions}>
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setCouponToDelete(null)}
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
