import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { API_URL } from '@/config';
import { server } from '@/test/msw/server';
import ResetPasswordForm from './ResetPasswordForm';

function renderResetPassword(initialPath: string) {
    return render(
        <MemoryRouter initialEntries={[initialPath]}>
            <Routes>
                <Route path="/reset-password" element={<ResetPasswordForm />} />
                <Route path="/login" element={<div>LOGIN_ROUTE</div>} />
            </Routes>
        </MemoryRouter>
    );
}

describe('ResetPasswordForm', () => {
    it('muestra pantalla de token inválido cuando no hay query param ?token=', async () => {
        const user = userEvent.setup();
        renderResetPassword('/reset-password');

        expect(screen.getByRole('heading', { name: 'Token inválido' })).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Volver al login' }));
        expect(screen.getByText('LOGIN_ROUTE')).toBeInTheDocument();
    });

    it('valida longitud mínima, coincidencia de contraseñas, error de API y éxito', async () => {
        const user = userEvent.setup();
        renderResetPassword('/reset-password?token=valid-token-123');

        const password = screen.getByLabelText('Nueva contraseña');
        const confirm = screen.getByLabelText('Confirmar contraseña');
        const submitBtn = screen.getByRole('button', { name: 'Actualizar contraseña' });

        // 1. Longitud < 8: los inputs tienen minLength={8}, que en jsdom bloquea el envío por clic.
        //    Se usa fireEvent.submit para verificar la validación JS que hay detrás de la nativa.
        await user.type(password, '12345');
        await user.type(confirm, '12345');
        fireEvent.submit(submitBtn.closest('form')!);

        expect(
            screen.getByText('La contraseña debe tener al menos 8 caracteres')
        ).toBeInTheDocument();

        // 2. No coinciden
        await user.clear(password);
        await user.type(password, 'Password1!');
        await user.clear(confirm);
        await user.type(confirm, 'Password2!');
        await user.click(submitBtn);

        expect(screen.getByText('Las contraseñas no coinciden')).toBeInTheDocument();

        // 3. Error de API (token expirado)
        server.use(
            http.post(`${API_URL}/api/auth/reset-password`, () =>
                HttpResponse.json({ mensaje: 'Token expirado' }, { status: 400 })
            )
        );

        await user.clear(confirm);
        await user.type(confirm, 'Password1!');
        await user.click(submitBtn);

        expect(await screen.findByText('Token expirado')).toBeInTheDocument();

        // 4. Éxito
        server.resetHandlers();
        await user.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));

        expect(
            await screen.findByRole('heading', { name: 'Contraseña restablecida' })
        ).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Ir a iniciar sesión' }));
        expect(screen.getByText('LOGIN_ROUTE')).toBeInTheDocument();
    });
});
