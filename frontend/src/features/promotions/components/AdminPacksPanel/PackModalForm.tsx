import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { useConfig } from '@/app/providers';
import { productApi } from '@/features/catalog';
import { Button, FormField, Input, Select } from '@/components/ui';
import { useEscapeKey } from '@/hooks';
import { queryKeys } from '@/lib';
import { formatCurrency } from '@/utils/format';
import type { CreatePackRequest, PackApi, UpdatePackRequest } from '../../types';
import styles from '../PromotionModalForm/PromotionModalForm.module.css';

const PRODUCTS_PAGE_SIZE = 25;

const packFormSchema = z
    .object({
        nombre: z.string().trim().min(1, 'El nombre es obligatorio').max(150),
        descripcion: z.string().max(1000).optional(),
        tipoDescuento: z.enum(['PORCENTAJE', 'MONTO_FIJO']),
        valorDescuento: z.coerce.number().positive('Debe ser mayor a 0'),
        moneda: z.string().max(3).optional(),
        maxPacksPorOrden: z.string().optional(),
        fechaInicio: z.string().min(1, 'La fecha de inicio es obligatoria'),
        fechaFin: z.string().min(1, 'La fecha de fin es obligatoria'),
        activo: z.boolean(),
    })
    .refine((d) => !(d.tipoDescuento === 'PORCENTAJE' && d.valorDescuento > 99.99), {
        message: 'El porcentaje debe ser menor a 100%',
        path: ['valorDescuento'],
    })
    .refine((d) => new Date(d.fechaFin) > new Date(d.fechaInicio), {
        message: 'La fecha de fin debe ser posterior a la de inicio',
        path: ['fechaFin'],
    });

type PackFormValues = z.infer<typeof packFormSchema>;

type SelectedPackItem = {
    productoId: number;
    nombre: string;
    sku: string;
    precioUnitario: number | null;
    cantidadRequerida: number;
};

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

export type PackModalFormProps = {
    isOpen: boolean;
    packToEdit: PackApi | null;
    isSaving: boolean;
    onClose: () => void;
    onSave: (payload: CreatePackRequest | UpdatePackRequest) => Promise<boolean>;
};

export function PackModalForm({
    isOpen,
    packToEdit,
    isSaving,
    onClose,
    onSave,
}: PackModalFormProps) {
    const { moneda: activeCurrency } = useConfig();
    const [selectedItems, setSelectedItems] = useState<SelectedPackItem[]>([]);
    const [productSearch, setProductSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [productPage, setProductPage] = useState(0);
    const [itemsError, setItemsError] = useState<string | null>(null);

    useEscapeKey(() => {
        if (isOpen && !isSaving) {
            onClose();
        }
    });

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(productSearch.trim());
            setProductPage(0);
        }, 250);
        return () => clearTimeout(timer);
    }, [productSearch]);

    const { data: productsPage, isFetching: isFetchingProducts } = useQuery({
        queryKey: queryKeys.products.adminList({
            nombre: debouncedSearch || undefined,
            page: productPage,
            size: PRODUCTS_PAGE_SIZE,
            sort: 'nombre,asc',
        }),
        queryFn: () =>
            productApi.getAdminPage({
                nombre: debouncedSearch || undefined,
                page: productPage,
                size: PRODUCTS_PAGE_SIZE,
                sort: 'nombre,asc',
            }),
        enabled: isOpen,
        placeholderData: keepPreviousData,
    });

    const productos = productsPage?.content ?? [];
    const totalProducts = productsPage?.totalElements ?? 0;
    const totalProductPages = productsPage?.totalPages ?? 0;

    const {
        register,
        handleSubmit,
        reset,
        watch,
        formState: { errors },
    } = useForm<PackFormValues>({
        resolver: zodResolver(packFormSchema) as never,
        defaultValues: {
            nombre: '',
            descripcion: '',
            tipoDescuento: 'PORCENTAJE',
            valorDescuento: 10,
            moneda: activeCurrency.codigo,
            maxPacksPorOrden: '',
            fechaInicio: '',
            fechaFin: '',
            activo: true,
        },
    });

    const tipoDescuento = watch('tipoDescuento');

    useEffect(() => {
        if (!isOpen) return;
        setItemsError(null);
        setProductSearch('');
        setDebouncedSearch('');
        setProductPage(0);
        if (packToEdit) {
            reset({
                nombre: packToEdit.nombre,
                descripcion: packToEdit.descripcion ?? '',
                tipoDescuento: packToEdit.tipoDescuento,
                valorDescuento: packToEdit.valorDescuento,
                moneda: packToEdit.moneda ?? activeCurrency.codigo,
                maxPacksPorOrden:
                    packToEdit.maxPacksPorOrden != null ? String(packToEdit.maxPacksPorOrden) : '',
                fechaInicio: toDateTimeLocal(packToEdit.fechaInicio),
                fechaFin: toDateTimeLocal(packToEdit.fechaFin),
                activo: packToEdit.activo,
            });
            setSelectedItems(
                packToEdit.items.map((item) => ({
                    productoId: item.productoId,
                    nombre: item.nombre,
                    sku: item.sku,
                    precioUnitario: item.precioUnitarioNormal,
                    cantidadRequerida: item.cantidadRequerida,
                }))
            );
        } else {
            const now = new Date();
            const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
            reset({
                nombre: '',
                descripcion: '',
                tipoDescuento: 'PORCENTAJE',
                valorDescuento: 10,
                moneda: activeCurrency.codigo,
                maxPacksPorOrden: '',
                fechaInicio: formatDateToLocalInput(now),
                fechaFin: formatDateToLocalInput(nextMonth),
                activo: true,
            });
            setSelectedItems([]);
        }
    }, [isOpen, packToEdit, reset, activeCurrency.codigo]);

    if (!isOpen) return null;

    const handleAddProduct = (
        productoId: number,
        nombre: string,
        sku: string,
        precioUnitario: number | null
    ) => {
        setItemsError(null);
        setSelectedItems((prev) => {
            if (prev.some((item) => item.productoId === productoId)) return prev;
            return [...prev, { productoId, nombre, sku, precioUnitario, cantidadRequerida: 1 }];
        });
    };

    const handleChangeQty = (productoId: number, qty: number) => {
        setSelectedItems((prev) =>
            prev.map((item) =>
                item.productoId === productoId
                    ? { ...item, cantidadRequerida: Math.max(1, Math.floor(qty) || 1) }
                    : item
            )
        );
    };

    const handleRemoveItem = (productoId: number) => {
        setSelectedItems((prev) => prev.filter((item) => item.productoId !== productoId));
    };

    const onSubmit = async (values: PackFormValues) => {
        const totalUnits = selectedItems.reduce((acc, it) => acc + it.cantidadRequerida, 0);
        if (selectedItems.length === 0 || totalUnits < 2) {
            setItemsError('Un pack debe incluir al menos 2 unidades totales de producto.');
            return;
        }
        const maxPacksNum = values.maxPacksPorOrden?.trim()
            ? Number(values.maxPacksPorOrden)
            : null;

        const payload: CreatePackRequest = {
            nombre: values.nombre.trim(),
            descripcion: values.descripcion?.trim() || null,
            imagenUrl: null,
            tipoDescuento: values.tipoDescuento,
            valorDescuento: Number(values.valorDescuento),
            moneda:
                values.tipoDescuento === 'MONTO_FIJO'
                    ? values.moneda?.trim().toUpperCase() || activeCurrency.codigo
                    : null,
            maxPacksPorOrden: maxPacksNum && maxPacksNum > 0 ? maxPacksNum : null,
            fechaInicio: toBackendLocalDateTime(values.fechaInicio),
            fechaFin: toBackendLocalDateTime(values.fechaFin),
            activo: values.activo,
            items: selectedItems.map((it) => ({
                productoId: it.productoId,
                cantidadRequerida: it.cantidadRequerida,
            })),
        };

        const ok = await onSave(payload);
        if (ok) onClose();
    };

    const totalUnitsSelected = selectedItems.reduce((acc, it) => acc + it.cantidadRequerida, 0);

    return (
        <div className={styles.overlay} role="presentation" onClick={() => !isSaving && onClose()}>
            <div
                className={styles.modal}
                role="dialog"
                aria-modal="true"
                aria-labelledby="pack-modal-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className={styles.header}>
                    <h2 id="pack-modal-title">
                        {packToEdit ? 'Editar Pack' : 'Nuevo Pack Promocional'}
                    </h2>
                    <button
                        type="button"
                        className={styles.closeBtn}
                        aria-label="Cerrar modal de pack"
                        onClick={onClose}
                        disabled={isSaving}
                    >
                        ×
                    </button>
                </div>

                <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
                    <div className={styles.grid}>
                        <FormField
                            label="Nombre del pack"
                            htmlFor="pack-nombre"
                            error={errors.nombre?.message}
                        >
                            <Input
                                id="pack-nombre"
                                {...register('nombre')}
                                placeholder="Ej. Pack Gamer Pro"
                            />
                        </FormField>

                        <FormField
                            label="Tipo de descuento"
                            htmlFor="pack-tipo"
                            error={errors.tipoDescuento?.message}
                        >
                            <Select id="pack-tipo" {...register('tipoDescuento')}>
                                <option value="PORCENTAJE">Porcentaje (%)</option>
                                <option value="MONTO_FIJO">
                                    Monto fijo ({activeCurrency.codigo})
                                </option>
                            </Select>
                        </FormField>

                        <FormField
                            label={
                                tipoDescuento === 'PORCENTAJE'
                                    ? 'Porcentaje de descuento (%)'
                                    : `Monto de descuento (${activeCurrency.codigo})`
                            }
                            htmlFor="pack-valor"
                            error={errors.valorDescuento?.message}
                        >
                            <Input
                                id="pack-valor"
                                type="number"
                                step="any"
                                {...register('valorDescuento')}
                            />
                        </FormField>

                        <FormField label="Máx. packs por orden (opcional)" htmlFor="pack-max">
                            <Input
                                id="pack-max"
                                type="number"
                                min={1}
                                {...register('maxPacksPorOrden')}
                                placeholder="Sin límite"
                            />
                        </FormField>

                        <FormField
                            label="Fecha inicio"
                            htmlFor="pack-inicio"
                            error={errors.fechaInicio?.message}
                        >
                            <Input
                                id="pack-inicio"
                                type="datetime-local"
                                {...register('fechaInicio')}
                            />
                        </FormField>

                        <FormField
                            label="Fecha fin"
                            htmlFor="pack-fin"
                            error={errors.fechaFin?.message}
                        >
                            <Input id="pack-fin" type="datetime-local" {...register('fechaFin')} />
                        </FormField>
                    </div>

                    <FormField label="Descripción (opcional)" htmlFor="pack-desc">
                        <Input
                            id="pack-desc"
                            {...register('descripcion')}
                            placeholder="Detalle breve del combo"
                        />
                    </FormField>

                    <label className={styles.checkboxRow}>
                        <input type="checkbox" {...register('activo')} />
                        <span>Pack activo</span>
                    </label>

                    <div className={styles.productsDualPane}>
                        <div className={styles.scopeBox}>
                            <div className={styles.scopeHeader}>
                                <strong>
                                    Catálogo ({totalProducts} productos)
                                    {isFetchingProducts ? ' · Buscando…' : ''}
                                </strong>
                            </div>
                            <Input
                                type="search"
                                value={productSearch}
                                onChange={(e) => setProductSearch(e.target.value)}
                                placeholder="Buscar en servidor por nombre..."
                                aria-label="Buscar productos para el pack"
                            />
                            <div className={styles.scopeList}>
                                {productos.length === 0 ? (
                                    <p className={styles.conflictHint}>
                                        {isFetchingProducts
                                            ? 'Cargando productos…'
                                            : 'No se encontraron productos para esta búsqueda.'}
                                    </p>
                                ) : (
                                    productos.map((p) => {
                                        const added = selectedItems.some(
                                            (it) => it.productoId === p.id
                                        );
                                        return (
                                            <div key={p.id} className={styles.scopeItem}>
                                                <div style={{ minWidth: 0, flex: 1 }}>
                                                    <div
                                                        style={{
                                                            fontWeight: 600,
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis',
                                                            whiteSpace: 'nowrap',
                                                        }}
                                                    >
                                                        {p.nombre}
                                                    </div>
                                                    <div
                                                        style={{
                                                            fontSize: '0.78rem',
                                                            color: 'var(--muted)',
                                                        }}
                                                    >
                                                        {p.sku} ·{' '}
                                                        {p.precioVenta != null
                                                            ? formatCurrency(p.precioVenta)
                                                            : 'Sin precio'}
                                                    </div>
                                                </div>
                                                <Button
                                                    type="button"
                                                    variant="secondary"
                                                    disabled={added}
                                                    onClick={() =>
                                                        handleAddProduct(
                                                            p.id,
                                                            p.nombre,
                                                            p.sku,
                                                            p.precioVenta ?? null
                                                        )
                                                    }
                                                >
                                                    {added ? 'Agregado' : '+ Agregar'}
                                                </Button>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                            {totalProductPages > 1 && (
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        marginTop: '0.65rem',
                                        fontSize: '0.82rem',
                                        color: 'var(--muted)',
                                    }}
                                >
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        disabled={productPage <= 0 || isFetchingProducts}
                                        onClick={() => setProductPage((p) => Math.max(0, p - 1))}
                                    >
                                        Anterior
                                    </Button>
                                    <span>
                                        Página {productPage + 1} de {totalProductPages}
                                    </span>
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        disabled={
                                            productPage + 1 >= totalProductPages ||
                                            isFetchingProducts
                                        }
                                        onClick={() => setProductPage((p) => p + 1)}
                                    >
                                        Siguiente
                                    </Button>
                                </div>
                            )}
                        </div>

                        <div className={styles.scopeBox}>
                            <div className={styles.scopeHeader}>
                                <strong>
                                    Ítems del pack ({selectedItems.length} productos ·{' '}
                                    {totalUnitsSelected} uds.)
                                </strong>
                            </div>
                            {selectedItems.length === 0 ? (
                                <p className={styles.conflictHint}>
                                    Agrega productos desde el buscador izquierdo (mínimo 2 unidades
                                    en total).
                                </p>
                            ) : (
                                <div className={styles.scopeList}>
                                    {selectedItems.map((item) => (
                                        <div key={item.productoId} className={styles.scopeItem}>
                                            <div style={{ minWidth: 0, flex: 1 }}>
                                                <div style={{ fontWeight: 600 }}>{item.nombre}</div>
                                                <div
                                                    style={{
                                                        fontSize: '0.78rem',
                                                        color: 'var(--muted)',
                                                    }}
                                                >
                                                    {item.sku}
                                                    {item.precioUnitario != null
                                                        ? ` · ${formatCurrency(item.precioUnitario)}`
                                                        : ''}
                                                </div>
                                            </div>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    gap: '0.4rem',
                                                    alignItems: 'center',
                                                }}
                                            >
                                                <input
                                                    type="number"
                                                    min={1}
                                                    value={item.cantidadRequerida}
                                                    aria-label={`Cantidad de ${item.nombre}`}
                                                    onChange={(e) =>
                                                        handleChangeQty(
                                                            item.productoId,
                                                            Number(e.target.value)
                                                        )
                                                    }
                                                    style={{ width: '60px' }}
                                                />
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    onClick={() =>
                                                        handleRemoveItem(item.productoId)
                                                    }
                                                    aria-label={`Quitar ${item.nombre}`}
                                                >
                                                    Quitar
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                            {itemsError && (
                                <p
                                    role="alert"
                                    style={{
                                        color: '#fca5a5',
                                        fontSize: '0.82rem',
                                        margin: '0.5rem 0 0',
                                    }}
                                >
                                    {itemsError}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className={styles.footer}>
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={onClose}
                            disabled={isSaving}
                        >
                            Cancelar
                        </Button>
                        <Button type="submit" variant="primary" disabled={isSaving}>
                            {isSaving
                                ? 'Guardando…'
                                : packToEdit
                                  ? 'Guardar cambios'
                                  : 'Crear pack'}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
