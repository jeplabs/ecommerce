import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { createAppQueryClient } from '@/lib/react-query';
import { mockCategories } from '@/test/msw/fixtures/categories';
import { mockProduct } from '@/test/msw/fixtures/products';
import { ProductForm } from './ProductForm';

function renderProductForm(props: Partial<React.ComponentProps<typeof ProductForm>> = {}) {
    const queryClient = createAppQueryClient();
    return render(
        <AppProviders queryClient={queryClient}>
            <ProductForm
                onSubmit={vi.fn()}
                arbolCategorias={mockCategories}
                {...props}
            />
        </AppProviders>
    );
}

describe('ProductForm', () => {
    it('valida campos requeridos al enviar vacío y permite crear un producto completo', async () => {
        const user = userEvent.setup();
        const onSubmit = vi.fn().mockResolvedValue(undefined);
        const onCancel = vi.fn();

        renderProductForm({ onSubmit, onCancel });

        await user.click(screen.getByRole('button', { name: 'Agregar Producto' }));
        expect(onSubmit).not.toHaveBeenCalled();

        await user.type(screen.getByLabelText(/^SKU$/i), 'SKU-NEW-01');
        await user.type(screen.getByLabelText(/^Nombre$/i), 'Teclado Mecánico Pro');
        await user.type(screen.getByLabelText(/^Descripción$/i), 'Teclado RGB switches red');
        await user.type(screen.getByLabelText(/^Precio$/i), '120');
        await user.type(screen.getByLabelText(/^Stock$/i), '15');

        await user.selectOptions(
            screen.getByLabelText(/^Categoria$/i),
            String(mockCategories[0]!.id)
        );
        await user.selectOptions(
            screen.getByLabelText(/^Subcategoria$/i),
            String(mockCategories[0]!.subcategorias[0]!.id)
        );

        // Agregar especificación técnica
        await user.click(screen.getByRole('button', { name: /\+ Agregar/i }));
        const keyInputs = screen.getAllByPlaceholderText(/Clave \(ej\. Color\)/i);
        const valInputs = screen.getAllByPlaceholderText(/Valor \(ej\. Rojo\)/i);
        await user.type(keyInputs[0]!, 'Switch');
        await user.type(valInputs[0]!, 'Red');

        // Agregar URL de imagen manual
        await user.type(
            screen.getByPlaceholderText(/https:\/\/ejemplo\.com\/imagen\.jpg/i),
            'https://cdn.example.com/kb.webp'
        );
        await user.click(screen.getByRole('button', { name: /Agregar URL/i }));

        await user.click(screen.getByRole('button', { name: 'Agregar Producto' }));

        await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));

        await user.click(screen.getByRole('button', { name: 'Cancelar' }));
        expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it('precarga datos en modo edición y envía actualización', async () => {
        const user = userEvent.setup();
        const onSubmit = vi.fn().mockResolvedValue(undefined);

        renderProductForm({
            initialData: {
                ...mockProduct,
                price: mockProduct.precioVenta,
                descripcion: mockProduct.descripcion ?? undefined,
                categorias: [mockCategories[0]!, mockCategories[0]!.subcategorias[0]!],
                specs: { Marca: 'JEPLabs' },
            },
            onSubmit,
        });

        const nameInput = screen.getByLabelText(/^Nombre$/i) as HTMLInputElement;
        expect(nameInput.value).toBe(mockProduct.nombre);

        await user.clear(nameInput);
        await user.type(nameInput, 'Producto Editado Pro');

        await user.click(screen.getByRole('button', { name: 'Actualizar Producto' }));

        await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    });
});
