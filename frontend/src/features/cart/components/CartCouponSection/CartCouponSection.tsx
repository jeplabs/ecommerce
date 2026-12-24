import { useId, useState, type FormEvent } from 'react';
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
};

export default function CartCouponSection({
    beneficioAplicado,
    descuentoCupon,
    loading,
    onApplyCoupon,
    onRemoveCoupon,
    onSuccessMessage,
    onErrorMessage,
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
        <div className={styles.root}>
            {beneficioAplicado && (
                <div className={styles.benefitCard} role="status" aria-live="polite">
                    <div className={styles.benefitInfo}>
                        <span
                            className={
                                beneficioAplicado.automatico
                                    ? styles.badgeAuto
                                    : styles.badgeCoupon
                            }
                        >
                            {beneficioAplicado.automatico
                                ? 'Beneficio automático'
                                : beneficioAplicado.codigo || 'Cupón'}
                        </span>
                        <span className={styles.benefitName}>{beneficioAplicado.nombre}</span>
                        <span className={styles.benefitValue}>
                            {descuentoCupon > 0 && `−${formatCurrency(descuentoCupon)}`}
                            {descuentoCupon > 0 && beneficioAplicado.otorgaEnvioGratis && ' · '}
                            {beneficioAplicado.otorgaEnvioGratis && 'Envío gratis'}
                        </span>
                    </div>
                    {!beneficioAplicado.automatico && (
                        <button
                            type="button"
                            className={styles.removeBtn}
                            onClick={handleRemove}
                            disabled={loading}
                            aria-label="Quitar cupón aplicado"
                        >
                            Quitar
                        </button>
                    )}
                </div>
            )}

            <details className={styles.details}>
                <summary className={styles.summary}>
                    {beneficioAplicado && !beneficioAplicado.automatico
                        ? 'Cambiar código de descuento'
                        : '¿Tienes un código de descuento?'}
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
                        placeholder="Ej. BIENVENIDO10"
                        autoComplete="off"
                        disabled={loading}
                    />
                    <Button
                        type="submit"
                        variant="secondary"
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
