import type { ReactNode } from 'react';
import styles from './PaymentMethodInfoCard.module.css';

export type PaymentMethodInfoCardProps = {
    title: string;
    badgeText?: string;
    promoBadge?: string | null;
    promoDetail?: string | null;
    description?: ReactNode;
    features?: ReactNode[];
    children?: ReactNode;
};

/**
 * Tarjeta de información para métodos de pago en el checkout.
 * Unifica el estilo visual (banner, badge y lista de características con checkmarks).
 */
export default function PaymentMethodInfoCard({
    title,
    badgeText,
    promoBadge,
    promoDetail,
    description,
    features = [],
    children,
}: PaymentMethodInfoCardProps) {
    return (
        <div className={styles.root}>
            <div className={styles.banner}>
                <span className={styles.logo}>{title}</span>
                <div className={styles.badges}>
                    {promoBadge && <span className={styles.promoBadge}>{promoBadge}</span>}
                    {badgeText && <span className={styles.badge}>{badgeText}</span>}
                </div>
            </div>

            {promoDetail && (
                <p className={styles.promoDetail} role="status">
                    {promoDetail}
                </p>
            )}

            {description && <p className={styles.text}>{description}</p>}

            {features.length > 0 && (
                <ul className={styles.features}>
                    {features.map((item, index) => (
                        <li key={index}>{item}</li>
                    ))}
                </ul>
            )}

            {children}
        </div>
    );
}
