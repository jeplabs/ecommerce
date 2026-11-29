import { useToast } from '@/stores';
import { useEffect, useRef } from 'react';

import { subscribeSessionInvalidated } from '@/lib/auth-session-sync';

const TOAST_DEBOUNCE_MS = 4500;

/**
 * Efectos globales ligados a la sesión (toast cuando la sesión deja de ser válida).
 * Debe montarse dentro de AppProviders.
 *
 * ARQUITECTURA DOBLE TOKEN: la renovación del Access Token es silenciosa (Refresh Token en
 * Cookie HttpOnly), por lo que no se muestra ningún modal de caducidad inminente.
 * Ver docs/guides/arquitectura-jwt-doble-token.md §7.4.
 */
export default function AuthSessionListeners() {
    const { showWarning } = useToast();
    const lastToastAt = useRef(0);

    useEffect(() => {
        return subscribeSessionInvalidated((detail) => {
            const now = Date.now();
            if (now - lastToastAt.current < TOAST_DEBOUNCE_MS) return;
            lastToastAt.current = now;
            const message =
                detail?.reason === 'jwt_expired'
                    ? 'Tu sesión ha caducado. Inicia sesión de nuevo para continuar.'
                    : 'Tu sesión ha expirado o ya no es válida. Inicia sesión de nuevo para usar cuenta, carrito o checkout.';
            showWarning(message);
        });
    }, [showWarning]);

    return null;
}
