import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { formatCurrency, formatDateTime } from '@/utils/format';
import { useAdminPacks } from '../../hooks/useAdminPacks';
import type { CreatePackRequest, PackApi, PromotionStatus, UpdatePackRequest } from '../../types';
import { PackModalForm } from './PackModalForm';
import viewStyles from '../AdminPromotionsView/AdminPromotionsView.module.css';
import tableStyles from '../AdminPromotionsTable/AdminPromotionsTable.module.css';

export type AdminPacksPanelProps = {
    statusFilter?: PromotionStatus;
    isCreateOpen: boolean;
    onCloseCreate: () => void;
};

export function AdminPacksPanel({
    statusFilter,
    isCreateOpen,
    onCloseCreate,
}: AdminPacksPanelProps) {
    const { packs, loading, error, saving, createPack, updatePack, toggleEstado, deletePack } =
        useAdminPacks(statusFilter);

    const [packToEdit, setPackToEdit] = useState<PackApi | null>(null);
    const [packToDelete, setPackToDelete] = useState<PackApi | null>(null);

    const stats = useMemo(() => {
        const total = packs.length;
        const vigentes = packs.filter((p) => p.estadoVigencia === 'VIGENTE').length;
        const disponibles = packs.filter((p) => p.disponible).length;
        return { total, vigentes, disponibles };
    }, [packs]);

    const isModalOpen = isCreateOpen || packToEdit !== null;

    const handleCloseModal = () => {
        setPackToEdit(null);
        onCloseCreate();
    };

    const handleSave = async (
        payload: CreatePackRequest | UpdatePackRequest
    ): Promise<boolean> => {
        if (packToEdit) {
            return updatePack(packToEdit.id, payload);
        }
        return createPack(payload);
    };

    const handleConfirmDelete = async () => {
        if (!packToDelete) return;
        const ok = await deletePack(packToDelete.id);
        if (ok) setPackToDelete(null);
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
                    <span>Con stock disponible:</span>
                    <span className={viewStyles.statValue} style={{ color: '#93c5fd' }}>
                        {stats.disponibles}
                    </span>
                </div>
            </div>

            {error && (
                <div className={viewStyles.errorState} role="alert">
                    <p>{error}</p>
                </div>
            )}

            <div className={tableStyles.tableWrap} role="region" aria-label="Tabla de packs" tabIndex={0}>
                {loading ? (
                    <p style={{ padding: '1.5rem', color: 'var(--muted)' }}>Cargando packs...</p>
                ) : packs.length === 0 ? (
                    <p style={{ padding: '1.5rem', color: 'var(--muted)' }}>
                        No hay packs registrados para el filtro seleccionado.
                    </p>
                ) : (
                    <table className={tableStyles.table}>
                        <thead>
                            <tr>
                                <th scope="col">Pack</th>
                                <th scope="col">Descuento</th>
                                <th scope="col">Precio / Ahorro</th>
                                <th scope="col">Ítems / Stock</th>
                                <th scope="col">Vigencia</th>
                                <th scope="col">Estado</th>
                                <th scope="col">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {packs.map((pack) => (
                                <tr key={pack.id}>
                                    <td>
                                        <div className={tableStyles.nameCell}>
                                            <span className={tableStyles.promoName}>{pack.nombre}</span>
                                            {pack.descripcion && (
                                                <span className={tableStyles.promoDesc}>
                                                    {pack.descripcion}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td>
                                        <span className={tableStyles.discountPill}>
                                            {pack.tipoDescuento === 'PORCENTAJE'
                                                ? `−${pack.valorDescuento}%`
                                                : `−${formatCurrency(pack.valorDescuento)}`}
                                        </span>
                                    </td>
                                    <td>
                                        <div className={tableStyles.dateCell}>
                                            <strong style={{ color: 'var(--text)' }}>
                                                {formatCurrency(pack.precioPackFinal)}
                                            </strong>
                                            <span>Ahorra {formatCurrency(pack.montoAhorro)}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div className={tableStyles.dateCell}>
                                            <span>{pack.items.length} productos</span>
                                            <span>Stock pack: {pack.stockDisponiblePack}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div className={tableStyles.dateCell}>
                                            <span>{formatDateTime(pack.fechaInicio)}</span>
                                            <span>{formatDateTime(pack.fechaFin)}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <span className={tableStyles.scopeTag}>{pack.estadoVigencia}</span>
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                disabled={saving}
                                                onClick={() => setPackToEdit(pack)}
                                            >
                                                Editar
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                disabled={saving}
                                                onClick={() => void toggleEstado(pack.id)}
                                            >
                                                {pack.activo ? 'Pausar' : 'Activar'}
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outlineDanger"
                                                disabled={saving}
                                                onClick={() => setPackToDelete(pack)}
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

            <PackModalForm
                isOpen={isModalOpen}
                packToEdit={packToEdit}
                isSaving={saving}
                onClose={handleCloseModal}
                onSave={handleSave}
            />

            {packToDelete && (
                <div
                    className={viewStyles.confirmOverlay}
                    role="presentation"
                    onClick={() => !saving && setPackToDelete(null)}
                >
                    <div
                        className={viewStyles.confirmDialog}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-pack-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 id="delete-pack-title">Eliminar pack</h2>
                        <p>
                            ¿Seguro que deseas eliminar el pack <strong>{packToDelete.nombre}</strong>?
                        </p>
                        <div className={viewStyles.confirmActions}>
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setPackToDelete(null)}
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
