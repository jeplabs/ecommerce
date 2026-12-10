import { useCallback, useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ConfigContext, type ConfigContextValue } from './config-context';
import { getAppConfig, setAppConfig, type AppConfig } from '@/config';
import { queryKeys } from '@/lib';

interface ConfigProviderProps {
    children: ReactNode;
}

async function fetchRemoteConfig(): Promise<AppConfig> {
    try {
        const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';
        const res = await fetch(`${API_URL}/api/config`);
        if (res.ok) {
            const data = (await res.json()) as Partial<AppConfig>;
            setAppConfig(data);
        }
    } catch {
        // Mantiene el fallback local si el servidor aún no responde
    }
    return getAppConfig();
}

export function ConfigProvider({ children }: ConfigProviderProps) {
    const { data, refetch } = useQuery<AppConfig>({
        queryKey: queryKeys.config,
        queryFn: fetchRemoteConfig,
        staleTime: Infinity,
        placeholderData: getAppConfig,
    });

    const config = data ?? getAppConfig();

    const refreshConfig = useCallback(async () => {
        await refetch();
    }, [refetch]);

    const value = useMemo<ConfigContextValue>(
        () => ({
            ...config,
            isChile: config.paisCodigo === 'CL',
            isGuatemala: config.paisCodigo === 'GT',
            refreshConfig,
        }),
        [config, refreshConfig]
    );

    return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}
