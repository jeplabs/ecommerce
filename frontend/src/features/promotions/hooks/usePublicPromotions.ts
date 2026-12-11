import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib';
import * as promotionApi from '../api/promotionApi';
import type { PromotionApi } from '../types';

const EMPTY_PROMOTIONS: PromotionApi[] = [];

export function usePublicPromotions() {
    const { data, isLoading, error: queryError, refetch: queryRefetch } = useQuery({
        queryKey: queryKeys.promotions.public(),
        queryFn: () => promotionApi.listarVigentes(),
    });

    const refetch = useCallback(async () => {
        await queryRefetch();
    }, [queryRefetch]);

    return {
        promotions: data ?? EMPTY_PROMOTIONS,
        isLoading,
        error: queryError
            ? queryError instanceof Error
                ? queryError.message
                : 'Error al cargar promociones vigentes'
            : null,
        refetch,
    };
}
