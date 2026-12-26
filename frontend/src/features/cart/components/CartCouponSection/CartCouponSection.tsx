import { useId, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/utils/format';
import type { CartActionResult, CartBenefitApi } from '../../types';
import styles from './CartCouponSection.module.css';

type CartCouponSectionProps = {
    beneficioAplicado: CartBenefitApi | null;
    descuentoCupon: number;
    loading: boolean;
    onApplyCoupon: (codigo: string) => Promise<CartActionResult>;
    onRemoveCoupon: () => Promise<CartActionResult>;
    onSuccessMessage?: (message: string) => void;
    onErrorMessage?: (message: string) => void;
    compact?: boolean;
};

export default function CartCouponSection({
    beneficioAplicado,
    descuentoCupon,
    loading,
    onApplyCoupon,
    onRemoveCoupon,
    onSuccessMessage,
    onErrorMessage,
    compact = false,
}: CartCouponSectionProps) {
    const inputId = useId();
    const [code, setCode] = useState('');
    const [inlineError, setInlineError] = useState<string | null>(null);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const normalized = code.trim().toUpperCase();
        if (!normalized) {
            setInlineError('Ingresa un código de descuento');
            return;
        }
        setInlineError(null);
        const result = await onApplyCoupon(normalized);
        if (result.success) {
            setCode('');
            onSuccessMessage?.(`Cupón ${normalized} aplicado`);
        } else {
            const msg = result.error || 'No se pudo aplicar el cupón';
            setInlineError(msg);
            onErrorMessage?.(msg);
        }
    };

    const handleRemove = async () => {
        setInlineError(null);
        const result = await onRemoveCoupon();
        if (result.success) {
            onSuccessMessage?.('Cupón quitado del carrito');
        } else {
            const msg = result.error || 'No se pudo quitar el cupón';
            setInlineError(msg);
            onErrorMessage?.(msg);
        }
    };

    return (
        <div className={clsx(styles.root, compact && styles.compact)}>
            {beneficioAplicado && (
                <div className={styles.benefitPill} role="status" aria-live="polite">
                    <div className={styles.benefitLeft}>
                        <span
                            className={clsx('material-symbols-outlined', styles.tagIcon)}
                            aria-hidden="true"
                        >
                            sell
                        </span>
                        <span className={styles.codeLabel}>
                            {beneficioAplicado.automatico
                                ? 'Automático'
                                : beneficioAplicado.codigo || 'Cupón'}
                        </span>
                    </div>

                    <div className={styles.benefitRight}>
                        <span className={styles.benefitValue}>
                            {descuentoCupon > 0 && `−${formatCurrency(descuentoCupon)}`}
                            {descuentoCupon > 0 && beneficioAplicado.otorgaEnvioGratis && ' · '}
                            {beneficioAplicado.otorgaEnvioGratis && 'Envío gratis'}
                        </span>
                        {!beneficioAplicado.automatico && (
                            <button
                                type="button"
                                className={styles.removeBtn}
                                onClick={handleRemove}
                                disabled={loading}
                                aria-label="Quitar cupón aplicado"
                                title="Quitar cupón"
                            >
                                ×
                            </button>
                        )}
                    </div>
                </div>
            )}

            <details className={styles.details}>
                <summary className={styles.summary}>
                    <span
                        className={clsx('material-symbols-outlined', styles.summaryIcon)}
                        aria-hidden="true"
                    >
                        confirmation_number
                    </span>
                    <span>
                        {beneficioAplicado && !beneficioAplicado.automatico
                            ? 'Cambiar código de descuento'
                            : '¿Tienes un código de descuento?'}
                    </span>
                </summary>
                <form className={styles.form} onSubmit={handleSubmit} noValidate>
                    <label htmlFor={inputId} className={styles.srOnly}>
                        Código de descuento
                    </label>
                    <input
                        id={inputId}
                        type="text"
                        className={styles.input}
                        value={code}
                        onChange={(e) => {
                            setCode(e.target.value);
                            if (inlineError) setInlineError(null);
                        }}
                        autoComplete="off"
                        disabled={loading}
                    />
                    <Button
                        type="submit"
                        variant="secondary"
                        className={styles.applyBtn}
                        disabled={loading || !code.trim()}
                    >
                        {loading ? 'Aplicando…' : 'Aplicar'}
                    </Button>
                </form>
                {inlineError && (
                    <p className={styles.error} role="alert">
                        {inlineError}
                    </p>
                )}
            </details>
        </div>
    );
}
