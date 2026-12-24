import { useNavigate } from 'react-router-dom';
import { useAuth, useCart } from '@/app/providers';
import { useToast } from '@/stores';
import type { PackApi } from '@/features/promotions';
import HomeContent from './HomeContent';

export function HomeRoute() {
    const { isAuthenticated, userRol } = useAuth();
    const isAdmin = userRol === 'ROLE_ADMIN';
    const { addToCart, addPackToCart } = useCart();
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

    const handleAddPack = async (pack: PackApi) => {
        if (!isAuthenticated) {
            navigate('/login');
            return;
        }
        const result = await addPackToCart(pack.id, 1);
        if (result.success) {
            showSuccess(`${pack.nombre} agregado al carrito`);
        } else {
            showError(result.error || 'No se pudo agregar el pack al carrito');
        }
    };

    return (
        <HomeContent
            onAddToCart={isAdmin ? undefined : handleAddToCart}
            onAddPack={isAdmin ? undefined : handleAddPack}
        />
    );
}

export { HomeRoute as HomePage };
export default HomeRoute;
