import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { MOCK_LOGIN_EMAIL } from '@/test/msw/fixtures/auth';
import RegisterForm from './RegisterForm';

function renderRegisterForm(onRegisterSuccess = vi.fn()) {
    return render(
        <MemoryRouter>
            <AppProviders>
                <RegisterForm onRegisterSuccess={onRegisterSuccess} />
            </AppProviders>
        </MemoryRouter>
    );
}

async function replaceValue(user: UserEvent, label: string, value: string) {
    const input = screen.getByLabelText(label);
    await user.clear(input);
    await user.type(input, value);
}

/**
 * `fireEvent.submit` se usa solo cuando el valor ingresado ya es inválido para la validación
 * nativa del navegador (p. ej. `type="email"`), que en jsdom bloquearía el envío por clic.
 * Así se verifica la validación JS propia del formulario detrás de la nativa.
 */
function submitBypassingNativeValidation() {
    fireEvent.submit(screen.getByRole('button', { name: 'Registrarse' }).closest('form')!);
}

describe('RegisterForm', () => {
    it('valida campos vacíos, longitudes mínimas, formato de email, complejidad de contraseña y coincidencia', async () => {
        const user = userEvent.setup();
        renderRegisterForm();

        // 1. Campos vacíos
        await user.click(screen.getByRole('button', { name: 'Registrarse' }));
        expect(screen.getByText('El nombre es obligatorio')).toBeInTheDocument();
        expect(screen.getByText('El apellido es obligatorio')).toBeInTheDocument();
        expect(screen.getByText('El pais es obligatorio')).toBeInTheDocument();
        expect(screen.getByText('El email es obligatorio')).toBeInTheDocument();
        expect(screen.getByText('La contraseña es obligatoria')).toBeInTheDocument();
        expect(screen.getByText('Debes confirmar la contraseña')).toBeInTheDocument();

        // 2. Longitudes < 2, email inválido, password < 8 y confirmación distinta
        await replaceValue(user, 'Nombre', 'A');
        await replaceValue(user, 'Apellido', 'B');
        await replaceValue(user, 'País', 'C');
        await replaceValue(user, 'Correo electrónico', 'invalido');
        await replaceValue(user, 'Contraseña', '123');
        await replaceValue(user, 'Confirmar contraseña', '456');
        submitBypassingNativeValidation();

        expect(
            screen.getByText('El nombre debe tener entre 2 y 100 caracteres')
        ).toBeInTheDocument();
        expect(
            screen.getByText('El apellido debe tener entre 2 y 100 caracteres')
        ).toBeInTheDocument();
        expect(
            screen.getByText('El país debe tener entre 2 y 100 caracteres')
        ).toBeInTheDocument();
        expect(screen.getByText('Formato de email inválido')).toBeInTheDocument();
        expect(
            screen.getByText('La contraseña debe tener al menos 8 caracteres')
        ).toBeInTheDocument();
        expect(screen.getByText('Las contraseñas no coinciden')).toBeInTheDocument();

        // 3. Password de 8+ caracteres pero sin mayúscula/número/especial
        await replaceValue(user, 'Contraseña', 'abcdefgh');
        await replaceValue(user, 'Confirmar contraseña', 'abcdefgh');
        submitBypassingNativeValidation();

        expect(
            screen.getByText(
                'La contraseña debe tener al menos una mayúscula, un número y un carácter especial'
            )
        ).toBeInTheDocument();
    });

    it('muestra error si el correo ya existe y registra un usuario válido invocando onRegisterSuccess', async () => {
        const user = userEvent.setup();
        const onSuccess = vi.fn();
        renderRegisterForm(onSuccess);

        const fillValidForm = async (email: string) => {
            await replaceValue(user, 'Nombre', 'Carlos');
            await replaceValue(user, 'Apellido', 'Pérez');
            await replaceValue(user, 'País', 'Guatemala');
            await replaceValue(user, 'Correo electrónico', email);
            await replaceValue(user, 'Contraseña', 'Password1!');
            await replaceValue(user, 'Confirmar contraseña', 'Password1!');
        };

        // Correo existente (409)
        await fillValidForm(MOCK_LOGIN_EMAIL);
        await user.click(screen.getByRole('button', { name: 'Registrarse' }));

        expect(await screen.findByText('El email ya está registrado')).toBeInTheDocument();
        expect(onSuccess).not.toHaveBeenCalled();

        // Correo nuevo
        await fillValidForm('nuevo.cliente.form@example.com');
        await user.click(screen.getByRole('button', { name: 'Registrarse' }));

        await waitFor(() => {
            expect(onSuccess).toHaveBeenCalledTimes(1);
        });
    });

    it('permite alternar visibilidad en ambos campos de contraseña', async () => {
        const user = userEvent.setup();
        renderRegisterForm();

        const passInput = screen.getByLabelText('Contraseña');
        const confirmInput = screen.getByLabelText('Confirmar contraseña');
        expect(passInput).toHaveAttribute('type', 'password');
        expect(confirmInput).toHaveAttribute('type', 'password');

        await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
        expect(passInput).toHaveAttribute('type', 'text');

        await user.click(screen.getByRole('button', { name: 'Mostrar confirmación de contraseña' }));
        expect(confirmInput).toHaveAttribute('type', 'text');
    });
});
