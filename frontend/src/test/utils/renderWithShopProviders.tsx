import { render, type RenderOptions } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { AppProviders } from '@/app/providers/AppProviders';
import { createAppQueryClient } from '@/lib/react-query';
import type { ReactElement, ReactNode } from 'react';
import { MemoryRouter, type MemoryRouterProps } from 'react-router-dom';

type RenderWithShopProvidersOptions = Omit<RenderOptions, 'wrapper'> & {
    routerProps?: MemoryRouterProps;
    queryClient?: QueryClient;
};

export function renderWithShopProviders(
    ui: ReactElement,
    options: RenderWithShopProvidersOptions = {}
) {
    const { routerProps, queryClient = createAppQueryClient(), ...renderOptions } = options;

    function Wrapper({ children }: { children: ReactNode }) {
        return (
            <MemoryRouter {...routerProps}>
                <AppProviders queryClient={queryClient}>{children}</AppProviders>
            </MemoryRouter>
        );
    }

    return render(ui, { wrapper: Wrapper, ...renderOptions });
}
