import { useMemo, type ReactNode } from 'react';
import { useAuthLogic } from '@/features/auth';
import { AuthContext, type AuthContextValue } from './auth-context';

type AuthProviderProps = {
    children: ReactNode;
};

export function AuthProvider({ children }: AuthProviderProps) {
    const {
        isAuthenticated,
        user,
        userRol,
        loading,
        login,
        register,
        logout,
        logoutAll,
        desactivarUsuario,
        activarUsuario,
    } = useAuthLogic();

    const value = useMemo<AuthContextValue>(
        () => ({
            isAuthenticated,
            user,
            userRol,
            loading,
            login,
            register,
            logout,
            logoutAll,
            desactivarUsuario,
            activarUsuario,
        }),
        [
            isAuthenticated,
            user,
            userRol,
            loading,
            login,
            register,
            logout,
            logoutAll,
            desactivarUsuario,
            activarUsuario,
        ]
    );

    return <AuthContext.Provider value={value}>{!loading && children}</AuthContext.Provider>;
}
