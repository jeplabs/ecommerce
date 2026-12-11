import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProviders, ProfileProvider } from '@/app/providers';
import { createAppQueryClient } from '@/lib/react-query';
import { clearAuthTokens, setAccessToken } from '@/lib/auth-token-store';
import { server } from '@/test/msw/server';
import { mockAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { resetDynamicAddresses } from '@/test/msw/fixtures/address-registry';
import AddressesTab from './AddressesTab';

function createWrapper() {
    const queryClient = createAppQueryClient();
    return function Wrapper({ children }: { children: ReactNode }) {
        return (
            <MemoryRouter initialEntries={['/profile/direcciones']}>
                <AppProviders queryClient={queryClient}>
                    <ProfileProvider>{children}</ProfileProvider>
                </AppProviders>
            </MemoryRouter>
        );
    };
}

describe('AddressesTab', () => {
    beforeEach(() => {
        resetDynamicAddresses();
        setAccessToken(mockAuthTokenResponse.token);
        localStorage.setItem('has_session', '1');
    });

    afterEach(() => {
        clearAuthTokens();
    });

    it('lista direcciones, crea una nueva, cambia principal y elimina con confirmación', async () => {
        const user = userEvent.setup();
        render(<AddressesTab />, { wrapper: createWrapper() });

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

        // Cancelar confirmación de eliminación y luego confirmar
        const deleteBtns = screen.getAllByRole('button', { name: 'Eliminar' });
        await user.click(deleteBtns[deleteBtns.length - 1]!);
        await user.click(screen.getByRole('button', { name: 'No' }));
        expect(screen.queryByText('¿Eliminar esta dirección?')).not.toBeInTheDocument();

        const deleteBtnsAgain = screen.getAllByRole('button', { name: 'Eliminar' });
        await user.click(deleteBtnsAgain[deleteBtnsAgain.length - 1]!);
        await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }));

        await waitFor(() => {
            expect(screen.queryByText('Trabajo')).not.toBeInTheDocument();
        });
    });

    it('edita una dirección existente y muestra estado vacío cuando no hay direcciones', async () => {
        const user = userEvent.setup();
        render(<AddressesTab />, { wrapper: createWrapper() });

        expect(await screen.findByText('Casa')).toBeInTheDocument();

        await user.click(screen.getAllByRole('button', { name: 'Editar' })[0]!);
        const aliasInput = screen.getByLabelText(/Alias/i);
        await user.clear(aliasInput);
        await user.type(aliasInput, 'Casa Principal');
        await user.click(screen.getByRole('button', { name: /Guardar cambios/i }));

        expect(await screen.findByText('Casa Principal')).toBeInTheDocument();

        // Estado vacío cuando la API devuelve []
        server.use(http.get('*/api/direcciones', () => HttpResponse.json([])));
        render(<AddressesTab />, { wrapper: createWrapper() });
        expect(await screen.findByText('No tienes direcciones guardadas.')).toBeInTheDocument();
    });
});
