import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, FormField, FieldError, Input, Textarea } from '@/components/ui';
import { useCategorias, useProducts, type CategoryApi } from '@/features/catalog';
import { useEscapeKey } from '@/hooks';
import {
    promotionFormSchema,
    type CreatePromotionRequest,
    type PromotionApi,
    type PromotionFormValues,
    type UpdatePromotionRequest,
} from '../../types';
import styles from './PromotionModalForm.module.css';

interface PromotionModalFormProps {
    isOpen: boolean;
    promotionToEdit: PromotionApi | null;
    isSaving: boolean;
    onClose: () => void;
    onSave: (payload: CreatePromotionRequest | UpdatePromotionRequest) => Promise<boolean>;
}

type FlatCategory = { id: number; nombre: string; depth: number };

function flattenCategories(nodes: CategoryApi[], depth = 0): FlatCategory[] {
    const result: FlatCategory[] = [];
    for (const node of nodes) {
        result.push({ id: node.id, nombre: node.nombre, depth });
        if (node.subcategorias?.length) {
            result.push(...flattenCategories(node.subcategorias, depth + 1));
        }
    }
    return result;
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
    if (!iso) return '';
    return iso.slice(0, 16);
}

function toBackendLocalDateTime(value: string): string {
    return value.length === 16 ? `${value}:00` : value;
}

export function PromotionModalForm({
    isOpen,
    promotionToEdit,
    isSaving,
    onClose,
    onSave,
}: PromotionModalFormProps) {
    const { productos } = useProducts({ enabled: isOpen });
    const { arbolCategorias } = useCategorias();
    const [productSearch, setProductSearch] = useState('');

    useEscapeKey(() => {
        if (isOpen && !isSaving) {
            onClose();
        }
    });

    const flatCategories = useMemo(
        () => flattenCategories(arbolCategorias),
        [arbolCategorias]
    );

    const {
        register,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors },
    } = useForm<PromotionFormValues>({
        resolver: zodResolver(promotionFormSchema),
        defaultValues: {
            nombre: '',
            descripcion: '',
            porcentajeDescuento: 10,
            fechaInicio: '',
            fechaFin: '',
            activo: true,
            productoIds: [],
            categoriaIds: [],
        },
    });

    useEffect(() => {
        if (!isOpen) return;
        setProductSearch('');
        if (promotionToEdit) {
            reset({
                nombre: promotionToEdit.nombre,
                descripcion: promotionToEdit.descripcion ?? '',
                porcentajeDescuento: promotionToEdit.porcentajeDescuento,
                fechaInicio: toDatetimeLocalValue(promotionToEdit.fechaInicio),
                fechaFin: toDatetimeLocalValue(promotionToEdit.fechaFin),
                activo: promotionToEdit.activo,
                productoIds: promotionToEdit.productos.map((p) => p.id),
                categoriaIds: promotionToEdit.categorias.map((c) => c.id),
            });
        } else {
            reset({
                nombre: '',
                descripcion: '',
                porcentajeDescuento: 10,
                fechaInicio: '',
                fechaFin: '',
                activo: true,
                productoIds: [],
                categoriaIds: [],
            });
        }
    }, [isOpen, promotionToEdit, reset]);

    const selectedProductIds = watch('productoIds');
    const selectedCategoryIds = watch('categoriaIds');

    const filteredProducts = useMemo(() => {
        const term = productSearch.trim().toLowerCase();
        if (!term) return productos;
        return productos.filter(
            (p) =>
                p.nombre.toLowerCase().includes(term) ||
                p.sku.toLowerCase().includes(term)
        );
    }, [productos, productSearch]);

    const toggleProductId = (id: number) => {
        const next = selectedProductIds.includes(id)
            ? selectedProductIds.filter((item) => item !== id)
            : [...selectedProductIds, id];
        setValue('productoIds', next, { shouldValidate: true });
    };

    const toggleCategoryId = (id: number) => {
        const next = selectedCategoryIds.includes(id)
            ? selectedCategoryIds.filter((item) => item !== id)
            : [...selectedCategoryIds, id];
        setValue('categoriaIds', next, { shouldValidate: true });
    };

    const onSubmit = async (values: PromotionFormValues) => {
        const payload: CreatePromotionRequest = {
            nombre: values.nombre.trim(),
            descripcion: values.descripcion?.trim() || null,
            porcentajeDescuento: values.porcentajeDescuento,
            fechaInicio: toBackendLocalDateTime(values.fechaInicio),
            fechaFin: toBackendLocalDateTime(values.fechaFin),
            activo: values.activo,
            productoIds: values.productoIds,
            categoriaIds: values.categoriaIds,
        };

        const ok = await onSave(payload);
        if (ok) {
            onClose();
        }
    };

    if (!isOpen) return null;

    return (
        <div className={styles.overlay} role="presentation" onClick={isSaving ? undefined : onClose}>
            <div
                className={styles.modal}
                role="dialog"
                aria-modal="true"
                aria-labelledby="promotion-modal-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className={styles.header}>
                    <h2 id="promotion-modal-title">
                        {promotionToEdit ? 'Editar promoción' : 'Nueva promoción'}
                    </h2>
                    <button
                        type="button"
                        className={styles.closeBtn}
                        onClick={onClose}
                        disabled={isSaving}
                        aria-label="Cerrar modal"
                    >
                        ×
                    </button>
                </div>

                <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
                    <div className={styles.grid}>
                        <FormField
                            label="Nombre de la campaña"
                            htmlFor="promo-nombre"
                            error={errors.nombre?.message}
                        >
                            <Input
                                id="promo-nombre"
                                placeholder="Ej. Black Friday 2026"
                                disabled={isSaving}
                                {...register('nombre')}
                            />
                        </FormField>

                        <FormField
                            label="Porcentaje de descuento (%)"
                            htmlFor="promo-porcentaje"
                            error={errors.porcentajeDescuento?.message}
                        >
                            <Input
                                id="promo-porcentaje"
                                type="number"
                                step="0.01"
                                min="0.01"
                                max="99.99"
                                disabled={isSaving}
                                {...register('porcentajeDescuento', { valueAsNumber: true })}
                            />
                        </FormField>

                        <FormField
                            label="Fecha y hora de inicio"
                            htmlFor="promo-inicio"
                            error={errors.fechaInicio?.message}
                        >
                            <Input
                                id="promo-inicio"
                                type="datetime-local"
                                disabled={isSaving}
                                {...register('fechaInicio')}
                            />
                        </FormField>

                        <FormField
                            label="Fecha y hora de fin"
                            htmlFor="promo-fin"
                            error={errors.fechaFin?.message}
                        >
                            <Input
                                id="promo-fin"
                                type="datetime-local"
                                disabled={isSaving}
                                {...register('fechaFin')}
                            />
                        </FormField>
                    </div>

                    <FormField
                        label="Descripción (opcional)"
                        htmlFor="promo-descripcion"
                        error={errors.descripcion?.message}
                    >
                        <Textarea
                            id="promo-descripcion"
                            rows={2}
                            placeholder="Detalle interno o público de la campaña"
                            disabled={isSaving}
                            {...register('descripcion')}
                        />
                    </FormField>

                    <label className={styles.checkboxRow} htmlFor="promo-activo">
                        <input
                            id="promo-activo"
                            type="checkbox"
                            disabled={isSaving}
                            {...register('activo')}
                        />
                        <span>Campaña activa (aplica automáticamente dentro del rango de fechas)</span>
                    </label>

                    <div className={styles.scopeGrid}>
                        <div className={styles.scopeBox}>
                            <div className={styles.scopeHeader}>
                                <span className={styles.scopeTitle}>
                                    Categorías ({selectedCategoryIds.length})
                                </span>
                            </div>
                            <div className={styles.scopeList}>
                                {flatCategories.map((cat) => (
                                    <label
                                        key={cat.id}
                                        className={styles.scopeItem}
                                        style={{ paddingLeft: `${0.5 + cat.depth * 0.9}rem` }}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={selectedCategoryIds.includes(cat.id)}
                                            onChange={() => toggleCategoryId(cat.id)}
                                            disabled={isSaving}
                                        />
                                        <span>{cat.nombre}</span>
                                    </label>
                                ))}
                                {flatCategories.length === 0 && (
                                    <p className={styles.emptyScope}>Sin categorías disponibles</p>
                                )}
                            </div>
                        </div>

                        <div className={styles.scopeBox}>
                            <div className={styles.scopeHeader}>
                                <span className={styles.scopeTitle}>
                                    Productos ({selectedProductIds.length})
                                </span>
                                <input
                                    type="search"
                                    className={styles.scopeSearch}
                                    placeholder="Buscar por nombre o SKU..."
                                    value={productSearch}
                                    onChange={(e) => setProductSearch(e.target.value)}
                                    aria-label="Buscar productos"
                                />
                            </div>
                            <div className={styles.scopeList}>
                                {filteredProducts.map((prod) => (
                                    <label key={prod.id} className={styles.scopeItem}>
                                        <input
                                            type="checkbox"
                                            checked={selectedProductIds.includes(prod.id)}
                                            onChange={() => toggleProductId(prod.id)}
                                            disabled={isSaving}
                                        />
                                        <span>
                                            {prod.nombre} <small>({prod.sku})</small>
                                        </span>
                                    </label>
                                ))}
                                {filteredProducts.length === 0 && (
                                    <p className={styles.emptyScope}>No se encontraron productos</p>
                                )}
                            </div>
                        </div>
                    </div>

                    {errors.productoIds?.message && (
                        <FieldError>{errors.productoIds.message}</FieldError>
                    )}

                    <div className={styles.footer}>
                        <Button type="button" variant="secondary" onClick={onClose} disabled={isSaving}>
                            Cancelar
                        </Button>
                        <Button type="submit" variant="primary" disabled={isSaving}>
                            {isSaving
                                ? 'Guardando...'
                                : promotionToEdit
                                  ? 'Guardar cambios'
                                  : 'Crear promoción'}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
