import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  children: ReactNode;
}

const palette = {
  primary: { background: '#173d32', color: '#fff', border: '1px solid #173d32' },
  secondary: { background: '#fff', color: '#26352f', border: '1px solid #d5ddd8' },
  ghost: { background: '#fff', color: '#26352f', border: '1px solid #d5ddd8' },
  danger: { background: '#a52d2d', color: '#fff', border: '1px solid #a52d2d' },
};

const Button = ({ variant = 'primary', children, style, ...props }: ButtonProps) => (
  <button
    {...props}
    style={{ borderRadius: 6, padding: '9px 14px', font: 'inherit', fontWeight: 600, cursor: 'pointer', ...palette[variant], ...style }}
  >
    {children}
  </button>
);

export default Button;
