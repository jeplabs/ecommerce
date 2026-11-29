import { useMemo } from 'react';
import { create } from 'zustand';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export type ToastItem = {
    id: number;
    message: string;
    type: ToastType;
};

export type ToastContextValue = {
    showSuccess: (message: string) => void;
    showError: (message: string) => void;
    showWarning: (message: string) => void;
    showInfo: (message: string) => void;
};

export interface ToastStoreState extends ToastContextValue {
    toasts: ToastItem[];
    addToast: (message: string, type?: ToastType) => void;
    removeToast: (id: number) => void;
    clearToasts: () => void;
}

export const useToastStore = create<ToastStoreState>((set) => {
    const addToast = (message: string, type: ToastType = 'success') => {
        const id = Date.now() + Math.random();
        set((state) => ({
            toasts: [...state.toasts, { id, message, type }],
        }));
    };

    return {
        toasts: [],
        addToast,
        removeToast: (id: number) =>
            set((state) => ({
                toasts: state.toasts.filter((toast) => toast.id !== id),
            })),
        clearToasts: () => set({ toasts: [] }),
        showSuccess: (message: string) => addToast(message, 'success'),
        showError: (message: string) => addToast(message, 'error'),
        showWarning: (message: string) => addToast(message, 'warning'),
        showInfo: (message: string) => addToast(message, 'info'),
    };
});

export function resetToastStore(): void {
    useToastStore.getState().clearToasts();
}

export function useToast(): ToastContextValue {
    const showSuccess = useToastStore((state) => state.showSuccess);
    const showError = useToastStore((state) => state.showError);
    const showWarning = useToastStore((state) => state.showWarning);
    const showInfo = useToastStore((state) => state.showInfo);

    return useMemo(
        () => ({ showSuccess, showError, showWarning, showInfo }),
        [showSuccess, showError, showWarning, showInfo]
    );
}
