import type {
    CreatePromotionRequest,
    PromotionApi,
    PromotionStatus,
    UpdatePromotionRequest,
} from '@/features/promotions';

const INITIAL_PROMOTIONS: PromotionApi[] = [
    {
        id: 1,
        nombre: 'Black Friday 2026',
        descripcion: 'Descuento especial de temporada',
        porcentajeDescuento: 15,
        fechaInicio: '2026-01-01T00:00:00',
        fechaFin: '2026-12-31T23:59:59',
        activo: true,
        estadoVigencia: 'VIGENTE',
        productos: [{ id: 1, sku: 'TEST-001', nombre: 'Producto de prueba' }],
        categorias: [{ id: 1, nombre: 'Electrónica', slug: 'electronica' }],
        createdAt: '2026-01-01T10:00:00',
        updatedAt: '2026-01-01T10:00:00',
    },
    {
        id: 2,
        nombre: 'Cyber Monday',
        descripcion: 'Oferta programada',
        porcentajeDescuento: 20,
        fechaInicio: '2027-01-01T00:00:00',
        fechaFin: '2027-01-05T23:59:59',
        activo: true,
        estadoVigencia: 'PROGRAMADA',
        productos: [],
        categorias: [{ id: 1, nombre: 'Electrónica', slug: 'electronica' }],
        createdAt: '2026-01-02T10:00:00',
        updatedAt: '2026-01-02T10:00:00',
    },
];

let dynamicPromotions: PromotionApi[] = [];
let nextId = 100;

function computeStatus(activo: boolean, fechaInicio: string, fechaFin: string): PromotionStatus {
    if (!activo) return 'INACTIVA';
    const now = Date.now();
    const start = new Date(fechaInicio).getTime();
    const end = new Date(fechaFin).getTime();
    if (Number.isFinite(start) && now < start) return 'PROGRAMADA';
    if (Number.isFinite(end) && now > end) return 'EXPIRADA';
    return 'VIGENTE';
}

export function resetDynamicPromotions(): void {
    dynamicPromotions = INITIAL_PROMOTIONS.map((p) => ({
        ...p,
        productos: [...p.productos],
        categorias: [...p.categorias],
    }));
    nextId = 100;
}

export function getDynamicPromotions(estado?: string | null): PromotionApi[] {
    if (!estado) return dynamicPromotions;
    return dynamicPromotions.filter((p) => p.estadoVigencia === estado);
}

export function getDynamicPublicPromotions(): PromotionApi[] {
    return dynamicPromotions.filter((p) => p.estadoVigencia === 'VIGENTE');
}

export function getDynamicPromotionById(id: number): PromotionApi | undefined {
    return dynamicPromotions.find((p) => p.id === id);
}

export function createDynamicPromotion(payload: CreatePromotionRequest): PromotionApi {
    const nowIso = new Date().toISOString().slice(0, 19);
    const created: PromotionApi = {
        id: nextId++,
        nombre: payload.nombre,
        descripcion: payload.descripcion ?? null,
        porcentajeDescuento: payload.porcentajeDescuento,
        fechaInicio: payload.fechaInicio,
        fechaFin: payload.fechaFin,
        activo: payload.activo,
        estadoVigencia: computeStatus(payload.activo, payload.fechaInicio, payload.fechaFin),
        productos: payload.productoIds.map((id) => ({
            id,
            sku: `SKU-${id}`,
            nombre: `Producto ${id}`,
        })),
        categorias: payload.categoriaIds.map((id) => ({
            id,
            nombre: `Categoría ${id}`,
            slug: `categoria-${id}`,
        })),
        createdAt: nowIso,
        updatedAt: nowIso,
    };
    dynamicPromotions = [created, ...dynamicPromotions];
    return created;
}

export function updateDynamicPromotion(
    id: number,
    payload: UpdatePromotionRequest
): PromotionApi | null {
    const idx = dynamicPromotions.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const prev = dynamicPromotions[idx]!;
    const updated: PromotionApi = {
        ...prev,
        nombre: payload.nombre,
        descripcion: payload.descripcion ?? null,
        porcentajeDescuento: payload.porcentajeDescuento,
        fechaInicio: payload.fechaInicio,
        fechaFin: payload.fechaFin,
        activo: payload.activo,
        estadoVigencia: computeStatus(payload.activo, payload.fechaInicio, payload.fechaFin),
        productos: payload.productoIds.map((pid) => ({
            id: pid,
            sku: `SKU-${pid}`,
            nombre: `Producto ${pid}`,
        })),
        categorias: payload.categoriaIds.map((cid) => ({
            id: cid,
            nombre: `Categoría ${cid}`,
            slug: `categoria-${cid}`,
        })),
        updatedAt: new Date().toISOString().slice(0, 19),
    };
    dynamicPromotions[idx] = updated;
    return updated;
}

export function toggleDynamicPromotion(id: number): PromotionApi | null {
    const idx = dynamicPromotions.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const prev = dynamicPromotions[idx]!;
    const nextActivo = !prev.activo;
    const updated: PromotionApi = {
        ...prev,
        activo: nextActivo,
        estadoVigencia: computeStatus(nextActivo, prev.fechaInicio, prev.fechaFin),
        updatedAt: new Date().toISOString().slice(0, 19),
    };
    dynamicPromotions[idx] = updated;
    return updated;
}

export function deleteDynamicPromotion(id: number): boolean {
    const prevLen = dynamicPromotions.length;
    dynamicPromotions = dynamicPromotions.filter((p) => p.id !== id);
    return dynamicPromotions.length < prevLen;
}

resetDynamicPromotions();
