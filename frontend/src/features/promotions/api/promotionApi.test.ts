import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '@/config';
import { ApiError } from '@/lib';
import { setAccessToken } from '@/lib/auth-token-store';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { server } from '@/test/msw/server';
import { promotionApi } from './promotionApi';

describe('promotionApi', () => {
    beforeEach(() => {
        setAccessToken(mockAdminAuthTokenResponse.token);
    });

    it('lista promociones vigentes (público) y promociones admin con/sin filtro', async () => {
        const vigentes = await promotionApi.listarVigentes();
        expect(vigentes).toHaveLength(1);
        expect(vigentes[0]?.estadoVigencia).toBe('VIGENTE');

        const todas = await promotionApi.listarAdmin();
        expect(todas).toHaveLength(2);

        const programadas = await promotionApi.listarAdmin('PROGRAMADA');
        expect(programadas).toHaveLength(1);
        expect(programadas[0]?.nombre).toBe('Cyber Monday');
    });

    it('obtiene, crea, actualiza, alterna estado y elimina una promoción', async () => {
        const existente = await promotionApi.obtenerAdmin(1);
        expect(existente.id).toBe(1);

        const creada = await promotionApi.crearAdmin({
            nombre: 'Navidad 2026',
            descripcion: 'Campaña navideña',
            porcentajeDescuento: 30,
            fechaInicio: '2026-12-01T00:00:00',
            fechaFin: '2026-12-25T23:59:59',
            activo: true,
            productoIds: [1],
            categoriaIds: [1],
        });
        expect(creada.nombre).toBe('Navidad 2026');

        const actualizada = await promotionApi.actualizarAdmin(creada.id, {
            nombre: 'Navidad Extendida',
            descripcion: 'Hasta año nuevo',
            porcentajeDescuento: 35,
            fechaInicio: '2026-12-01T00:00:00',
            fechaFin: '2026-12-31T23:59:59',
            activo: true,
            productoIds: [1],
            categoriaIds: [],
        });
        expect(actualizada.nombre).toBe('Navidad Extendida');
        expect(actualizada.porcentajeDescuento).toBe(35);

        const pausada = await promotionApi.toggleEstadoAdmin(creada.id);
        expect(pausada.activo).toBe(false);

        await expect(promotionApi.eliminarAdmin(creada.id)).resolves.toBeUndefined();
    });

    it('lanza ApiError cuando el backend responde con error HTTP', async () => {
        server.use(
            http.get(`${API_URL}/api/promociones`, () =>
                HttpResponse.json({ message: 'Servicio no disponible' }, { status: 503 })
            ),
            http.get(`${API_URL}/api/promociones/admin/999`, () =>
                HttpResponse.json({ error: 'Promoción no encontrada' }, { status: 404 })
            ),
            http.post(`${API_URL}/api/promociones`, () =>
                HttpResponse.json({ error: 'Porcentaje inválido' }, { status: 400 })
            ),
            http.put(`${API_URL}/api/promociones/999`, () =>
                HttpResponse.json({ error: 'Promoción no encontrada' }, { status: 404 })
            ),
            http.delete(`${API_URL}/api/promociones/999`, () =>
                HttpResponse.json({ error: 'Promoción no encontrada' }, { status: 404 })
            )
        );

        await expect(promotionApi.listarVigentes()).rejects.toThrow(ApiError);
        await expect(promotionApi.obtenerAdmin(999)).rejects.toThrow('Promoción no encontrada');
        await expect(
            promotionApi.crearAdmin({
                nombre: 'Bad',
                porcentajeDescuento: 10,
                fechaInicio: '2026-01-01T00:00:00',
                fechaFin: '2026-01-02T00:00:00',
                activo: true,
                productoIds: [1],
                categoriaIds: [],
            })
        ).rejects.toThrow('Porcentaje inválido');
        await expect(
            promotionApi.actualizarAdmin(999, {
                nombre: 'Bad',
                porcentajeDescuento: 10,
                fechaInicio: '2026-01-01T00:00:00',
                fechaFin: '2026-01-02T00:00:00',
                activo: true,
                productoIds: [1],
                categoriaIds: [],
            })
        ).rejects.toThrow('Promoción no encontrada');
        await expect(promotionApi.eliminarAdmin(999)).rejects.toThrow('Promoción no encontrada');
    });
});

