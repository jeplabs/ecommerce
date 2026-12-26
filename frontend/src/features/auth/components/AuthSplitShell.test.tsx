import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { AuthSplitShell } from './AuthSplitShell';

describe('AuthSplitShell', () => {
    it('renderiza panel de marca, contenido principal, enlaces de navegación y cumple WCAG 2.1 AA', async () => {
        const { container } = render(
            <MemoryRouter initialEntries={['/login']}>
                <AuthSplitShell
                    title="Iniciar sesión"
                    subtitle="Accede a tu cuenta para gestionar pedidos."
                    brandHeading="Tu cuenta siempre lista"
                    brandLead="Retoma tus pedidos y beneficios vigentes."
                    switchPrompt="¿Aún no tienes cuenta?"
                    switchLabel="Crear cuenta"
                    switchTo="/register"
                >
                    <p>Formulario de prueba</p>
                </AuthSplitShell>
            </MemoryRouter>
        );

        expect(screen.getByRole('heading', { name: 'Iniciar sesión', level: 1 })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Tu cuenta siempre lista', level: 2 })).toBeInTheDocument();
        expect(screen.getByText('Formulario de prueba')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Explorar catálogo' })).toHaveAttribute(
            'href',
            '/catalogo'
        );
        expect(screen.getByRole('link', { name: 'Crear cuenta' })).toHaveAttribute(
            'href',
            '/register'
        );

        const results = await axe(container);
        expect(results.violations).toHaveLength(0);
    });
});
