import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import './Toast.css';

const iconByType = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
  info: Info,
};

export default function Toast({ message, type = 'success', onClose, duration = 4500 }) {
  useEffect(() => {
    if (!message || !duration) return undefined;
    const timeoutId = window.setTimeout(() => onClose?.(), duration);
    return () => window.clearTimeout(timeoutId);
  }, [message, duration, onClose]);

  if (!message || typeof document === 'undefined') return null;

  const Icon = iconByType[type] || iconByType.info;

  return createPortal(
    <div className={`verdia-toast verdia-toast--${type}`} role="status" aria-live="polite">
      <Icon className="verdia-toast-icon" size={19} aria-hidden="true" />
      <span className="verdia-toast-message">{message}</span>
      <button type="button" className="verdia-toast-close" onClick={onClose} aria-label="Cerrar notificación">
        <X size={16} />
      </button>
    </div>,
    document.body,
  );
}
