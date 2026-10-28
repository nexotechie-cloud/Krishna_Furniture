import type { CSSProperties, MouseEventHandler, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface ButtonProps {
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  variant?: ButtonVariant;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  type?: 'button' | 'submit' | 'reset';
}

const variantStyles: Record<ButtonVariant, CSSProperties> = {
  primary: { background: '#14352f', color: '#fff' },
  secondary: { background: '#ffffff', color: '#14352f', border: '1px solid #14352f' },
  danger: { background: '#dc2626', color: '#fff' },
  ghost: { background: 'transparent', color: '#6b6375' },
};

const Button = ({
  children,
  onClick,
  variant = 'primary',
  disabled,
  className,
  style,
  type = 'button',
}: ButtonProps) => {
  const baseStyles: CSSProperties = {
    padding: '10px 20px',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
    border: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    transition: 'all 0.2s ease',
  };

  const mergedStyle: CSSProperties = { ...baseStyles, ...variantStyles[variant], ...style };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={className}
      style={{ ...mergedStyle, ...(disabled ? { opacity: 0.5, cursor: 'not-allowed' } : {}) }}
    >
      {children}
    </button>
  );
};

export default Button;