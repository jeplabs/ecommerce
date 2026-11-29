import { useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { queryClient, queryKeys } from '@/lib';
import { productApi } from '../api';
import type {
    CreateProductRequest,
    UpdateProductPayload,
    ProductAdminApi,
    ProductApi,
    ProductImagesMutationResult,
    ProductMutationResult,
    ProductStatus,
} from '../types';

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error desconocido';
}

/**
 * Hook de mutaciones administrativas de productos con `useMutation` de TanStack Query.
 * Separado de `useProducts` (lectura pública) para evitar acoplar componentes públicos
 * de la tienda con operaciones de administración.
 */
export function useAdminProductsMutations() {
    const reloadProducts = useCallback(async (_forceFresh = false) => {
        await queryClient.invalidateQueries({ queryKey: queryKeys.products.all });
    }, []);

    const createMutation = useMutation(
        {
            mutationFn: (producto: CreateProductRequest) => productApi.create(producto),
            onSuccess: async () => {
                await reloadProducts(true);
            },
            onError: (error) => {
                console.error('Error al crear:', error);
            },
        },
        queryClient
    );

    const updateMutation = useMutation(
        {
            mutationFn: ({ id, data }: { id: number; data: UpdateProductPayload }) =>
                productApi.update(id, data),
            onSuccess: async () => {
                await reloadProducts(true);
            },
        },
        queryClient
    );

    const deleteMutation = useMutation(
        {
            mutationFn: (id: number) => productApi.delete(id),
            onSuccess: async () => {
                await reloadProducts(true);
            },
        },
        queryClient
    );

    const updateStatusMutation = useMutation(
        {
            mutationFn: ({ id, estado }: { id: number; estado: ProductStatus }) =>
                productApi.updateStatus(id, estado),
            onSuccess: async () => {
                await reloadProducts(true);
            },
        },
        queryClient
    );

    const addImagesMutation = useMutation(
        {
            mutationFn: ({ id, urls }: { id: number; urls: string[] }) =>
                productApi.addImages(id, urls),
            onSuccess: async () => {
                await reloadProducts(true);
            },
        },
        queryClient
    );

    const deleteImageMutation = useMutation(
        {
            mutationFn: ({ productId, imageId }: { productId: number; imageId: number }) =>
                productApi.deleteImage(productId, imageId),
        },
        queryClient
    );

    const changeMainImageMutation = useMutation(
        {
            mutationFn: ({ productId, imageId }: { productId: number; imageId: number }) =>
                productApi.setMainImage(productId, imageId),
        },
        queryClient
    );

    const createProduct = useCallback(
        (producto: CreateProductRequest): Promise<ProductApi> =>
            createMutation.mutateAsync(producto),
        [createMutation]
    );

    const updateProduct = useCallback(
        async (id: number, data: UpdateProductPayload): Promise<ProductMutationResult> => {
            try {
                await updateMutation.mutateAsync({ id, data });
                return { success: true };
            } catch (error) {
                console.error('Error al actualizar:', error);
                return { success: false, message: toErrorMessage(error) };
            }
        },
        [updateMutation]
    );

    const deleteProduct = useCallback(
        async (id: number): Promise<ProductMutationResult> => {
            try {
                await deleteMutation.mutateAsync(id);
                return { success: true };
            } catch (error) {
                console.error('Error al eliminar:', error);
                return { success: false, message: toErrorMessage(error) };
            }
        },
        [deleteMutation]
    );

    const updateProductStatus = useCallback(
        async (id: number, estado: ProductStatus): Promise<ProductMutationResult> => {
            try {
                await updateStatusMutation.mutateAsync({ id, estado });
                return { success: true };
            } catch (error) {
                return { success: false, message: toErrorMessage(error) };
            }
        },
        [updateStatusMutation]
    );

    const addProductImages = useCallback(
        async (id: number, urls: string[]): Promise<ProductImagesMutationResult> => {
            try {
                const data = await addImagesMutation.mutateAsync({ id, urls });
                return { success: true, data };
            } catch (error) {
                return { success: false, message: toErrorMessage(error) };
            }
        },
        [addImagesMutation]
    );

    const deleteProductImage = useCallback(
        async (productId: number, imageId: number): Promise<ProductMutationResult> => {
            try {
                await deleteImageMutation.mutateAsync({ productId, imageId });
                return { success: true };
            } catch (error) {
                console.error('Error al eliminar imagen:', error);
                return { success: false, message: toErrorMessage(error) };
            }
        },
        [deleteImageMutation]
    );

    const changeMainImage = useCallback(
        async (productId: number, imageId: number): Promise<ProductMutationResult> => {
            try {
                await changeMainImageMutation.mutateAsync({ productId, imageId });
                return { success: true };
            } catch (error) {
                console.error('Error al cambiar imagen principal:', error);
                return { success: false, message: toErrorMessage(error) };
            }
        },
        [changeMainImageMutation]
    );

    const getProductByIdAdmin = useCallback(async (id: number): Promise<ProductAdminApi> => {
        return productApi.getByIdAdmin(id);
    }, []);

    const mutating =
        createMutation.isPending ||
        updateMutation.isPending ||
        deleteMutation.isPending ||
        updateStatusMutation.isPending ||
        addImagesMutation.isPending;

    return {
        loading: mutating,
        createProduct,
        updateProduct,
        deleteProduct,
        updateProductStatus,
        addProductImages,
        deleteProductImage,
        changeMainImage,
        getProductByIdAdmin,
        reloadProducts,
    };
}
