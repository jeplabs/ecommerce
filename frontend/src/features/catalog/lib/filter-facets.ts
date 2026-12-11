import type {
    CatalogFilterOpciones,
    CatalogFiltros,
    CatalogProduct,
    SpecFacetOption,
} from '../types';

/** Parámetros de URL reservados (no son claves de especificación). */
export const RESERVED_FILTER_PARAMS = new Set([
    'sort',
    'search',
    'precioMin',
    'precioMax',
]);

export function normalizeSpecDisplay(value: unknown): string {
    if (value == null || value === '') return '';
    return String(value).trim().replace(/\s+/g, ' ');
}

/** Valor normalizado para comparar en filtros y URL. */
export function normalizeSpecMatch(value: unknown): string {
    return normalizeSpecDisplay(value).replace(/\s/g, '');
}

/**
 * Extrae o adapta facetas dinámicas (usando serverFacets si está presente, o derivando de `productos[].specs`).
 */
export function extractFilterFacets(
    productos: CatalogProduct[],
    serverFacets?: Record<string, SpecFacetOption[]> | null
): CatalogFilterOpciones {
    if (serverFacets && Object.keys(serverFacets).length > 0) {
        const facetKeys = Object.keys(serverFacets).sort((a, b) =>
            a.localeCompare(b, 'es', { sensitivity: 'base' })
        );
        let precioMin = Infinity;
        let precioMax = -Infinity;
        if (productos?.length) {
            for (const prod of productos) {
                if (prod.precioVenta != null && !Number.isNaN(Number(prod.precioVenta))) {
                    const price = Number(prod.precioVenta);
                    precioMin = Math.min(precioMin, price);
                    precioMax = Math.max(precioMax, price);
                }
            }
        }
        return {
            specFacets: serverFacets,
            facetKeys,
            precioMin: precioMin === Infinity ? 0 : precioMin,
            precioMax: precioMax === -Infinity ? 10000 : precioMax,
        };
    }

    if (!productos?.length) {
        return {
            specFacets: {},
            facetKeys: [],
            precioMin: 0,
            precioMax: 10000,
        };
    }

    const facetMaps: Record<
        string,
        Map<string, { displayLabel: string; count: number }>
    > = {};
    let precioMin = Infinity;
    let precioMax = -Infinity;

    const addFacetValue = (key: string, raw: unknown) => {
        const displayLabel = normalizeSpecDisplay(raw);
        const matchValue = normalizeSpecMatch(raw);
        if (!matchValue) return;
        if (!facetMaps[key]) facetMaps[key] = new Map();
        const existing = facetMaps[key].get(matchValue);
        if (existing) {
            existing.count += 1;
        } else {
            facetMaps[key].set(matchValue, { displayLabel, count: 1 });
        }
    };

    for (const prod of productos) {
        if (prod.specs && typeof prod.specs === 'object') {
            for (const [key, raw] of Object.entries(prod.specs)) {
                addFacetValue(key, raw);
            }
        }
        if (prod.marca) {
            addFacetValue('Marca', prod.marca);
        }
        if (prod.precioVenta != null && !Number.isNaN(Number(prod.precioVenta))) {
            const price = Number(prod.precioVenta);
            precioMin = Math.min(precioMin, price);
            precioMax = Math.max(precioMax, price);
        }
    }

    const facetKeys = Object.keys(facetMaps).sort((a, b) =>
        a.localeCompare(b, 'es', { sensitivity: 'base' })
    );

    const specFacets: Record<string, SpecFacetOption[]> = {};
    for (const key of facetKeys) {
        specFacets[key] = Array.from(facetMaps[key].entries())
            .map(([matchValue, { displayLabel, count }]) => ({
                matchValue,
                displayLabel,
                count,
            }))
            .sort((a, b) =>
                a.displayLabel.localeCompare(b.displayLabel, 'es', { sensitivity: 'base' })
            );
    }

    return {
        specFacets,
        facetKeys,
        precioMin: precioMin === Infinity ? 0 : precioMin,
        precioMax: precioMax === -Infinity ? 10000 : precioMax,
    };
}

export function createEmptySpecs(facetKeys: string[] = []): Record<string, string[]> {
    return Object.fromEntries(facetKeys.map((key) => [key, []]));
}

export function createDefaultFiltros(opciones: CatalogFilterOpciones): CatalogFiltros {
    return {
        specs: createEmptySpecs(opciones?.facetKeys),
        precioMin: opciones?.precioMin ?? 0,
        precioMax: opciones?.precioMax ?? 10000,
        enPromocion: false,
    };
}

export function mergeFiltrosWithFacets(
    filtros: CatalogFiltros | null | undefined,
    opciones: CatalogFilterOpciones
): CatalogFiltros {
    const base = createDefaultFiltros(opciones);
    if (!filtros) return base;
    const specs = { ...base.specs };
    for (const key of opciones?.facetKeys ?? []) {
        specs[key] = Array.isArray(filtros.specs?.[key]) ? [...filtros.specs[key]] : [];
    }
    return {
        specs,
        precioMin: filtros.precioMin ?? base.precioMin,
        precioMax: filtros.precioMax ?? base.precioMax,
        enPromocion: Boolean(filtros.enPromocion),
    };
}

export function productMatchesSpecs(
    producto: CatalogProduct,
    specs: Record<string, string[]> | undefined
): boolean {
    if (!specs) return true;
    for (const [key, selected] of Object.entries(specs)) {
        if (!selected?.length) continue;
        const raw =
            producto.specs?.[key] ?? (key === 'Marca' ? producto.marca : undefined);
        const match = normalizeSpecMatch(raw);
        if (!match || !selected.includes(match)) return false;
    }
    return true;
}

export function applyProductFilters(
    productos: CatalogProduct[],
    filtros: CatalogFiltros | null | undefined,
    searchTerm = ''
): CatalogProduct[] {
    if (!productos?.length) return [];

    let resultado = [...productos];

    if (filtros) {
        const { precioMin, precioMax, specs, enPromocion } = filtros;
        resultado = resultado.filter((p) => {
            if (enPromocion && !p.tienePromocion) return false;
            const effectivePrice =
                p.tienePromocion && p.precioConDescuento != null
                    ? Number(p.precioConDescuento)
                    : Number(p.precioVenta) || 0;
            if (effectivePrice < precioMin || effectivePrice > precioMax) return false;
            return productMatchesSpecs(p, specs);
        });
    }

    const term = searchTerm?.trim();
    if (term) {
        const lower = term.toLowerCase();
        resultado = resultado.filter((p) => p.nombre?.toLowerCase().includes(lower));
    }

    return resultado;
}

export function countActiveFilters(
    filtros: CatalogFiltros | null | undefined,
    opciones: CatalogFilterOpciones
): number {
    if (!filtros) return 0;
    let count = 0;
    for (const values of Object.values(filtros.specs || {})) {
        count += values?.length ?? 0;
    }
    const defMin = opciones?.precioMin ?? 0;
    const defMax = opciones?.precioMax ?? 10000;
    if (filtros.precioMin !== defMin) count += 1;
    if (filtros.precioMax !== defMax) count += 1;
    if (filtros.enPromocion) count += 1;
    return count;
}
