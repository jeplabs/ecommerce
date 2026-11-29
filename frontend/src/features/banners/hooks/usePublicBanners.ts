import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryClient, queryKeys } from '@/lib';
import * as bannerApi from '../api/bannerApi';
import type { BannerApi, BannerSection } from '../types';

const EMPTY_BANNERS: BannerApi[] = [];

export interface UsePublicBannersReturn {
    banners: BannerApi[];
    isLoading: boolean;
    error: string | null;
    refetch: () => Promise<void>;
}

export function usePublicBanners(
    seccion: BannerSection = 'HERO_CAROUSEL'
): UsePublicBannersReturn {
    const {
        data,
        isLoading,
        error: queryError,
        refetch: queryRefetch,
    } = useQuery(
        {
            queryKey: queryKeys.banners.public(seccion),
            queryFn: () => bannerApi.listarVigentes(seccion),
        },
        queryClient
    );

    const refetch = useCallback(async () => {
        await queryRefetch();
    }, [queryRefetch]);

    const error = queryError
        ? queryError instanceof Error
            ? queryError.message
            : 'Error al cargar banners'
        : null;

    return {
        banners: data ?? EMPTY_BANNERS,
        isLoading,
        error,
        refetch,
    };
}
