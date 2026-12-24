import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useConfig } from '@/app/providers';
import { Button, FormField, Input, Select } from '@/components/ui';
import type {
    CreatePaymentPromotionRequest,
    PaymentPromotionApi,
    UpdatePaymentPromotionRequest,
} from '../../types';
import styles from '../PromotionModalForm/PromotionModalForm.module.css';

const paymentPromoFormSchema = z
    .object({
        nombre: z.string().trim().min(1, 'El nombre es obligatorio').max(150),
        descripcion: z.string().max(1000).optional(),
        metodoPagoCodigo: z.string().trim().min(1, 'Selecciona un método de pago'),
        porcentajeDescuento: z.coerce
            .number()
            .positive('Debe ser mayor a 0')
            .max(100, 'No puede exceder 100%'),
        montoMinimoCompra: z.string().optional(),
        montoMaximoDescuento: z.string().optional(),
        fechaInicio: z.string().min(1, 'La fecha de inicio es obligatoria'),
        fechaFin: z.string().min(1, 'La fecha de fin es obligatoria'),
        aplicaSobreOfertas: z.boolean(),
        aplicaConCupon: z.boolean(),
        activo: z.boolean(),
    })
    .refine((d) => new Date(d.fechaFin) > new Date(d.fechaInicio), {
        message: 'La fecha de fin debe ser posterior a la de inicio',
        path: ['fechaFin'],
    });

type PaymentPromoFormValues = z.infer<typeof paymentPromoFormSchema>;

const PAYMENT_METHOD_OPTIONS = [
    { value: 'TRANSFERENCIA', label: 'Transferencia bancaria (TRANSFERENCIA)' },
    { value: 'WEBPAY', label: 'Webpay Plus (WEBPAY)' },
    { value: 'QPAYPRO', label: 'QPayPro (QPAYPRO)' },
    { value: 'CONTRA_ENTREGA', label: 'Contra entrega (CONTRA_ENTREGA)' },
    { value: 'STRIPE', label: 'Stripe (STRIPE)' },
    { value: 'MERCADO_PAGO', label: 'Mercado Pago (MERCADO_PAGO)' },
];

function formatDateToLocalInput(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toDateTimeLocal(iso?: string | null): string {
    if (!iso) return '';
    return iso.slice(0, 16);
}

function toBackendLocalDateTime(val: string): string {
    return val.length === 16 ? `${val}:00` : val;
}

function parseOptionalNumber(val?: string): number | null {
    if (!val || !val.trim()) return null;
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? n : null;
}

export type PaymentPromotionModalFormProps = {
    isOpen: boolean;
    promoToEdit: PaymentPromotionApi | null;
    isSaving: boolean;
    onClose: () => void;
    onSave: (
        payload: CreatePaymentPromotionRequest | UpdatePaymentPromotionRequest
    ) => Promise<boolean>;
};

export function PaymentPromotionModalForm({
    isOpen,
    promoToEdit,
    isSaving,
    onClose,
    onSave,
}: PaymentPromotionModalFormProps) {
    const { moneda: activeCurrency } = useConfig();

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<PaymentPromoFormValues>({
        resolver: zodResolver(paymentPromoFormSchema) as never,
        defaultValues: {
            nombre: '',
            descripcion: '',
            metodoPagoCodigo: 'TRANSFERENCIA',
            porcentajeDescuento: 5,
            montoMinimoCompra: '',
            montoMaximoDescuento: '',
            fechaInicio: '',
            fechaFin: '',
            aplicaSobreOfertas: true,
            aplicaConCupon: true,
            activo: true,
        },
    });

    useEffect(() => {
        if (!isOpen) return;
        if (promoToEdit) {
            reset({
                nombre: promoToEdit.nombre,
                descripcion: promoToEdit.descripcion ?? '',
                metodoPagoCodigo: promoToEdit.metodoPagoCodigo,
                porcentajeDescuento: promoToEdit.porcentajeDescuento,
                montoMinimoCompra:
                    promoToEdit.montoMinimoCompra != null
                        ? String(promoToEdit.montoMinimoCompra)
                        : '',
                montoMaximoDescuento:
                    promoToEdit.montoMaximoDescuento != null
                        ? String(promoToEdit.montoMaximoDescuento)
                        : '',
                fechaInicio: toDateTimeLocal(promoToEdit.fechaInicio),
                fechaFin: toDateTimeLocal(promoToEdit.fechaFin),
                aplicaSobreOfertas: promoToEdit.aplicaSobreOfertas ?? true,
                aplicaConCupon: promoToEdit.aplicaConCupon ?? true,
                activo: promoToEdit.activo,
            });
        } else {
            const now = new Date();
            const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
            reset({
                nombre: '',
                descripcion: '',
                metodoPagoCodigo: 'TRANSFERENCIA',
                porcentajeDescuento: 5,
                montoMinimoCompra: '',
                montoMaximoDescuento: '',
                fechaInicio: formatDateToLocalInput(now),
                fechaFin: formatDateToLocalInput(nextMonth),
                aplicaSobreOfertas: true,
                aplicaConCupon: true,
                activo: true,
            });
        }
    }, [isOpen, promoToEdit, reset]);

    if (!isOpen) return null;

    const onSubmit = async (values: PaymentPromoFormValues) => {
        const minCompra = parseOptionalNumber(values.montoMinimoCompra);
        const maxDesc = parseOptionalNumber(values.montoMaximoDescuento);
        const payload: CreatePaymentPromotionRequest = {
            nombre: values.nombre.trim(),
            descripcion: values.descripcion?.trim() || null,
            metodoPagoCodigo: values.metodoPagoCodigo,
            porcentajeDescuento: Number(values.porcentajeDescuento),
            moneda: minCompra !== null || maxDesc !== null ? activeCurrency.codigo : null,
            montoMinimoCompra: minCompra,
            montoMaximoDescuento: maxDesc,
            fechaInicio: toBackendLocalDateTime(values.fechaInicio),
            fechaFin: toBackendLocalDateTime(values.fechaFin),
            aplicaSobreOfertas: values.aplicaSobreOfertas,
            aplicaConCupon: values.aplicaConCupon,
            activo: values.activo,
        };

        const ok = await onSave(payload);
        if (ok) onClose();
    };

    return (
        <div className={styles.overlay} role="presentation" onClick={() => !isSaving && onClose()}>
            <div
                className={styles.modal}
                role="dialog"
                aria-modal="true"
                aria-labelledby="payment-promo-modal-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className={styles.header}>
                    <h2 id="payment-promo-modal-title">
                        {promoToEdit
                            ? 'Editar Promoción de Medio de Pago'
                            : 'Nueva Promoción de Medio de Pago'}
                    </h2>
                    <button
                        type="button"
                        className={styles.closeBtn}
                        aria-label="Cerrar modal de promoción de pago"
                        onClick={onClose}
                        disabled={isSaving}
                    >
                        ×
                    </button>
                </div>

                <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
                    <div className={styles.grid}>
                        <FormField
                            label="Nombre de la promoción"
                            htmlFor="pp-nombre"
                            error={errors.nombre?.message}
                        >
                            <Input
                                id="pp-nombre"
                                {...register('nombre')}
                                placeholder="Ej. 5% Transferencia Bancaria"
                            />
                        </FormField>

                        <FormField
                            label="Método de pago"
                            htmlFor="pp-metodo"
                            error={errors.metodoPagoCodigo?.message}
                        >
                            <Select id="pp-metodo" {...register('metodoPagoCodigo')}>
                                {PAYMENT_METHOD_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </Select>
                        </FormField>

                        <FormField
                            label="Porcentaje de descuento (%)"
                            htmlFor="pp-porcentaje"
                            error={errors.porcentajeDescuento?.message}
                        >
                            <Input
                                id="pp-porcentaje"
                                type="number"
                                step="any"
                                {...register('porcentajeDescuento')}
                            />
                        </FormField>

                        <FormField
                            label={`Tope máximo de descuento (${activeCurrency.codigo}, opcional)`}
                            htmlFor="pp-max"
                        >
                            <Input
                                id="pp-max"
                                type="number"
                                step="any"
                                {...register('montoMaximoDescuento')}
                                placeholder="Sin tope"
                            />
                        </FormField>

                        <FormField
                            label={`Monto mínimo de compra (${activeCurrency.codigo}, opcional)`}
                            htmlFor="pp-min"
                        >
                            <Input
                                id="pp-min"
                                type="number"
                                step="any"
                                {...register('montoMinimoCompra')}
                                placeholder="Sin mínimo"
                            />
                        </FormField>

                        <FormField label="Descripción (opcional)" htmlFor="pp-desc">
                            <Input
                                id="pp-desc"
                                {...register('descripcion')}
                                placeholder="Aplica sobre el subtotal neto"
                            />
                        </FormField>

                        <FormField
                            label="Fecha inicio"
                            htmlFor="pp-inicio"
                            error={errors.fechaInicio?.message}
                        >
                            <Input id="pp-inicio" type="datetime-local" {...register('fechaInicio')} />
                        </FormField>

                        <FormField
                            label="Fecha fin"
                            htmlFor="pp-fin"
                            error={errors.fechaFin?.message}
                        >
                            <Input id="pp-fin" type="datetime-local" {...register('fechaFin')} />
                        </FormField>
                    </div>

                    <div className={styles.grid}>
                        <label className={styles.checkboxRow}>
                            <input type="checkbox" {...register('aplicaSobreOfertas')} />
                            <span>Acumulable con ofertas de catálogo</span>
                        </label>
                        <label className={styles.checkboxRow}>
                            <input type="checkbox" {...register('aplicaConCupon')} />
                            <span>Acumulable con cupones</span>
                        </label>
                        <label className={styles.checkboxRow}>
                            <input type="checkbox" {...register('activo')} />
                            <span>Promoción activa</span>
                        </label>
                    </div>

                    <div className={styles.footer}>
                        <Button type="button" variant="secondary" onClick={onClose} disabled={isSaving}>
                            Cancelar
                        </Button>
                        <Button type="submit" variant="primary" disabled={isSaving}>
                            {isSaving ? 'Guardando...' : promoToEdit ? 'Guardar cambios' : 'Crear promoción'}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
