import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, describe, expect, it } from 'vitest';
import { getCurrencyConfig, setCurrencyConfig } from '@/utils/format';
import { PriceDisplay, formatDiscountPercentage } from './PriceDisplay';

const INITIAL_CURRENCY = { ...getCurrencyConfig() };

describe('PriceDisplay', () => {
    afterEach(() => {
        setCurrencyConfig(INITIAL_CURRENCY);
    });

    it('formatea porcentajes enteros sin .00 y conserva decimales significativos', () => {
        expect(formatDiscountPercentage(15)).toBe('-15%');
        expect(formatDiscountPercentage(15.0)).toBe('-15%');
        expect(formatDiscountPercentage(12.5)).toBe('-12.5%');
    });

    it('renderiza solo el precio normal cuando no hay promoción vigente', () => {
        setCurrencyConfig({ codigo: 'GTQ', simbolo: 'Q', decimales: 2, locale: 'es-GT' });

        render(<PriceDisplay precioNormal={1000} tienePromocion={false} />);

        expect(screen.getByText('Q 1,000.00')).toBeInTheDocument();
        expect(screen.queryByText(/Ahorras/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    });

    it('renderiza precio con descuento, tachado, porcentaje y ahorro en GTQ (2 decimales)', () => {
        setCurrencyConfig({ codigo: 'GTQ', simbolo: 'Q', decimales: 2, locale: 'es-GT' });

        render(
            <PriceDisplay
                precioNormal={1000}
                tienePromocion={true}
                precioConDescuento={850}
                porcentajeDescuento={15}
                montoDescuento={150}
            />
        );

        expect(screen.getByText('Q 850.00')).toBeInTheDocument();
        expect(screen.getByText('Q 1,000.00')).toBeInTheDocument();
        expect(screen.getByText('-15%')).toBeInTheDocument();
        expect(screen.getByText('Ahorras Q 150.00')).toBeInTheDocument();
        expect(screen.getByText(/Precio anterior:/i)).toBeInTheDocument();
        expect(screen.getByText(/Precio con descuento:/i)).toBeInTheDocument();
    });

    it('respeta formato CLP sin decimales (0 decimales)', () => {
        setCurrencyConfig({ codigo: 'CLP', simbolo: '$', decimales: 0, locale: 'es-CL' });

        render(
            <PriceDisplay
                precioNormal={22650}
                tienePromocion={true}
                precioConDescuento={19252}
                porcentajeDescuento={15}
                montoDescuento={3398}
            />
        );

        expect(screen.getByText(/\$ 19[.,]252/)).toBeInTheDocument();
        expect(screen.getByText(/\$ 22[.,]650/)).toBeInTheDocument();
        expect(screen.getByText(/Ahorras \$ 3[.,]398/)).toBeInTheDocument();
    });

    it('cumple con las normas de accesibilidad WCAG 2.1 AA (axe-core)', async () => {
        setCurrencyConfig({ codigo: 'GTQ', simbolo: 'Q', decimales: 2, locale: 'es-GT' });

        const { container } = render(
            <PriceDisplay
                precioNormal={1000}
                tienePromocion={true}
                precioConDescuento={850}
                porcentajeDescuento={15}
                montoDescuento={150}
                size="lg"
            />
        );

        const results = await axe(container);
        expect(results).toHaveNoViolations();
    });
});
