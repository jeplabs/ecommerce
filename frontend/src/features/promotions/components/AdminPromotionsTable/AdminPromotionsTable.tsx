import clsx from 'clsx';
import { formatDiscountPercentage } from '@/components/ui/PriceDisplay';
import type { PromotionApi, PromotionStatus } from '../../types';
import styles from './AdminPromotionsTable.module.css';

interface AdminPromotionsTableProps {
    promotions: PromotionApi[];
    loading: boolean;
    saving: boolean;
    onEdit: (promotion: PromotionApi) => void;
    onToggleEstado: (id: number) => void;
    onDelete: (promotion: PromotionApi) => void;
}

const STATUS_LABELS: Record<PromotionStatus, string> = {
    VIGENTE: 'Vigente',
    PROGRAMADA: 'Programada',
    EXPIRADA: 'Expirada',
    INACTIVA: 'Inactiva',
};

const STATUS_CLASS: Record<PromotionStatus, string> = {
    VIGENTE: styles.statusActive,
    PROGRAMADA: styles.statusScheduled,
    EXPIRADA: styles.statusExpired,
    INACTIVA: styles.statusInactive,
};

function formatDateTime(iso: string): string {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleString('es', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function AdminPromotionsTable({
    promotions,
    loading,
    saving,
    onEdit,
    onToggleEstado,
    onDelete,
}: AdminPromotionsTableProps) {
    if (loading) {
        return (
            <div className={styles.stateBox} role="status" aria-live="polite">
                Cargando promociones...
            </div>
        );
    }

    if (promotions.length === 0) {
        return (
            <div className={styles.stateBox}>
                No hay promociones registradas con el filtro actual.
            </div>
        );
    }

    return (
        <div className={styles.tableWrap} role="region" aria-label="Tabla de promociones" tabIndex={0}>
            <table className={styles.table}>
                <thead>
                    <tr>
                        <th scope="col">Campaña</th>
                        <th scope="col">Descuento</th>
                        <th scope="col">Vigencia</th>
                        <th scope="col">Alcance</th>
                        <th scope="col">Estado</th>
                        <th scope="col">Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    {promotions.map((promo) => (
                        <tr key={promo.id}>
                            <td>
                                <div className={styles.nameCell}>
                                    <span className={styles.promoName}>{promo.nombre}</span>
                                    {promo.descripcion && (
                                        <span className={styles.promoDesc}>{promo.descripcion}</span>
                                    )}
                                </div>
                            </td>
                            <td>
                                <span className={styles.discountPill}>
                                    {formatDiscountPercentage(promo.porcentajeDescuento)}
                                </span>
                            </td>
                            <td>
                                <div className={styles.dateCell}>
                                    <span>Inicio: {formatDateTime(promo.fechaInicio)}</span>
                                    <span>Fin: {formatDateTime(promo.fechaFin)}</span>
                                </div>
                            </td>
                            <td>
                                <div className={styles.scopeCell}>
                                    {promo.productos.length > 0 && (
                                        <span className={styles.scopeTag}>
                                            {promo.productos.length}{' '}
                                            {promo.productos.length === 1 ? 'producto' : 'productos'}
                                        </span>
                                    )}
                                    {promo.categorias.length > 0 && (
                                        <span className={styles.scopeTag}>
                                            {promo.categorias.length}{' '}
                                            {promo.categorias.length === 1 ? 'categoría' : 'categorías'}
                                        </span>
                                    )}
                                </div>
                            </td>
                            <td>
                                <span className={clsx(styles.statusBadge, STATUS_CLASS[promo.estadoVigencia])}>
                                    {STATUS_LABELS[promo.estadoVigencia]}
                                </span>
                            </td>
                            <td>
                                <div className={styles.actions}>
                                    <button
                                        type="button"
                                        className={styles.actionBtn}
                                        disabled={saving}
                                        onClick={() => onToggleEstado(promo.id)}
                                        aria-label={
                                            promo.activo
                                                ? `Pausar ${promo.nombre}`
                                                : `Activar ${promo.nombre}`
                                        }
                                    >
                                        {promo.activo ? 'Pausar' : 'Activar'}
                                    </button>
                                    <button
                                        type="button"
                                        className={styles.actionBtn}
                                        disabled={saving}
                                        onClick={() => onEdit(promo)}
                                        aria-label={`Editar ${promo.nombre}`}
                                    >
                                        Editar
                                    </button>
                                    <button
                                        type="button"
                                        className={clsx(styles.actionBtn, styles.dangerBtn)}
                                        disabled={saving}
                                        onClick={() => onDelete(promo)}
                                        aria-label={`Eliminar ${promo.nombre}`}
                                    >
                                        Eliminar
                                    </button>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
