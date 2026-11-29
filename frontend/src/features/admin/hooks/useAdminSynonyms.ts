import { useCallback } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
    searchSynonymsApi,
    type SaveSearchSynonymRequest,
    type SearchSynonymApi,
} from '@/features/catalog';
import { queryClient, queryKeys } from '@/lib';

const EMPTY_GROUPS: SearchSynonymApi[] = [];

const byName = (a: SearchSynonymApi, b: SearchSynonymApi) =>
    a.nombreGrupo.localeCompare(b.nombreGrupo);

/**
 * Grupos de sinónimos del buscador (admin) gestionados con `useQuery` + `useMutation` de TanStack Query.
 * Las mutaciones lanzan el error original para que la vista decida el feedback.
 */
export function useAdminSynonyms() {
    const key = queryKeys.synonyms.admin();

    const query = useQuery(
        { queryKey: key, queryFn: () => searchSynonymsApi.getAll() },
        queryClient
    );

    const setCache = useCallback(
        (updater: (prev: SearchSynonymApi[]) => SearchSynonymApi[]) =>
            queryClient.setQueryData<SearchSynonymApi[]>(key, (old) =>
                updater(old ?? EMPTY_GROUPS)
            ),
        [key]
    );

    const createMutation = useMutation(
        {
            mutationFn: (payload: SaveSearchSynonymRequest) => searchSynonymsApi.create(payload),
            onSuccess: (created) => {
                setCache((prev) => [...prev, created].sort(byName));
            },
        },
        queryClient
    );

    const updateMutation = useMutation(
        {
            mutationFn: ({ id, payload }: { id: number; payload: SaveSearchSynonymRequest }) =>
                searchSynonymsApi.update(id, payload),
            onSuccess: (updated) => {
                setCache((prev) =>
                    prev.map((g) => (g.id === updated.id ? updated : g)).sort(byName)
                );
            },
        },
        queryClient
    );

    const toggleMutation = useMutation(
        {
            mutationFn: (id: number) => searchSynonymsApi.toggleStatus(id),
            onSuccess: (updated) => {
                setCache((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
            },
        },
        queryClient
    );

    const removeMutation = useMutation(
        {
            mutationFn: async (id: number) => {
                await searchSynonymsApi.remove(id);
                return id;
            },
            onSuccess: (deletedId) => {
                setCache((prev) => prev.filter((g) => g.id !== deletedId));
            },
        },
        queryClient
    );

    const createGroup = useCallback(
        (payload: SaveSearchSynonymRequest) => createMutation.mutateAsync(payload),
        [createMutation]
    );

    const updateGroup = useCallback(
        (id: number, payload: SaveSearchSynonymRequest) =>
            updateMutation.mutateAsync({ id, payload }),
        [updateMutation]
    );

    const toggleGroup = useCallback(
        (id: number) => toggleMutation.mutateAsync(id),
        [toggleMutation]
    );

    const removeGroup = useCallback(
        async (id: number) => {
            await removeMutation.mutateAsync(id);
        },
        [removeMutation]
    );

    const { refetch: queryRefetch } = query;
    const refetch = useCallback(async () => {
        await queryRefetch();
    }, [queryRefetch]);

    return {
        groups: query.data ?? EMPTY_GROUPS,
        loading: query.isFetching,
        error: query.error
            ? query.error instanceof Error
                ? query.error.message
                : 'Error al cargar los grupos de sinónimos'
            : null,
        refetch,
        createGroup,
        updateGroup,
        toggleGroup,
        removeGroup,
    };
}
