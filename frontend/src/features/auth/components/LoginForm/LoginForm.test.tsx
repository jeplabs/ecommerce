import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import {
    MOCK_ADMIN_EMAIL,
    MOCK_LOGIN_EMAIL,
    MOCK_LOGIN_PASSWORD,
} from '@/test/msw/fixtures/auth';
import LoginForm from './LoginForm';

function renderLoginForm() {
    return render(
        <MemoryRouter initialEntries={['/login']}>
            <AppProviders>
                <Routes>
                    <Route path="/login" element={<LoginForm />} />
                    <Route path="/profile" element={<div>PROFILE_PAGE</div>} />
                    <Route path="/admin" element={<div>ADMIN_PAGE</div>} />
                </Routes>
            </AppProviders>
        </MemoryRouter>
    );
}

describe('LoginForm', () => {
    it('inicia sesión como cliente y navega a /profile', async () => {
        const user = userEvent.setup();
        renderLoginForm();

        await user.type(screen.getByLabelText('Correo electrónico'), MOCK_LOGIN_EMAIL);
        await user.type(screen.getByLabelText('Contraseña'), MOCK_LOGIN_PASSWORD);
        await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

        expect(await screen.findByText('PROFILE_PAGE')).toBeInTheDocument();
    });

    it('inicia sesión como administrador y navega a /admin', async () => {
        const user = userEvent.setup();
        renderLoginForm();

        await user.type(screen.getByLabelText('Correo electrónico'), MOCK_ADMIN_EMAIL);
        await user.type(screen.getByLabelText('Contraseña'), MOCK_LOGIN_PASSWORD);
        await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

        expect(await screen.findByText('ADMIN_PAGE')).toBeInTheDocument();
    });

    it('muestra error con credenciales inválidas y lo limpia al editar un campo', async () => {
        const user = userEvent.setup();
        renderLoginForm();

        const emailInput = screen.getByLabelText('Correo electrónico');
        await user.type(emailInput, 'wrong@example.com');
        await user.type(screen.getByLabelText('Contraseña'), 'wrong-pass');
        await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

        expect(await screen.findByText('Credenciales inválidas')).toBeInTheDocument();

        await user.clear(emailInput);
        await user.type(emailInput, MOCK_LOGIN_EMAIL);

        await waitFor(() => {
            expect(screen.queryByText('Credenciales inválidas')).not.toBeInTheDocument();
        });
    });

    it('alterna hacia ForgotPasswordForm y permite volver al login', async () => {
        const user = userEvent.setup();
        renderLoginForm();

        await user.click(screen.getByText('¿Olvidaste tu contraseña?'));
        expect(screen.getByRole('button', { name: 'Enviar correo' })).toBeInTheDocument();

        await user.click(screen.getByText('← Volver al login'));
        expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument();
    });

    it('permite mostrar y ocultar la contraseña con el botón accesible', async () => {
        const user = userEvent.setup();
        renderLoginForm();

        const passwordInput = screen.getByLabelText('Contraseña');
        expect(passwordInput).toHaveAttribute('type', 'password');

        const toggleBtn = screen.getByRole('button', { name: 'Mostrar contraseña' });
        await user.click(toggleBtn);
        expect(passwordInput).toHaveAttribute('type', 'text');
        expect(screen.getByRole('button', { name: 'Ocultar contraseña' })).toHaveAttribute(
            'aria-pressed',
            'true'
        );

        await user.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
        expect(passwordInput).toHaveAttribute('type', 'password');
    });
});
