import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useConfig } from '@/app/providers';
import { Button, FormField, FieldError, Input, Textarea } from '@/components/ui';
import { productApi, useCategorias, type CategoryApi } from '@/features/catalog';
import { useEscapeKey } from '@/hooks';
import { queryKeys } from '@/lib';
import { formatCurrency } from '@/utils/format';
import {
    promotionFormSchema,
    type CreatePromotionRequest,
    type PromotionApi,
    type PromotionFormValues,
    type UpdatePromotionRequest,
} from '../../types';
import styles from './PromotionModalForm.module.css';

const PRODUCTS_PAGE_SIZE = 25;

export type SelectedProductSummary = { id: number; nombre: string; sku: string };

interface PromotionModalFormProps {
    isOpen: boolean;
    promotionToEdit: PromotionApi | null;
    initialProduct?: SelectedProductSummary | null;
    isSaving: boolean;
    onClose: () => void;
    onSave: (payload: CreatePromotionRequest | UpdatePromotionRequest) => Promise<boolean>;
}

type FlatCategory = {
    id: number;
    nombre: string;
    depth: number;
    ancestorIds: number[];
    descendantIds: number[];
};

function collectDescendantIds(node: CategoryApi): number[] {
    const ids: number[] = [];
    if (!node.subcategorias?.length) return ids;
    for (const child of node.subcategorias) {
        ids.push(child.id, ...collectDescendantIds(child));
    }
    return ids;
}

function flattenCategories(
    nodes: CategoryApi[],
    depth = 0,
    ancestorIds: number[] = []
): FlatCategory[] {
    const result: FlatCategory[] = [];
    for (const node of nodes) {
        result.push({
            id: node.id,
            nombre: node.nombre,
            depth,
            ancestorIds,
            descendantIds: collectDescendantIds(node),
        });
        if (node.subcategorias?.length) {
            result.push(...flattenCategories(node.subcategorias, depth + 1, [...ancestorIds, node.id]));
        }
    }
    return result;
}

function pruneRedundantCategoryIds(ids: number[], flatCategories: FlatCategory[]): number[] {
    const idSet = new Set(ids);
    const byId = new Map(flatCategories.map((c) => [c.id, c]));
    return ids.filter((id) => {
        const cat = byId.get(id);
        if (!cat) return true;
        return !cat.ancestorIds.some((ancestorId) => idSet.has(ancestorId));
    });
}

function normalizeText(value: string): string {
    return value
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

function roundToDecimals(value: number, decimals: number): number {
    const factor = 10 ** decimals;
    return Math.round(value * factor) / factor;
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
    initialProduct = null,
    isSaving,
    onClose,
    onSave,
}: PromotionModalFormProps) {
    const { arbolCategorias } = useCategorias();
    const { moneda } = useConfig();
    const decimales = moneda.decimales;
    const [categorySearch, setCategorySearch] = useState('');
    const [productSearch, setProductSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [productPage, setProductPage] = useState(0);
    const [selectedProductsMap, setSelectedProductsMap] = useState<
        Record<number, SelectedProductSummary>
    >({});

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

    useEscapeKey(() => {
        if (isOpen && !isSaving) {
            onClose();
        }
    });

    const flatCategories = useMemo(
        () => flattenCategories(arbolCategorias),
        [arbolCategorias]
    );

    const categoryNameById = useMemo(
        () => new Map(flatCategories.map((c) => [c.id, c.nombre])),
        [flatCategories]
    );

    const visibleCategories = useMemo(() => {
        const term = normalizeText(categorySearch);
        if (!term) return flatCategories;
        return flatCategories.filter((cat) => normalizeText(cat.nombre).includes(term));
    }, [flatCategories, categorySearch]);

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
        setCategorySearch('');
        setProductSearch('');
        setDebouncedSearch('');
        setProductPage(0);
        if (promotionToEdit) {
            const initialMap: Record<number, SelectedProductSummary> = {};
            for (const p of promotionToEdit.productos) {
                initialMap[p.id] = { id: p.id, nombre: p.nombre, sku: p.sku };
            }
            setSelectedProductsMap(initialMap);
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
        } else if (initialProduct) {
            setSelectedProductsMap({ [initialProduct.id]: initialProduct });
            reset({
                nombre: `Oferta - ${initialProduct.nombre}`,
                descripcion: '',
                porcentajeDescuento: 10,
                fechaInicio: '',
                fechaFin: '',
                activo: true,
                productoIds: [initialProduct.id],
                categoriaIds: [],
            });
        } else {
            setSelectedProductsMap({});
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
    }, [isOpen, promotionToEdit, initialProduct, reset]);

    const selectedProductIds = watch('productoIds');
    const selectedCategoryIds = watch('categoriaIds');
    const watchedDiscount = watch('porcentajeDescuento');
    const validDiscountPct =
        Number.isFinite(watchedDiscount) && watchedDiscount > 0 && watchedDiscount < 100
            ? watchedDiscount
            : null;

    const coveredCategoryIds = useMemo(() => {
        const covered = new Set<number>();
        const byId = new Map(flatCategories.map((c) => [c.id, c]));
        for (const id of selectedCategoryIds) {
            covered.add(id);
            const cat = byId.get(id);
            if (cat) {
                for (const descId of cat.descendantIds) {
                    covered.add(descId);
                }
            }
        }
        return covered;
    }, [selectedCategoryIds, flatCategories]);

    const toggleProduct = (prod: SelectedProductSummary) => {
        const exists = selectedProductIds.includes(prod.id);
        const next = exists
            ? selectedProductIds.filter((item) => item !== prod.id)
            : [...selectedProductIds, prod.id];
        if (!exists) {
            setSelectedProductsMap((prev) => ({ ...prev, [prod.id]: prod }));
        }
        setValue('productoIds', next, { shouldValidate: true });
    };

    const removeSelectedProduct = (id: number) => {
        setValue(
            'productoIds',
            selectedProductIds.filter((item) => item !== id),
            { shouldValidate: true }
        );
    };

    const toggleCategory = (cat: FlatCategory) => {
        const exists = selectedCategoryIds.includes(cat.id);
        if (exists) {
            setValue(
                'categoriaIds',
                selectedCategoryIds.filter((item) => item !== cat.id),
                { shouldValidate: true }
            );
            return;
        }

        // Al seleccionar un padre, se podan automáticamente sus descendientes para evitar
        // redundancia en promocion_categorias y mantener una sola raíz de alcance.
        const descendantSet = new Set(cat.descendantIds);
        const next = [...selectedCategoryIds.filter((id) => !descendantSet.has(id)), cat.id];
        setValue('categoriaIds', next, { shouldValidate: true });
    };

    const onSubmit = async (values: PromotionFormValues) => {
        const prunedCategories = pruneRedundantCategoryIds(values.categoriaIds, flatCategories);
        const payload: CreatePromotionRequest = {
            nombre: values.nombre.trim(),
            descripcion: values.descripcion?.trim() || null,
            porcentajeDescuento: values.porcentajeDescuento,
            fechaInicio: toBackendLocalDateTime(values.fechaInicio),
            fechaFin: toBackendLocalDateTime(values.fechaFin),
            activo: values.activo,
            productoIds: values.productoIds,
            categoriaIds: prunedCategories,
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

                    <p className={styles.conflictHint} role="note">
                        Si un producto participa en más de una promoción vigente, aplicará
                        automáticamente el mayor descuento. Al marcar una categoría padre, todas sus
                        subcategorías quedan incluidas por herencia.
                    </p>

                    <div className={styles.scopeStack}>
                        {/* Fila 1: Categorías a ancho completo */}
                        <div className={styles.scopeBox}>
                            <div className={styles.scopeHeaderRow}>
                                <span className={styles.scopeTitle}>
                                    Categorías ({selectedCategoryIds.length})
                                </span>
                                <input
                                    type="search"
                                    className={styles.scopeSearchInline}
                                    placeholder="Buscar categoría..."
                                    value={categorySearch}
                                    onChange={(e) => setCategorySearch(e.target.value)}
                                    aria-label="Buscar categorías"
                                />
                            </div>
                            <div className={styles.scopeList}>
                                {visibleCategories.map((cat) => {
                                    const inheritedFromId = cat.ancestorIds.find((aid) =>
                                        selectedCategoryIds.includes(aid)
                                    );
                                    const isInherited = inheritedFromId != null;
                                    const isDirect = selectedCategoryIds.includes(cat.id);
                                    const inheritedParentName =
                                        inheritedFromId != null
                                            ? categoryNameById.get(inheritedFromId)
                                            : undefined;

                                    return (
                                        <label
                                            key={cat.id}
                                            className={
                                                isInherited
                                                    ? `${styles.scopeItem} ${styles.scopeItemInherited}`
                                                    : styles.scopeItem
                                            }
                                            style={{ paddingLeft: `${0.5 + cat.depth * 0.9}rem` }}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isDirect || isInherited}
                                                onChange={() => toggleCategory(cat)}
                                                disabled={isSaving || isInherited}
                                            />
                                            <span className={styles.categoryLabelRow}>
                                                <span>{cat.nombre}</span>
                                                {isInherited && inheritedParentName && (
                                                    <span className={styles.inheritedBadge}>
                                                        Incluida por {inheritedParentName}
                                                    </span>
                                                )}
                                            </span>
                                        </label>
                                    );
                                })}
                                {visibleCategories.length === 0 && (
                                    <p className={styles.emptyScope}>
                                        No se encontraron categorías
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Fila 2: Selector de productos en 2 columnas (Dual-Pane) */}
                        <div className={styles.productsDualPane}>
                            <div className={styles.scopeBox}>
                                <div className={styles.scopeHeader}>
                                    <span className={styles.scopeTitle}>
                                        Catálogo de productos
                                        {totalProducts > 0 ? ` (${totalProducts} disponibles)` : ''}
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
                                    {productos.map((prod) => {
                                        const precioVenta = prod.precioVenta ?? 0;
                                        const previewPrice =
                                            validDiscountPct != null && precioVenta > 0
                                                ? roundToDecimals(
                                                      precioVenta * (1 - validDiscountPct / 100),
                                                      decimales
                                                  )
                                                : null;
                                        const isBelowCost =
                                            previewPrice != null &&
                                            prod.precioCosto != null &&
                                            prod.precioCosto > 0 &&
                                            previewPrice < prod.precioCosto;
                                        const isDirectSelected = selectedProductIds.includes(prod.id);
                                        const isCoveredByCategory =
                                            !isDirectSelected &&
                                            (prod.categorias ?? []).some((c) =>
                                                coveredCategoryIds.has(c.id)
                                            );

                                        return (
                                            <label key={prod.id} className={styles.scopeItem}>
                                                <input
                                                    type="checkbox"
                                                    checked={isDirectSelected}
                                                    onChange={() =>
                                                        toggleProduct({
                                                            id: prod.id,
                                                            nombre: prod.nombre,
                                                            sku: prod.sku,
                                                        })
                                                    }
                                                    disabled={isSaving}
                                                />
                                                <span className={styles.productItemBody}>
                                                    <span className={styles.categoryLabelRow}>
                                                        <span>
                                                            {prod.nombre}{' '}
                                                            <small>({prod.sku})</small>
                                                        </span>
                                                        {isCoveredByCategory && (
                                                            <span className={styles.inheritedBadge}>
                                                                Incluido por categoría
                                                            </span>
                                                        )}
                                                    </span>
                                                    {previewPrice != null && (
                                                        <span className={styles.pricePreviewRow}>
                                                            <span className={styles.pricePreview}>
                                                                {formatCurrency(precioVenta)} →{' '}
                                                                <strong>
                                                                    {formatCurrency(previewPrice)}
                                                                </strong>
                                                            </span>
                                                            {isBelowCost && (
                                                                <span
                                                                    className={styles.belowCostBadge}
                                                                    title={`El precio con descuento queda bajo el costo (${formatCurrency(prod.precioCosto ?? 0)})`}
                                                                >
                                                                    ⚠ Bajo costo
                                                                </span>
                                                            )}
                                                        </span>
                                                    )}
                                                </span>
                                            </label>
                                        );
                                    })}
                                    {!isFetchingProducts && productos.length === 0 && (
                                        <p className={styles.emptyScope}>
                                            No se encontraron productos
                                        </p>
                                    )}
                                    {isFetchingProducts && productos.length === 0 && (
                                        <p className={styles.emptyScope}>Buscando productos...</p>
                                    )}
                                </div>
                                {totalProductPages > 1 && (
                                    <div className={styles.scopePagination}>
                                        <button
                                            type="button"
                                            className={styles.scopePageBtn}
                                            onClick={() => setProductPage((p) => Math.max(0, p - 1))}
                                            disabled={productPage === 0 || isFetchingProducts}
                                        >
                                            Anterior
                                        </button>
                                        <span className={styles.scopePageInfo}>
                                            Pág. {productPage + 1} de {totalProductPages}
                                        </span>
                                        <button
                                            type="button"
                                            className={styles.scopePageBtn}
                                            onClick={() =>
                                                setProductPage((p) =>
                                                    Math.min(totalProductPages - 1, p + 1)
                                                )
                                            }
                                            disabled={
                                                productPage >= totalProductPages - 1 ||
                                                isFetchingProducts
                                            }
                                        >
                                            Siguiente
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className={styles.scopeBox}>
                                <div className={styles.scopeHeader}>
                                    <span className={styles.scopeTitle}>
                                        Productos específicos ({selectedProductIds.length})
                                    </span>
                                    {selectedCategoryIds.length > 0 && (
                                        <span className={styles.scopeSubHint}>
                                            Adicionales a los cubiertos por las{' '}
                                            {selectedCategoryIds.length} categoría(s) marcadas.
                                        </span>
                                    )}
                                </div>
                                <div
                                    className={styles.selectedList}
                                    aria-label="Productos seleccionados"
                                >
                                    {selectedProductIds.length === 0 ? (
                                        <p className={styles.emptyScope}>
                                            {selectedCategoryIds.length > 0
                                                ? 'Sin productos específicos adicionales. Se aplicará a los productos de las categorías seleccionadas.'
                                                : 'Marca productos del catálogo para agregarlos aquí.'}
                                        </p>
                                    ) : (
                                        selectedProductIds.map((id) => {
                                            const info = selectedProductsMap[id];
                                            const label = info ? info.nombre : `Producto #${id}`;
                                            return (
                                                <div key={id} className={styles.selectedRow}>
                                                    <span className={styles.selectedRowInfo}>
                                                        <span className={styles.selectedRowName}>
                                                            {label}
                                                        </span>
                                                        {info?.sku && (
                                                            <small className={styles.selectedRowSku}>
                                                                {info.sku}
                                                            </small>
                                                        )}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        className={styles.chipRemove}
                                                        onClick={() => removeSelectedProduct(id)}
                                                        disabled={isSaving}
                                                        aria-label={`Quitar ${label}`}
                                                    >
                                                        ×
                                                    </button>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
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
