import { beforeEach, describe, expect, it } from 'vitest';
import { resetToastStore, useToastStore } from './toast-store';

describe('Zustand Stores — useToastStore', () => {
    beforeEach(() => {
        resetToastStore();
    });

    it('useToastStore permite agregar, filtrar y limpiar toasts incluso fuera de React', () => {
        useToastStore.getState().showSuccess('Operación exitosa');
        useToastStore.getState().showError('Error de red');

        const toasts = useToastStore.getState().toasts;
        expect(toasts).toHaveLength(2);
        expect(toasts[0]?.type).toBe('success');
        expect(toasts[1]?.type).toBe('error');

        useToastStore.getState().removeToast(toasts[0]!.id);
        expect(useToastStore.getState().toasts).toHaveLength(1);

        resetToastStore();
        expect(useToastStore.getState().toasts).toHaveLength(0);
    });
});
