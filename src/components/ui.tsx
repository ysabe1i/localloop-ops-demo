import { useEffect, useRef, useState, type ReactNode } from 'react';

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-label={title}>
        <div className="modal-h">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-b">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="field-l">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

/** Text that saves when you click away or press Enter (so we don't save on every keystroke). */
export function EditText({
  value,
  onCommit,
  placeholder,
  multiline,
  className,
  type = 'text',
  rows = 4,
}: {
  value: string | number | null | undefined;
  onCommit: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  className?: string;
  type?: string;
  rows?: number;
}) {
  const [v, setV] = useState(String(value ?? ''));
  const last = useRef(String(value ?? ''));
  useEffect(() => {
    setV(String(value ?? ''));
    last.current = String(value ?? '');
  }, [value]);
  const commit = () => {
    if (v !== last.current) {
      last.current = v;
      onCommit(v);
    }
  };
  if (multiline)
    return (
      <textarea className={className} rows={rows} value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={commit} />
    );
  return (
    <input
      className={className}
      type={type}
      value={v}
      placeholder={placeholder}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}

export function Pill({ children, tone }: { children: ReactNode; tone?: string }) {
  return <span className={'pill ' + (tone || '')}>{children}</span>;
}

export const statusTone = (s: string) =>
  ({
    Planning: 'gray',
    'Inviting merchants': 'amber',
    Confirmed: 'green',
    Done: 'brown',
    Cancelled: 'red',
    Invited: 'amber',
    Declined: 'red',
  })[s] || 'gray';

/** Two-step delete: first click arms it, second click confirms. */
export function ConfirmButton({ onConfirm, label = 'Delete', confirmLabel = 'Click again to delete', className = '' }: { onConfirm: () => void; label?: string; confirmLabel?: string; className?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      className={`btn danger ${armed ? 'armed' : ''} ${className}`}
      onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}
    >
      {armed ? confirmLabel : label}
    </button>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-t">{title}</div>
      {children && <div className="muted">{children}</div>}
    </div>
  );
}
