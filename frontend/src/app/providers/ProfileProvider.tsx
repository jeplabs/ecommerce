import { useMemo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useProfileLogic, useDireccionesLogic } from '@/features/profile';
import { useOrdenesLogic } from '@/features/checkout/hooks/useOrdenesLogic';
import { getProfileTabFromPath } from '@/features/profile/lib/profileRoutes';
import { ProfileContext, type ProfileContextValue } from './profile-context';

type ProfileProviderProps = {
    children: ReactNode;
};

export function ProfileProvider({ children }: ProfileProviderProps) {
    const { pathname } = useLocation();
    const activeTab = getProfileTabFromPath(pathname);

    const profile = useProfileLogic();
    const direcciones = useDireccionesLogic(true);
    const ordenes = useOrdenesLogic();

    const value = useMemo<ProfileContextValue>(
        () => ({
            activeTab,
            profile,
            direcciones,
            ordenes,
        }),
        [activeTab, profile, direcciones, ordenes]
    );

    return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}
