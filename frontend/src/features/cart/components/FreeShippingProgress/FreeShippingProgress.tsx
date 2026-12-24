import clsx from 'clsx';
import { formatCurrency } from '@/utils/format';
import styles from './FreeShippingProgress.module.css';

type FreeShippingProgressProps = {
    cartTotal: number;
    tieneEnvioGratisPromocional: boolean;
    motivoEnvioGratis: string | null;
    montoFaltanteEnvioGratis: number | null;
    compact?: boolean;
};

export default function FreeShippingProgress({
    cartTotal,
    tieneEnvioGratisPromocional,
    motivoEnvioGratis,
    montoFaltanteEnvioGratis,
    compact = false,
}: FreeShippingProgressProps) {
    const unlocked =
        tieneEnvioGratisPromocional ||
        (montoFaltanteEnvioGratis !== null && montoFaltanteEnvioGratis <= 0);
    const hasMissingAmount =
        !unlocked && montoFaltanteEnvioGratis !== null && montoFaltanteEnvioGratis > 0;

    if (!unlocked && !hasMissingAmount) {
        return null;
    }

    const max = unlocked
        ? 100
        : Math.max(cartTotal + (montoFaltanteEnvioGratis ?? 0), 1);
    const value = unlocked ? 100 : Math.min(Math.max(cartTotal, 0), max);

    return (
        <div
            className={clsx(
                styles.root,
                unlocked && styles.unlocked,
                compact && styles.compact
            )}
        >
            <p className={styles.message} role="status" aria-live="polite">
                {unlocked ? (
                    <>
                        <span aria-hidden="true">🚚</span>{' '}
                        <strong>¡Tienes envío gratis!</strong>
                        {motivoEnvioGratis ? (
                            <span className={styles.reason}> · {motivoEnvioGratis}</span>
                        ) : null}
                    </>
                ) : (
                    <>
                        <span aria-hidden="true">🚚</span> Te faltan{' '}
                        <strong>{formatCurrency(montoFaltanteEnvioGratis ?? 0)}</strong> para
                        obtener <strong>envío gratis</strong>
                    </>
                )}
            </p>
            <progress
                className={clsx(styles.progress, unlocked && styles.progressUnlocked)}
                value={value}
                max={max}
                aria-label="Progreso para envío gratis"
            />
        </div>
    );
}
