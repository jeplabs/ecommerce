import { useNavigate } from 'react-router-dom';
import { RegisterForm } from '@/features/auth';
import { AuthSplitShell } from '@/features/auth/components/AuthSplitShell';

export default function RegisterRoute() {
    const navigate = useNavigate();

    return (
        <AuthSplitShell
            title="Registrarse"
            subtitle="Crea tu cuenta en pocos pasos para comprar y hacer seguimiento de tus envíos."
            brandHeading="Compra más rápido en cada visita"
            brandLead="Guarda tus direcciones de entrega, arma packs promocionales y revisa el estado de cada orden."
            switchPrompt="¿Ya tienes cuenta?"
            switchLabel="Iniciar sesión"
            switchTo="/login"
        >
            <RegisterForm onRegisterSuccess={() => navigate('/login')} />
        </AuthSplitShell>
    );
}
