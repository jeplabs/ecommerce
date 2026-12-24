import { useAuth } from '@/app/providers';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Form } from '@/components/ui/Form/Form';
import { FieldError, FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import ForgotPasswordForm from '../ForgotPasswordForm/ForgotPasswordForm';
import authStyles from '../AuthPage.module.css';

type LoginFormData = {
    email: string;
    password: string;
};

export default function LoginForm() {
    const [formData, setFormData] = useState<LoginFormData>({
        email: '',
        password: '',
    });

    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showForgotPassword, setShowForgotPassword] = useState(false);

    const navigate = useNavigate();
    const { login } = useAuth();

    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
        if (error) {
            setError(null);
        }
    };

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (loading) return;
        setLoading(true);
        const { email, password } = formData;
        const result = await login(email, password);
        setLoading(false);

        if (result.success) {
            if (result.rol === 'ROLE_ADMIN') {
                navigate('/admin');
            } else {
                navigate('/profile');
            }
        } else {
            setError(result.error);
        }
    };

    if (showForgotPassword) {
        return (
            <ForgotPasswordForm
                onBack={() => setShowForgotPassword(false)}
                onSuccess={() => setShowForgotPassword(false)}
            />
        );
    }

    return (
        <Form variant="auth" onSubmit={handleSubmit}>
            <FormField label="Correo electrónico" htmlFor="email">
                <Input
                    type="email"
                    id="email"
                    name="email"
                    autoComplete="email"
                    placeholder="tu@correo.com"
                    value={formData.email}
                    onChange={handleChange}
                    required
                />
            </FormField>

            <FormField label="Contraseña" htmlFor="password">
                <div className={authStyles.passwordWrap}>
                    <Input
                        type={showPassword ? 'text' : 'password'}
                        id="password"
                        name="password"
                        autoComplete="current-password"
                        placeholder="Ingresa tu contraseña"
                        className={authStyles.passwordInput}
                        value={formData.password}
                        onChange={handleChange}
                        required
                    />
                    <button
                        type="button"
                        className={authStyles.passwordToggle}
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        aria-pressed={showPassword}
                    >
                        <span className="material-symbols-outlined" aria-hidden="true">
                            {showPassword ? 'visibility_off' : 'visibility'}
                        </span>
                    </button>
                </div>
            </FormField>

            {error && <FieldError>{error}</FieldError>}

            <div className={authStyles.forgotRow}>
                <button
                    type="button"
                    className={authStyles.forgotBtn}
                    onClick={() => setShowForgotPassword(true)}
                >
                    ¿Olvidaste tu contraseña?
                </button>
            </div>

            <Button type="submit" variant="primary" fullWidth disabled={loading}>
                {loading ? 'Iniciando sesión…' : 'Iniciar sesión'}
            </Button>
        </Form>
    );
}
