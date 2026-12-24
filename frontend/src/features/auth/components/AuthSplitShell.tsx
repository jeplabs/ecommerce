import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styles from './AuthPage.module.css';

export type AuthSplitShellProps = {
    title: string;
    subtitle: string;
    brandHeading: string;
    brandLead: string;
    switchPrompt: string;
    switchLabel: string;
    switchTo: string;
    children: ReactNode;
};

const ACCOUNT_CAPABILITIES = [
    {
        icon: 'local_shipping',
        text: 'Seguimiento en tiempo real de tus pedidos y comprobantes',
    },
    {
        icon: 'shopping_bag',
        text: 'Carrito sincronizado, direcciones guardadas y retiro en sucursal',
    },
    {
        icon: 'sell',
        text: 'Acceso directo a packs promocionales y cupones activos',
    },
];

export function AuthSplitShell({
    title,
    subtitle,
    brandHeading,
    brandLead,
    switchPrompt,
    switchLabel,
    switchTo,
    children,
}: AuthSplitShellProps) {
    return (
        <section className={styles.authPage} aria-label={title}>
            <div className={styles.authSplit}>
                <aside className={styles.brandPanel}>
                    <div className={styles.brandTop}>
                        <span className={styles.brandMark}>JEPLabs</span>
                        <h2 className={styles.brandHeading}>{brandHeading}</h2>
                        <p className={styles.brandLead}>{brandLead}</p>
                        <ul className={styles.featureList}>
                            {ACCOUNT_CAPABILITIES.map((item) => (
                                <li key={item.icon} className={styles.featureItem}>
                                    <span
                                        className={`material-symbols-outlined ${styles.featureIcon}`}
                                        aria-hidden="true"
                                    >
                                        {item.icon}
                                    </span>
                                    <span>{item.text}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className={styles.brandFooter}>
                        <Link to="/catalogo" className={styles.catalogLink}>
                            Explorar catálogo
                        </Link>
                    </div>
                </aside>

                <div className={styles.formPanel}>
                    <header className={styles.formHeader}>
                        <h1 className={styles.formTitle}>{title}</h1>
                        <p className={styles.formSubtitle}>{subtitle}</p>
                    </header>

                    <div className={styles.formBody}>{children}</div>

                    <footer className={styles.formFooter}>
                        <span>{switchPrompt}</span>
                        <Link to={switchTo} className={styles.switchLink}>
                            {switchLabel}
                        </Link>
                    </footer>
                </div>
            </div>
        </section>
    );
}

export default AuthSplitShell;
