import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppProviders, ProfileProvider } from '@/app/providers';
import { setAccessToken } from '@/lib/auth-token-store';
import { mockAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { resetDynamicAddresses } from '@/test/msw/fixtures/address-registry';
import AddressesTab from './AddressesTab';

function Wrapper({ children }: { children: ReactNode }) {
    return (
        <MemoryRouter initialEntries={['/profile/direcciones']}>
            <AppProviders>
                <ProfileProvider>{children}</ProfileProvider>
            </AppProviders>
        </MemoryRouter>
    );
}

describe('AddressesTab', () => {
    beforeEach(() => {
        resetDynamicAddresses();
        setAccessToken(mockAuthTokenResponse.token);
        localStorage.setItem('has_session', '1');
    });

    it('lista direcciones, crea una nueva, cambia principal y elimina con confirmación', async () => {
        const user = userEvent.setup();
        render(<AddressesTab />, { wrapper: Wrapper });

        expect(await screen.findByText('Casa')).toBeInTheDocument();

        // Abrir formulario de creación
        await user.click(screen.getByRole('button', { name: '+ Nueva dirección' }));

        await user.type(screen.getByLabelText(/Alias/i), 'Trabajo');
        await user.type(screen.getByLabelText(/Teléfono/i), '+502 5555 1234');
        await user.type(screen.getByLabelText(/^Dirección/i), 'Calle 15 Zona 10');
        await user.selectOptions(screen.getByLabelText(/Departamento/i), 'Guatemala');
        await user.selectOptions(screen.getByLabelText(/Municipio/i), 'Ciudad de Guatemala');
        await user.type(screen.getByLabelText(/Código postal/i), '01010');

        await user.click(screen.getByRole('button', { name: /Agregar dirección/i }));

        expect(await screen.findByText('Trabajo')).toBeInTheDocument();

        // Marcar "Trabajo" como principal
        const principalBtns = screen.getAllByRole('button', { name: 'Hacer principal' });
        await user.click(principalBtns[0]!);

        await waitFor(() => {
            expect(screen.getByText('Dirección principal actualizada')).toBeInTheDocument();
        });

        // Eliminar la dirección "Trabajo" con confirmación
        const deleteBtns = screen.getAllByRole('button', { name: 'Eliminar' });
        await user.click(deleteBtns[deleteBtns.length - 1]!);

        await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }));

        await waitFor(() => {
            expect(screen.queryByText('Trabajo')).not.toBeInTheDocument();
        });
    });
});
