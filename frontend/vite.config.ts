import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');

    return {
        plugins: [react()],
        resolve: {
            alias: {
                '@': path.resolve(__dirname, './src'),
                '@/app': path.resolve(__dirname, './src/app'),
                '@/components': path.resolve(__dirname, './src/components'),
                '@/features': path.resolve(__dirname, './src/features'),
                '@/lib': path.resolve(__dirname, './src/lib'),
                '@/stores': path.resolve(__dirname, './src/stores'),
                '@/utils': path.resolve(__dirname, './src/utils'),
                '@/config': path.resolve(__dirname, './src/config'),
                '@/hooks': path.resolve(__dirname, './src/hooks'),
                '@/assets': path.resolve(__dirname, './src/assets'),
            },
        },
        optimizeDeps: {
            include: [],
        },
        build: {
            rollupOptions: {
                output: {
                    manualChunks: {
                        'react-vendor': ['react', 'react-dom', 'react-router-dom'],
                        'forms-vendor': ['react-hook-form', '@hookform/resolvers', 'zod'],
                    },
                },
            },
        },
        esbuild: {
            drop: mode === 'production' ? ['console', 'debugger'] : [],
        },
        test: {
            globals: true,
            environment: 'jsdom',
            setupFiles: ['./src/test/setup.ts'],
            include: ['src/**/*.{test,spec}.{ts,tsx}'],
            css: true,
            testTimeout: 15000,
            hookTimeout: 15000,
            env: {
                VITE_API_URL: env.VITE_API_URL || 'http://localhost:8080',
            },
            coverage: {
                provider: 'v8',
                reporter: ['text', 'html'],
                include: [
                    'src/app/**/*.{ts,tsx}',
                    'src/components/**/*.{ts,tsx}',
                    'src/features/**/*.{ts,tsx}',
                    'src/hooks/**/*.{ts,tsx}',
                    'src/lib/**/*.{ts,tsx}',
                    'src/stores/**/*.{ts,tsx}',
                    'src/utils/**/*.{ts,tsx}',
                ],
                exclude: [
                    'src/main.tsx',
                    'src/test/**',
                    '**/*.d.ts',
                    '**/*.test.{ts,tsx}',
                    '**/*.spec.{ts,tsx}',
                    '**/*.module.css',
                    '**/*.css',
                    '**/index.ts',
                    '**/types.ts',
                    '**/types/**',
                ],
                thresholds: {
                    lines: 90,
                    statements: 90,
                    branches: 85,
                    functions: 90,
                },
            },
        },
    };
});
