import { useState } from 'react';
import type { NavigateFunction } from 'react-router-dom';import { useAdminProductsMutations, useCategorias } from '@/features/catalog';
import { useToast } from '@/stores';
import type { CreateProductRequest } from '@/features/catalog';
import { ProductForm } from '../ProductForm';
import { FieldError } from '@/components/ui/FormField';
import type { ProductFormSubmitPayload } from '../ProductForm';
import type { AdminProductFormImage } from '../../lib/product-image-admin';
import AdminProductModal from '../AdminProductModal/AdminProductModal';

type AdminProductNewViewProps = {
    onNavigate: NavigateFunction;
};

export default function AdminProductNewView({ onNavigate }: AdminProductNewViewProps) {
    const { createProduct, loading } = useAdminProductsMutations();
    const { arbolCategorias } = useCategorias();
    const { showSuccess, showError } = useToast();
    const [error, setError] = useState<string | null>(null);

    const handleCreate = async (
        payload: ProductFormSubmitPayload,
        _images: AdminProductFormImage[]
    ) => {
        try {
            const productData: CreateProductRequest = {
                sku: payload.sku,
                nombre: payload.nombre,
                descripcion: payload.descripcion,
                specs: payload.specs,
                stock: payload.stock,
                precio: payload.precio,
                categoriaIds: payload.categoriaIds,
                imagenesUrl: payload.imagenesUrl ?? undefined,
            };
            await createProduct(productData);
            showSuccess('Producto creado exitosamente');
            onNavigate('/admin/products');
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Error al crear el producto';
            showError(`Error al crear el producto: ${message}`);
            setError(message);
        }
    };

    const handleCancel = () => {
        onNavigate('/admin/products');
    };

    return (
        <AdminProductModal
            isOpen={true}
            title="Crear Producto"
            onClose={handleCancel}
        >
            {error && <FieldError>{error}</FieldError>}
            <ProductForm
                onSubmit={handleCreate}
                isSubmitting={loading}
                arbolCategorias={arbolCategorias}
                onCancel={handleCancel}
            />
        </AdminProductModal>
    );
}
