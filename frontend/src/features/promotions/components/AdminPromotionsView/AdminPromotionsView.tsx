import { useCallback, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { Button } from '@/components/ui/Button';
import { useAdminPromotions } from '../../hooks/useAdminPromotions';
import {
    ADMIN_PROMOTION_TABS,
    ADMIN_PROMOTION_TAB_META,
    adminPromotionTabFromPathname,
    adminPromotionTabPath,
    type AdminPromotionTab,
} from '../../lib/promotion-tabs';
import { AdminPromotionsTable } from '../AdminPromotionsTable/AdminPromotionsTable';
import { PromotionModalForm } from '../PromotionModalForm/PromotionModalForm';
import { AdminPacksPanel } from '../AdminPacksPanel/AdminPacksPanel';
import { AdminCouponsPanel } from '../AdminCouponsPanel/AdminCouponsPanel';
import { AdminPaymentPromotionsPanel } from '../AdminPaymentPromotionsPanel/AdminPaymentPromotionsPanel';
import type {
    CreatePromotionRequest,
    PromotionApi,
    PromotionStatus,
    UpdatePromotionRequest,
} from '../../types';
import styles from './AdminPromotionsView.module.css';

const FILTER_OPTIONS: { value: PromotionStatus | undefined; label: string }[] = [
    { value: undefined, label: 'Todas' },
    { value: 'VIGENTE', label: 'Vigentes' },
    { value: 'PROGRAMADA', label: 'Programadas' },
    { value: 'EXPIRADA', label: 'Expiradas' },
    { value: 'INACTIVA', label: 'Inactivas' },
];

export function AdminPromotionsView() {
    const location = useLocation();
    const navigate = useNavigate();
    const activeTab = adminPromotionTabFromPathname(location.pathname);
    const tabMeta = ADMIN_PROMOTION_TAB_META[activeTab];

    const [statusFilter, setStatusFilter] = useState<PromotionStatus | undefined>(undefined);
    const [isCreateOpen, setIsCreateOpen] = useState(false);

    const handleSelectTab = useCallback(
        (tab: AdminPromotionTab) => {
            setIsCreateOpen(false);
            navigate(adminPromotionTabPath(tab));
        },
        [navigate]
    );

    const {
        promotions,
        loading,
        error,
        saving,
        createPromotion,
        updatePromotion,
        toggleEstado,
        deletePromotion,
    } = useAdminPromotions(statusFilter);

    const [promotionToEdit, setPromotionToEdit] = useState<PromotionApi | null>(null);
    const [promotionToDelete, setPromotionToDelete] = useState<PromotionApi | null>(null);

    const stats = useMemo(() => {
        const total = promotions.length;
        const vigentes = promotions.filter((p) => p.estadoVigencia === 'VIGENTE').length;
        const programadas = promotions.filter((p) => p.estadoVigencia === 'PROGRAMADA').length;
        return { total, vigentes, programadas };
    }, [promotions]);

    const isCatalogModalOpen = (activeTab === 'catalogo' && isCreateOpen) || promotionToEdit !== null;

    const handleOpenCreate = () => {
        setPromotionToEdit(null);
        setIsCreateOpen(true);
    };

    const handleOpenEdit = (promo: PromotionApi) => {
        setPromotionToEdit(promo);
    };

    const handleSave = async (
        payload: CreatePromotionRequest | UpdatePromotionRequest
    ): Promise<boolean> => {
        if (promotionToEdit) {
            return updatePromotion(promotionToEdit.id, payload);
        }
        return createPromotion(payload);
    };

    const handleConfirmDelete = async () => {
        if (!promotionToDelete) return;
        const ok = await deletePromotion(promotionToDelete.id);
        if (ok) {
            setPromotionToDelete(null);
        }
    };

    return (
        <section className={styles.page} aria-label="Gestión de Promociones y Descuentos">
            <header className={styles.header}>
                <div className={styles.titleArea}>
                    <h1 className={styles.headerTitle}>Promociones y Descuentos</h1>
                    <p className={styles.lead}>{tabMeta.description}</p>
                </div>
                <Button type="button" variant="primary" onClick={handleOpenCreate}>
                    {tabMeta.createLabel}
                </Button>
            </header>

            <div
                className={styles.sectionTabs}
                role="tablist"
                aria-label="Módulos de promociones"
            >
                {ADMIN_PROMOTION_TABS.map((tab) => {
                    const isSelected = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            className={clsx(
                                styles.sectionTab,
                                isSelected && styles.sectionTabActive
                            )}
                            onClick={() => handleSelectTab(tab.id)}
                        >
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            <div className={styles.filterBar} role="group" aria-label="Filtrar por estado de vigencia">
                {FILTER_OPTIONS.map((opt) => (
                    <button
                        key={opt.label}
                        type="button"
                        className={clsx(
                            styles.filterChip,
                            statusFilter === opt.value && styles.filterChipActive
                        )}
                        aria-pressed={statusFilter === opt.value}
                        onClick={() => setStatusFilter(opt.value)}
                    >
                        {opt.label}
                    </button>
                ))}
            </div>

            {activeTab === 'catalogo' && (
                <>
                    <div className={styles.statsBar}>
                        <div className={styles.statItem}>
                            <span>Mostrando:</span>
                            <span className={styles.statValue}>{stats.total}</span>
                        </div>
                        <div className={styles.statItem}>
                            <span>Vigentes:</span>
                            <span className={styles.statValue} style={{ color: '#4ade80' }}>
                                {stats.vigentes}
                            </span>
                        </div>
                        <div className={styles.statItem}>
                            <span>Programadas:</span>
                            <span className={styles.statValue} style={{ color: '#a5b4fc' }}>
                                {stats.programadas}
                            </span>
                        </div>
                    </div>

                    {error && (
                        <div className={styles.errorState} role="alert">
                            <p>{error}</p>
                        </div>
                    )}

                    <AdminPromotionsTable
                        promotions={promotions}
                        loading={loading}
                        saving={saving}
                        onEdit={handleOpenEdit}
                        onToggleEstado={(id) => void toggleEstado(id)}
                        onDelete={(promo) => setPromotionToDelete(promo)}
                    />

                    <PromotionModalForm
                        isOpen={isCatalogModalOpen}
                        promotionToEdit={promotionToEdit}
                        isSaving={saving}
                        onClose={() => {
                            setIsCreateOpen(false);
                            setPromotionToEdit(null);
                        }}
                        onSave={handleSave}
                    />

                    {promotionToDelete && (
                        <div
                            className={styles.confirmOverlay}
                            role="presentation"
                            onClick={() => !saving && setPromotionToDelete(null)}
                        >
                            <div
                                className={styles.confirmDialog}
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="delete-promo-title"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <h2 id="delete-promo-title">Eliminar promoción</h2>
                                <p>
                                    ¿Seguro que deseas eliminar la campaña{' '}
                                    <strong>{promotionToDelete.nombre}</strong>? Los precios de los
                                    productos asociados volverán a su valor normal.
                                </p>
                                <div className={styles.confirmActions}>
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        disabled={saving}
                                        onClick={() => setPromotionToDelete(null)}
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
            )}

            {activeTab === 'packs' && (
                <AdminPacksPanel
                    statusFilter={statusFilter}
                    isCreateOpen={isCreateOpen}
                    onCloseCreate={() => setIsCreateOpen(false)}
                />
            )}

            {activeTab === 'cupones' && (
                <AdminCouponsPanel
                    statusFilter={statusFilter}
                    isCreateOpen={isCreateOpen}
                    onCloseCreate={() => setIsCreateOpen(false)}
                />
            )}

            {activeTab === 'medios-pago' && (
                <AdminPaymentPromotionsPanel
                    statusFilter={statusFilter}
                    isCreateOpen={isCreateOpen}
                    onCloseCreate={() => setIsCreateOpen(false)}
                />
            )}
        </section>
    );
}
