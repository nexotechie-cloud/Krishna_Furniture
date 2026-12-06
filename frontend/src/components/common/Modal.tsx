import { useEffect } from 'react';
import type { MouseEvent, ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
  size?: 'small' | 'large';
  className?: string;
}

const Modal = ({ open, onClose, children, title, size = 'small', className = '' }: ModalProps) => {
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open, onClose]);

  if (!open) return null;

  const handleBackdropClick = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
    >
      <div
        onClick={handleBackdropClick}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.45)',
          backdropFilter: 'blur(4px)',
          zIndex: 1001,
        }}
      />

      <div
        className={`modal-dialog${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'modal-title' : undefined}
        style={{
          background: '#fff',
          borderRadius: '12px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          width: '100%',
          maxWidth: size === 'large' ? '760px' : '480px',
          margin: '16px',
          maxHeight: '90vh',
          overflow: 'auto',
          zIndex: 1002,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {title && (
          <div style={{ padding: '20px 24px', borderBottom: '1px solid #e5e4e7', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 id="modal-title" style={{ fontSize: '18px', fontWeight: '600', color: '#08060d', margin: 0 }}>{title}</h3>
            <button
              type="button"
              aria-label="Close dialog"
              onClick={onClose}
              style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', fontSize: '20px', lineHeight: '1', padding: 0 }}
            >
              ×
            </button>
          </div>
        )}
        <div style={{ padding: '24px' }}>
          {title && className.includes('master-dialog') && <h3 id="modal-title">{title}</h3>}
          {children}
        </div>
      </div>
    </div>
  );
};

export default Modal;
