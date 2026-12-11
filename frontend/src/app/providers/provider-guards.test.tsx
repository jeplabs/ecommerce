import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAuth } from './useAuth';
import { useCart } from './useCart';
import { useCheckout } from './useCheckout';
import { useEnvioOpcionesContext } from './useEnvioOpcionesContext';
import { useProfile } from './useProfile';

describe('Provider hook guards', () => {
    it.each([
        ['useAuth', useAuth],
        ['useCart', useCart],
        ['useCheckout', useCheckout],
        ['useEnvioOpcionesContext', useEnvioOpcionesContext],
        ['useProfile', useProfile],
    ])('%s lanza error descriptivo si se usa fuera de su Provider', (_name, hook) => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(() => renderHook(() => hook())).toThrow();
        errorSpy.mockRestore();
    });
});
