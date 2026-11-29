import { useAuth, useCart } from '@/app/providers';
import { useToast } from '@/stores';
import { useNavigate } from 'react-router-dom';

import { useCheckoutSuccessRecommendations } from '../../../hooks/useCheckoutSuccessRecommendations';
import { ProductSlider } from '@/components/ui/ProductSlider/ProductSlider';
import type { OrderApi } from '../../../types/order';
import styles from './CheckoutSuccessRecommendations.module.css';

type CheckoutSuccessRecommendationsProps = {
    orden: OrderApi | null | undefined;
};

export default function CheckoutSuccessRecommendations({ orden }: CheckoutSuccessRecommendationsProps) {
    const navigate = useNavigate();
    const { isAuthenticated } = useAuth();
    const { addToCart } = useCart();
    const { showSuccess, showError } = useToast();
    const { recommended, offers, loading } = useCheckoutSuccessRecommendations(orden);

    const handleAddToCart = async (productoId: number, productoNombre: string) => {
        if (!isAuthenticated) {
            navigate('/login');
            return;
        }
        const result = await addToCart(productoId, 1);
        if (result.success) {
            showSuccess(`${productoNombre} agregado al carrito`);
        } else {
            showError(result.error || 'No se pudo agregar el producto');
        }
    };

    if (loading) {
        return (
            <section className={styles.root} aria-busy="true">
                <p className={styles.loading}>Cargando sugerencias…</p>
            </section>
        );
    }

    if (recommended.length === 0 && offers.length === 0) {
        return null;
    }

    return (
        <section
            className={styles.root}
            aria-labelledby="checkout-recommendations-title"
        >
            <div className={styles.intro}>
                <h2 id="checkout-recommendations-title">También te puede interesar</h2>
                <p>Descubre más productos mientras preparamos tu pedido.</p>
            </div>

            <div className={styles.sliders}>
                {recommended.length > 0 && (
                    <ProductSlider
                        title="Recomendados para ti"
                        products={recommended}
                        onAddToCart={handleAddToCart}
                    />
                )}
                {offers.length > 0 && (
                    <ProductSlider
                        title="Más del catálogo"
                        products={offers}
                        onAddToCart={handleAddToCart}
                    />
                )}
            </div>
        </section>
    );
}
