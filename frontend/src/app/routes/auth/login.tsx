import { LoginForm } from '@/features/auth';
import { AuthSplitShell } from '@/features/auth/components/AuthSplitShell';

export default function LoginRoute() {
    return (
        <AuthSplitShell
            title="Iniciar sesión"
            subtitle="Accede a tu cuenta para gestionar pedidos, direcciones y tu carrito."
            brandHeading="Tu cuenta de compras, siempre lista"
            brandLead="Retoma tus pedidos, revisa tus comprobantes y aprovecha beneficios vigentes desde un solo lugar."
            switchPrompt="¿Aún no tienes cuenta?"
            switchLabel="Crear cuenta"
            switchTo="/register"
        >
            <LoginForm />
        </AuthSplitShell>
    );
}
