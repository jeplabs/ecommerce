import { useNavigate } from 'react-router-dom';import { useAuth, useCart } from '@/app/providers';
import { useToast } from '@/stores';
import HomeContent from './HomeContent';

export function HomeRoute() {
    const { isAuthenticated, userRol } = useAuth();
    const isAdmin = userRol === 'ROLE_ADMIN';
    const { addToCart } = useCart();
    const { showSuccess, showError } = useToast();
    const navigate = useNavigate();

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

    return <HomeContent onAddToCart={isAdmin ? undefined : handleAddToCart} />;
}

export { HomeRoute as HomePage };
export default HomeRoute;
