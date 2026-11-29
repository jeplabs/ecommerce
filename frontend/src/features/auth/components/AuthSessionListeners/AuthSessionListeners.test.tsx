import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { invalidateClientSession } from '@/lib/auth-session-sync';
import { setAccessToken } from '@/lib/auth-token-store';
import AuthSessionListeners from './AuthSessionListeners';

const mockShowWarning = vi.fn();

vi.mock('@/stores', () => ({
    useToast: () => ({
        showWarning: mockShowWarning,
    }),
}));

describe('AuthSessionListeners', () => {
    it('muestra toast de advertencia al invalidarse la sesión y aplica debounce ante eventos repetidos', () => {
        setAccessToken('valid-token');
        render(<AuthSessionListeners />);

        act(() => {
            invalidateClientSession({ reason: 'jwt_expired' });
        });

        expect(mockShowWarning).toHaveBeenCalledWith(
            'Tu sesión ha caducado. Inicia sesión de nuevo para continuar.'
        );

        // Evento inmediato dentro del debounce (4500ms) se ignora
        setAccessToken('valid-token-2');
        act(() => {
            invalidateClientSession({ reason: 'unauthorized' });
        });
        expect(mockShowWarning).toHaveBeenCalledTimes(1);
    });
});
