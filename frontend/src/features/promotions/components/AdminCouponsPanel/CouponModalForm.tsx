import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useConfig } from '@/app/providers';
import { Button, FormField, Input, Select } from '@/components/ui';
import type {
    CouponApi,
    CreateCouponRequest,
    UpdateCouponRequest,
} from '../../types';
import styles from '../PromotionModalForm/PromotionModalForm.module.css';

const couponFormSchema = z
    .object({
        aplicacionAutomatica: z.boolean(),
        codigo: z.string().max(50).optional(),
        nombre: z.string().trim().min(1, 'El nombre es obligatorio').max(150),
        descripcion: z.string().max(1000).optional(),
        tipoBeneficio: z.enum(['PORCENTAJE', 'MONTO_FIJO', 'ENVIO_GRATIS']),
        valor: z.string().optional(),
        montoMinimoCompra: z.string().optional(),
        montoMaximoDescuento: z.string().optional(),
        maxUsosTotales: z.string().optional(),
        maxUsosPorUsuario: z.string().optional(),
        aplicaSobreOfertas: z.boolean(),
        incluyeEnvioExpress: z.boolean(),
        soloPrimeraCompra: z.boolean(),
        restringidoAUsuarios: z.boolean(),
        emailsPermitidosTexto: z.string().optional(),
        fechaInicio: z.string().min(1, 'La fecha de inicio es obligatoria'),
        fechaFin: z.string().min(1, 'La fecha de fin es obligatoria'),
        activo: z.boolean(),
    })
    .refine((d) => d.aplicacionAutomatica || Boolean(d.codigo?.trim()), {
        message: 'El código es obligatorio para cupones manuales',
        path: ['codigo'],
    })
    .refine(
        (d) =>
            d.tipoBeneficio === 'ENVIO_GRATIS' ||
            (Boolean(d.valor?.trim()) && Number(d.valor) > 0),
        { message: 'Ingresa un valor mayor a 0', path: ['valor'] }
    )
    .refine(
        (d) =>
            !(
                d.tipoBeneficio === 'PORCENTAJE' &&
                d.valor?.trim() &&
                Number(d.valor) > 100
            ),
        { message: 'El porcentaje no puede exceder 100%', path: ['valor'] }
    )
    .refine((d) => new Date(d.fechaFin) > new Date(d.fechaInicio), {
        message: 'La fecha de fin debe ser posterior a la de inicio',
        path: ['fechaFin'],
    });

type CouponFormValues = z.infer<typeof couponFormSchema>;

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

function parseOptionalPositiveInt(val?: string): number | null {
    if (!val || !val.trim()) return null;
    const n = Math.floor(Number(val));
    return Number.isFinite(n) && n > 0 ? n : null;
}

export type CouponModalFormProps = {
    isOpen: boolean;
    couponToEdit: CouponApi | null;
    isSaving: boolean;
    onClose: () => void;
    onSave: (payload: CreateCouponRequest | UpdateCouponRequest) => Promise<boolean>;
};

export function CouponModalForm({
    isOpen,
    couponToEdit,
    isSaving,
    onClose,
    onSave,
}: CouponModalFormProps) {
    const { moneda: activeCurrency } = useConfig();

    const {
        register,
        handleSubmit,
        reset,
        watch,
        formState: { errors },
    } = useForm<CouponFormValues>({
        resolver: zodResolver(couponFormSchema) as never,
        defaultValues: {
            aplicacionAutomatica: false,
            codigo: '',
            nombre: '',
            descripcion: '',
            tipoBeneficio: 'PORCENTAJE',
            valor: '10',
            montoMinimoCompra: '',
            montoMaximoDescuento: '',
            maxUsosTotales: '',
            maxUsosPorUsuario: '',
            aplicaSobreOfertas: false,
            incluyeEnvioExpress: false,
            soloPrimeraCompra: false,
            restringidoAUsuarios: false,
            emailsPermitidosTexto: '',
            fechaInicio: '',
            fechaFin: '',
            activo: true,
        },
    });

    const aplicacionAutomatica = watch('aplicacionAutomatica');
    const tipoBeneficio = watch('tipoBeneficio');
    const restringidoAUsuarios = watch('restringidoAUsuarios');

    useEffect(() => {
        if (!isOpen) return;
        if (couponToEdit) {
            reset({
                aplicacionAutomatica: couponToEdit.aplicacionAutomatica,
                codigo: couponToEdit.codigo ?? '',
                nombre: couponToEdit.nombre,
                descripcion: couponToEdit.descripcion ?? '',
                tipoBeneficio: couponToEdit.tipoBeneficio,
                valor: couponToEdit.valor != null ? String(couponToEdit.valor) : '',
                montoMinimoCompra:
                    couponToEdit.montoMinimoCompra != null
                        ? String(couponToEdit.montoMinimoCompra)
                        : '',
                montoMaximoDescuento:
                    couponToEdit.montoMaximoDescuento != null
                        ? String(couponToEdit.montoMaximoDescuento)
                        : '',
                maxUsosTotales:
                    couponToEdit.maxUsosTotales != null
                        ? String(couponToEdit.maxUsosTotales)
                        : '',
                maxUsosPorUsuario:
                    couponToEdit.maxUsosPorUsuario != null
                        ? String(couponToEdit.maxUsosPorUsuario)
                        : '',
                aplicaSobreOfertas: couponToEdit.aplicaSobreOfertas,
                incluyeEnvioExpress: couponToEdit.incluyeEnvioExpress,
                soloPrimeraCompra: couponToEdit.soloPrimeraCompra,
                restringidoAUsuarios: couponToEdit.restringidoAUsuarios,
                emailsPermitidosTexto: couponToEdit.emailsPermitidos.join(', '),
                fechaInicio: toDateTimeLocal(couponToEdit.fechaInicio),
                fechaFin: toDateTimeLocal(couponToEdit.fechaFin),
                activo: couponToEdit.activo,
            });
        } else {
            const now = new Date();
            const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
            reset({
                aplicacionAutomatica: false,
                codigo: '',
                nombre: '',
                descripcion: '',
                tipoBeneficio: 'PORCENTAJE',
                valor: '10',
                montoMinimoCompra: '',
                montoMaximoDescuento: '',
                maxUsosTotales: '',
                maxUsosPorUsuario: '',
                aplicaSobreOfertas: false,
                incluyeEnvioExpress: false,
                soloPrimeraCompra: false,
                restringidoAUsuarios: false,
                emailsPermitidosTexto: '',
                fechaInicio: formatDateToLocalInput(now),
                fechaFin: formatDateToLocalInput(nextMonth),
                activo: true,
            });
        }
    }, [isOpen, couponToEdit, reset]);

    if (!isOpen) return null;

    const onSubmit = async (values: CouponFormValues) => {
        const minCompra = parseOptionalNumber(values.montoMinimoCompra);
        const maxDesc = parseOptionalNumber(values.montoMaximoDescuento);
        const valorNum =
            values.tipoBeneficio === 'ENVIO_GRATIS' ? null : parseOptionalNumber(values.valor);
        const needsCurrency =
            values.tipoBeneficio === 'MONTO_FIJO' || minCompra !== null || maxDesc !== null;

        const emailsPermitidos = values.restringidoAUsuarios
            ? (values.emailsPermitidosTexto ?? '')
                  .split(/[\n,;]+/)
                  .map((e) => e.trim().toLowerCase())
                  .filter(Boolean)
            : [];

        const payload: CreateCouponRequest = {
            codigo: values.aplicacionAutomatica
                ? null
                : values.codigo?.trim().toUpperCase() || null,
            aplicacionAutomatica: values.aplicacionAutomatica,
            nombre: values.nombre.trim(),
            descripcion: values.descripcion?.trim() || null,
            tipoBeneficio: values.tipoBeneficio,
            valor: valorNum,
            moneda: needsCurrency ? activeCurrency.codigo : null,
            montoMinimoCompra: minCompra,
            montoMaximoDescuento: maxDesc,
            aplicaSobreOfertas: values.aplicaSobreOfertas,
            incluyeEnvioExpress: values.incluyeEnvioExpress,
            soloPrimeraCompra: values.soloPrimeraCompra,
            restringidoAUsuarios: values.restringidoAUsuarios,
            maxUsosTotales: parseOptionalPositiveInt(values.maxUsosTotales),
            maxUsosPorUsuario: parseOptionalPositiveInt(values.maxUsosPorUsuario),
            fechaInicio: toBackendLocalDateTime(values.fechaInicio),
            fechaFin: toBackendLocalDateTime(values.fechaFin),
            activo: values.activo,
            productoIds: couponToEdit?.productos.map((p) => p.id) ?? [],
            categoriaIds: couponToEdit?.categorias.map((c) => c.id) ?? [],
            emailsPermitidos,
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
                aria-labelledby="coupon-modal-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className={styles.header}>
                    <h2 id="coupon-modal-title">
                        {couponToEdit ? 'Editar Cupón / Regla' : 'Nuevo Cupón o Regla Automática'}
                    </h2>
                    <button
                        type="button"
                        className={styles.closeBtn}
                        aria-label="Cerrar modal de cupón"
                        onClick={onClose}
                        disabled={isSaving}
                    >
                        ×
                    </button>
                </div>

                <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
                    <label className={styles.checkboxRow}>
                        <input type="checkbox" {...register('aplicacionAutomatica')} />
                        <span>Aplicación automática (sin código, se activa sola en el carrito)</span>
                    </label>

                    <div className={styles.grid}>
                        {!aplicacionAutomatica && (
                            <FormField
                                label="Código del cupón"
                                htmlFor="coupon-codigo"
                                error={errors.codigo?.message}
                            >
                                <Input
                                    id="coupon-codigo"
                                    {...register('codigo')}
                                    placeholder="Ej. BIENVENIDO10"
                                />
                            </FormField>
                        )}

                        <FormField
                            label="Nombre de la campaña"
                            htmlFor="coupon-nombre"
                            error={errors.nombre?.message}
                        >
                            <Input
                                id="coupon-nombre"
                                {...register('nombre')}
                                placeholder="Ej. 10% Primera Compra"
                            />
                        </FormField>

                        <FormField
                            label="Tipo de beneficio"
                            htmlFor="coupon-tipo"
                            error={errors.tipoBeneficio?.message}
                        >
                            <Select id="coupon-tipo" {...register('tipoBeneficio')}>
                                <option value="PORCENTAJE">Porcentaje (%)</option>
                                <option value="MONTO_FIJO">Monto fijo ({activeCurrency.codigo})</option>
                                <option value="ENVIO_GRATIS">Envío gratis promocional</option>
                            </Select>
                        </FormField>

                        {tipoBeneficio !== 'ENVIO_GRATIS' && (
                            <FormField
                                label={
                                    tipoBeneficio === 'PORCENTAJE'
                                        ? 'Porcentaje (%)'
                                        : `Monto fijo (${activeCurrency.codigo})`
                                }
                                htmlFor="coupon-valor"
                                error={errors.valor?.message}
                            >
                                <Input
                                    id="coupon-valor"
                                    type="number"
                                    step="any"
                                    {...register('valor')}
                                />
                            </FormField>
                        )}

                        <FormField
                            label={`Monto mínimo de compra (${activeCurrency.codigo}, opcional)`}
                            htmlFor="coupon-min"
                        >
                            <Input
                                id="coupon-min"
                                type="number"
                                step="any"
                                {...register('montoMinimoCompra')}
                                placeholder="Sin mínimo"
                            />
                        </FormField>

                        <FormField
                            label={`Tope máximo de descuento (${activeCurrency.codigo}, opcional)`}
                            htmlFor="coupon-max"
                        >
                            <Input
                                id="coupon-max"
                                type="number"
                                step="any"
                                {...register('montoMaximoDescuento')}
                                placeholder="Sin tope"
                            />
                        </FormField>

                        <FormField label="Límite global de usos (opcional)" htmlFor="coupon-usos-globales">
                            <Input
                                id="coupon-usos-globales"
                                type="number"
                                min={1}
                                {...register('maxUsosTotales')}
                                placeholder="Ilimitado"
                            />
                        </FormField>

                        <FormField label="Límite de usos por cliente (opcional)" htmlFor="coupon-usos-cliente">
                            <Input
                                id="coupon-usos-cliente"
                                type="number"
                                min={1}
                                {...register('maxUsosPorUsuario')}
                                placeholder="Ilimitado"
                            />
                        </FormField>

                        <FormField
                            label="Fecha inicio"
                            htmlFor="coupon-inicio"
                            error={errors.fechaInicio?.message}
                        >
                            <Input
                                id="coupon-inicio"
                                type="datetime-local"
                                {...register('fechaInicio')}
                            />
                        </FormField>

                        <FormField
                            label="Fecha fin"
                            htmlFor="coupon-fin"
                            error={errors.fechaFin?.message}
                        >
                            <Input
                                id="coupon-fin"
                                type="datetime-local"
                                {...register('fechaFin')}
                            />
                        </FormField>
                    </div>

                    <FormField label="Descripción (opcional)" htmlFor="coupon-desc">
                        <Input
                            id="coupon-desc"
                            {...register('descripcion')}
                            placeholder="Condiciones o mensaje de referencia"
                        />
                    </FormField>

                    <div className={styles.grid}>
                        <label className={styles.checkboxRow}>
                            <input type="checkbox" {...register('aplicaSobreOfertas')} />
                            <span>Aplica también sobre productos ya rebajados</span>
                        </label>
                        <label className={styles.checkboxRow}>
                            <input type="checkbox" {...register('soloPrimeraCompra')} />
                            <span>Solo para primera compra</span>
                        </label>
                        {tipoBeneficio === 'ENVIO_GRATIS' && (
                            <label className={styles.checkboxRow}>
                                <input type="checkbox" {...register('incluyeEnvioExpress')} />
                                <span>Incluye envío express</span>
                            </label>
                        )}
                        <label className={styles.checkboxRow}>
                            <input type="checkbox" {...register('restringidoAUsuarios')} />
                            <span>Restringir a correos específicos</span>
                        </label>
                        <label className={styles.checkboxRow}>
                            <input type="checkbox" {...register('activo')} />
                            <span>Activo</span>
                        </label>
                    </div>

                    {restringidoAUsuarios && (
                        <FormField
                            label="Correos permitidos (separados por coma)"
                            htmlFor="coupon-emails"
                        >
                            <Input
                                id="coupon-emails"
                                {...register('emailsPermitidosTexto')}
                                placeholder="cliente1@ejemplo.com, cliente2@ejemplo.com"
                            />
                        </FormField>
                    )}

                    <div className={styles.footer}>
                        <Button type="button" variant="secondary" onClick={onClose} disabled={isSaving}>
                            Cancelar
                        </Button>
                        <Button type="submit" variant="primary" disabled={isSaving}>
                            {isSaving ? 'Guardando...' : couponToEdit ? 'Guardar cambios' : 'Crear cupón'}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
