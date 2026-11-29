import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_URL } from '@/config';
import {
    login,
    loginWithForm,
    register,
    refreshToken,
    silentRefresh,
    logout,
    logoutAll,
    forgotPassword,
    resetPassword,
} from './authApi';
import { getAccessToken, clearAuthTokens } from '@/lib/auth-token-store';
import { server } from '@/test/msw/server';
import {
    MOCK_ADMIN_EMAIL,
    MOCK_LOGIN_EMAIL,
    MOCK_LOGIN_PASSWORD,
    mockAdminAuthTokenResponse,
    mockAuthTokenResponse,
    mockRegisterFormValues,
} from '@/test/msw/fixtures/auth';

describe('authApi.login', () => {
    it('devuelve token de cliente con credenciales válidas (MSW)', async () => {
        const result = await login(MOCK_LOGIN_EMAIL, MOCK_LOGIN_PASSWORD);

        expect(result.token).toBe(mockAuthTokenResponse.token);
        expect(result.email).toBe(MOCK_LOGIN_EMAIL);
        expect(result.rol).toBe('ROLE_CUSTOMER');
        expect(getAccessToken()).toBe(mockAuthTokenResponse.token);
    });

    it('devuelve token de admin con credenciales válidas (MSW)', async () => {
        const result = await login(MOCK_ADMIN_EMAIL, MOCK_LOGIN_PASSWORD);

        expect(result.token).toBe(mockAdminAuthTokenResponse.token);
        expect(result.email).toBe(MOCK_ADMIN_EMAIL);
        expect(result.rol).toBe('ROLE_ADMIN');
        expect(getAccessToken()).toBe(mockAdminAuthTokenResponse.token);
    });

    it('lanza error con credenciales inválidas', async () => {
        await expect(login('wrong@example.com', 'bad')).rejects.toThrow(
            'Credenciales inválidas'
        );
    });
});

describe('authApi.register', () => {
    it('registra un cliente nuevo (MSW)', async () => {
        const result = await register({
            ...mockRegisterFormValues,
            email: 'registro.unit@example.com',
        });

        expect(result.ok).toBe(true);
        if (!result.ok) return;

        expect(result.data.email).toBe('registro.unit@example.com');
        expect(result.data.rol).toBe('ROLE_CUSTOMER');
        expect(result.data.activo).toBe(true);
    });

    it('devuelve error si el email ya existe', async () => {
        const result = await register({
            ...mockRegisterFormValues,
            email: MOCK_LOGIN_EMAIL,
        });

        expect(result.ok).toBe(false);
        if (result.ok) return;

        expect(result.data.error).toBe('El email ya está registrado');
    });

    it('permite login tras registrar un usuario nuevo', async () => {
        const email = 'registro-then-login@example.com';
        const registerResult = await register({
            ...mockRegisterFormValues,
            email,
        });

        expect(registerResult.ok).toBe(true);

        const loginResult = await login(email, MOCK_LOGIN_PASSWORD);

        expect(loginResult.email).toBe(email);
        expect(loginResult.rol).toBe('ROLE_CUSTOMER');
    });
});

describe('authApi.refreshToken & silentRefresh', () => {
    it('refreshToken renueva el access token y lo persiste en memoria', async () => {
        clearAuthTokens();
        const result = await refreshToken();
        expect(result.token).toBe(mockAuthTokenResponse.token);
        expect(getAccessToken()).toBe(mockAuthTokenResponse.token);
    });

    it('silentRefresh renueva el token transparentemente', async () => {
        clearAuthTokens();
        const result = await silentRefresh();
        expect(result).not.toBeNull();
        expect(result?.token).toBe(mockAuthTokenResponse.token);
        expect(getAccessToken()).toBe(mockAuthTokenResponse.token);
    });

    it('logout limpia el token en memoria', async () => {
        await login(MOCK_LOGIN_EMAIL, MOCK_LOGIN_PASSWORD);
        expect(getAccessToken()).toBeTruthy();

        await logout();
        expect(getAccessToken()).toBeNull();

        await loginWithForm({ email: MOCK_LOGIN_EMAIL, password: MOCK_LOGIN_PASSWORD });
        expect(getAccessToken()).toBe(mockAuthTokenResponse.token);

        await logoutAll();
        expect(getAccessToken()).toBeNull();
    });

    it('refreshToken y silentRefresh manejan respuestas no exitosas limpiando el token', async () => {
        server.use(
            http.post(`${API_URL}/api/auth/refresh`, () =>
                HttpResponse.json({ mensaje: 'Refresh expirado' }, { status: 401 })
            )
        );

        await expect(refreshToken()).rejects.toThrow('Refresh expirado');
        expect(getAccessToken()).toBeNull();

        const silentRes = await silentRefresh();
        expect(silentRes).toBeNull();
    });

    it('forgotPassword y resetPassword ejecutan solicitudes y propagan errores HTTP', async () => {
        const forgotRes = await forgotPassword(MOCK_LOGIN_EMAIL);
        expect(forgotRes.mensaje).toBeTruthy();

        const resetRes = await resetPassword('tok-123', 'Password1!', 'Password1!');
        expect(resetRes.mensaje).toBeTruthy();

        await expect(forgotPassword('')).rejects.toThrow('El email es obligatorio');
        await expect(resetPassword('', 'a', 'b')).rejects.toThrow('Datos inválidos');
    });
});
