import { useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { queryClient, queryKeys } from '@/lib';
import { categoryApi } from '../api';
import type { CreateCategoryRequest } from '../types';
import { useCategorias } from './useCategorias';

/**
 * Hook de administración de categorías (mutaciones CRUD con `useMutation` de TanStack Query).
 * Separado de `useCategorias` para que los componentes públicos de la tienda
 * no instancien lógica administrativa.
 */
export function useAdminCategorias() {
    const { arbolCategorias, loading: loadingTree, reloadCategorias } = useCategorias();

    const invalidateAndReload = useCallback(async () => {
        await queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
        return reloadCategorias();
    }, [reloadCategorias]);

    const createMutation = useMutation(
        {
            mutationFn: (categoriaDatos: CreateCategoryRequest) => categoryApi.create(categoriaDatos),
            onSuccess: async () => {
                await invalidateAndReload();
            },
            onError: (error) => {
                console.error('Error al crear la categoría:', error);
            },
        },
        queryClient
    );

    const updateMutation = useMutation(
        {
            mutationFn: ({ id, categoriaDatos }: { id: number; categoriaDatos: CreateCategoryRequest }) =>
                categoryApi.update(id, categoriaDatos),
            onSuccess: async () => {
                await invalidateAndReload();
            },
            onError: (error) => {
                console.error('Error al actualizar la categoría:', error);
            },
        },
        queryClient
    );

    const deleteMutation = useMutation(
        {
            mutationFn: (id: number) => categoryApi.deleteCategory(id),
            onSuccess: async () => {
                await invalidateAndReload();
            },
            onError: (error) => {
                console.error('Error al eliminar la categoría:', error);
            },
        },
        queryClient
    );

    const createCategory = useCallback(
        (categoriaDatos: CreateCategoryRequest) => createMutation.mutateAsync(categoriaDatos),
        [createMutation]
    );

    const updateCategory = useCallback(
        (id: number, categoriaDatos: CreateCategoryRequest) =>
            updateMutation.mutateAsync({ id, categoriaDatos }),
        [updateMutation]
    );

    const deleteCategory = useCallback(
        (id: number) => deleteMutation.mutateAsync(id),
        [deleteMutation]
    );

    const mutating =
        createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

    return {
        arbolCategorias,
        loading: loadingTree || mutating,
        createCategory,
        updateCategory,
        deleteCategory,
        reloadCategorias,
    };
}
