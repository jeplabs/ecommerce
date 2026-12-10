import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ChangePasswordForm from './ChangePasswordForm';

const mockUpdatePassword = vi.fn();
const mockShowSuccess = vi.fn();
const mockShowError = vi.fn();

vi.mock('@/app/providers', () => ({
    useProfile: () => ({
        profile: {
            updatePassword: mockUpdatePassword,
        },
    }),
}));

vi.mock('@/stores', () => ({
    useToast: () => ({
        showSuccess: mockShowSuccess,
        showError: mockShowError,
    }),
}));

describe('ChangePasswordForm', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('abre y cancela el formulario de cambio de contraseña', async () => {
        const user = userEvent.setup();
        render(<ChangePasswordForm />);

        await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
        expect(screen.getByLabelText('Contraseña actual')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Cancelar' }));
        expect(screen.queryByLabelText('Contraseña actual')).not.toBeInTheDocument();
    });

    it('valida contraseñas no coincidentes, maneja error del backend y actualiza con éxito', async () => {
        const user = userEvent.setup();
        mockUpdatePassword
            .mockResolvedValueOnce({ success: false, error: 'Contraseña actual incorrecta' })
            .mockResolvedValueOnce({ success: true });

        render(<ChangePasswordForm />);

        await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));

        await user.type(screen.getByLabelText('Contraseña actual'), 'OldPass1!');
        await user.type(screen.getByLabelText('Nueva contraseña'), 'NewPass1!');
        await user.type(screen.getByLabelText('Confirmar nueva contraseña'), 'OtherPass1!');

        await user.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));

        expect(screen.getByText(/Las contraseñas no coinciden/i)).toBeInTheDocument();
        expect(mockUpdatePassword).not.toHaveBeenCalled();

        // Corregir confirmación y probar error de backend
        const confirmInput = screen.getByLabelText('Confirmar nueva contraseña');
        await user.clear(confirmInput);
        await user.type(confirmInput, 'NewPass1!');

        await user.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('Contraseña actual incorrecta');
        expect(mockShowError).toHaveBeenCalledWith('Contraseña actual incorrecta');

        // Reintentar con éxito
        await user.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));

        await waitFor(() => {
            expect(mockShowSuccess).toHaveBeenCalledWith('Contraseña actualizada correctamente');
            expect(screen.queryByLabelText('Contraseña actual')).not.toBeInTheDocument();
        });
    });
});
