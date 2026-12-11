import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ImagesSection } from './ImagesSection';
import * as cloudinaryService from '../../../services/cloudinaryService';
import type { AdminProductFormImage } from '../../../lib/product-image-admin';

vi.mock('../../../services/cloudinaryService', async () => {
    const actual = await vi.importActual<typeof import('../../../services/cloudinaryService')>(
        '../../../services/cloudinaryService'
    );
    return {
        ...actual,
        uploadImageToCloudinary: vi.fn(),
    };
});

const baseImages: AdminProductFormImage[] = [
    {
        id: 'img-1',
        backendId: null,
        type: 'url',
        url: 'https://cdn.example.com/1.webp',
        file: null,
        preview: 'https://cdn.example.com/1.webp',
        principal: true,
        persisted: false,
    },
    {
        id: 'img-2',
        backendId: null,
        type: 'url',
        url: 'https://cdn.example.com/2.webp',
        file: null,
        preview: 'https://cdn.example.com/2.webp',
        principal: false,
        persisted: false,
    },
];

describe('ImagesSection', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('rechaza archivos que no son imágenes al hacer drop en la dropzone', () => {
        const onAddUploadedUrls = vi.fn();
        render(
            <ImagesSection
                images={[]}
                urlInput=""
                onUrlInputChange={vi.fn()}
                onAddUrl={vi.fn()}
                onAddUploadedUrls={onAddUploadedUrls}
                onRemove={vi.fn()}
                onSetPrincipal={vi.fn()}
            />
        );

        const dropzone = screen.getByRole('button', { name: 'Subir imágenes a Cloudinary' });
        fireEvent.dragOver(dropzone);
        expect(screen.getByText('¡Suelta las imágenes aquí!')).toBeInTheDocument();

        fireEvent.dragLeave(dropzone);
        expect(
            screen.getByText('Arrastra tus imágenes aquí o haz clic para explorar')
        ).toBeInTheDocument();

        const pdfFile = new File(['dummy'], 'doc.pdf', { type: 'application/pdf' });
        fireEvent.drop(dropzone, { dataTransfer: { files: [pdfFile] } });

        expect(
            screen.getByText(/selecciona al menos un archivo de imagen válido/i)
        ).toBeInTheDocument();
        expect(onAddUploadedUrls).not.toHaveBeenCalled();
    });

    it('sube imágenes válidas a Cloudinary mediante drop y notifica las URLs subidas', async () => {
        const onAddUploadedUrls = vi.fn();
        vi.mocked(cloudinaryService.uploadImageToCloudinary).mockImplementation(
            async (_file, onProgress) => {
                onProgress?.(50);
                onProgress?.(100);
                return {
                    secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/prod.webp',
                    public_id: 'prod',
                    format: 'webp',
                    width: 800,
                    height: 800,
                    bytes: 12000,
                };
            }
        );

        render(
            <ImagesSection
                images={baseImages}
                urlInput=""
                onUrlInputChange={vi.fn()}
                onAddUrl={vi.fn()}
                onAddUploadedUrls={onAddUploadedUrls}
                onRemove={vi.fn()}
                onSetPrincipal={vi.fn()}
            />
        );

        const dropzone = screen.getByRole('button', { name: 'Subir imágenes a Cloudinary' });
        const imgFile = new File(['img-bytes'], 'foto.webp', { type: 'image/webp' });
        fireEvent.drop(dropzone, { dataTransfer: { files: [imgFile] } });

        await waitFor(() => {
            expect(onAddUploadedUrls).toHaveBeenCalledWith([
                'https://res.cloudinary.com/demo/image/upload/v1/prod.webp',
            ]);
        });
    });

    it('muestra error local si falla la subida a Cloudinary y permite marcar imagen principal', async () => {
        const onSetPrincipal = vi.fn();
        vi.mocked(cloudinaryService.uploadImageToCloudinary).mockRejectedValueOnce(
            new cloudinaryService.CloudinaryUploadError('Cuota excedida')
        );

        const { container } = render(
            <ImagesSection
                images={baseImages}
                urlInput=""
                onUrlInputChange={vi.fn()}
                onAddUrl={vi.fn()}
                onAddUploadedUrls={vi.fn()}
                onRemove={vi.fn()}
                onSetPrincipal={onSetPrincipal}
            />
        );

        const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
        const imgFile = new File(['img'], 'fail.png', { type: 'image/png' });
        fireEvent.change(fileInput, { target: { files: [imgFile] } });

        await waitFor(() => {
            expect(
                screen.getByText(/Error al subir "fail\.png": Cuota excedida/i)
            ).toBeInTheDocument();
        });

        // Marcar segunda imagen como principal mediante el botón ★
        fireEvent.click(screen.getByTitle('Marcar como principal'));
        expect(onSetPrincipal).toHaveBeenCalledWith('img-2');
    });
});
