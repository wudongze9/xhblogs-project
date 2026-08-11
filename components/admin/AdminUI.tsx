'use client';

import { forwardRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, LoaderCircle, X } from 'lucide-react';

export function AdminPage({ children, narrow = false, className = '' }: { children: ReactNode; narrow?: boolean; className?: string }) {
  return <main className={`admin-page ${narrow ? 'admin-page-narrow' : ''} ${className}`}>{children}</main>;
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return <header className="admin-page-header">
    <div>
      {eyebrow && <p className="admin-eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {actions && <div className="admin-header-actions">{actions}</div>}
  </header>;
}

export function AdminCard({ children, className = '', ...props }: HTMLAttributes<HTMLElement> & { children?: ReactNode }) {
  return <section className={`admin-card ${className}`} {...props}>{children}</section>;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; busy?: boolean };
export function AdminButton({ variant = 'secondary', busy, children, className = '', ...props }: ButtonProps) {
  return <button className={`admin-button admin-button-${variant} ${className}`} {...props} disabled={busy || props.disabled}>
    {busy && <LoaderCircle size={15} className="animate-spin" />}{children}
  </button>;
}

export const AdminInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function AdminInput(props, ref) {
  return <input ref={ref} {...props} className={`admin-control ${props.className || ''}`} />;
});

export function AdminTextarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`admin-control admin-textarea ${props.className || ''}`} />;
}

export function AdminSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`admin-control admin-select ${props.className || ''}`} />;
}

export function AdminField({ label, hint, children, className = '' }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={`admin-field ${className}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function AdminNotice({ children, tone = 'success' }: { children: ReactNode; tone?: 'success' | 'error' | 'info' }) {
  return <div className={`admin-notice admin-notice-${tone}`}>{tone === 'success' ? <CheckCircle2 size={16} /> : tone === 'error' ? <AlertTriangle size={16} /> : null}<span>{children}</span></div>;
}

export function StatusBadge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'success' | 'warning' | 'danger' | 'neutral' | 'accent' }) {
  return <span className={`admin-badge admin-badge-${tone}`}>{children}</span>;
}

export function AdminPagination({ page, pageCount, total, onChange }: { page: number; pageCount: number; total: number; onChange: (page: number) => void }) {
  if (pageCount <= 1) return null;
  return <nav className="admin-pagination" aria-label="分页导航">
    <p>共 {total} 项 · 第 {page} / {pageCount} 页</p>
    <div>
      <AdminButton type="button" variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft size={15} />上一页</AdminButton>
      <AdminButton type="button" variant="secondary" disabled={page >= pageCount} onClick={() => onChange(page + 1)}>下一页<ChevronRight size={15} /></AdminButton>
    </div>
  </nav>;
}

export function AdminCollapsible({ id, icon, title, description, defaultOpen = false, children }: { id?: string; icon?: ReactNode; title: string; description?: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return <section id={id} className={`admin-card admin-collapsible ${open ? 'is-open' : ''}`}>
    <button type="button" className="admin-collapsible-trigger" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      {icon && <span className="admin-collapsible-icon">{icon}</span>}
      <span className="admin-collapsible-heading"><strong>{title}</strong>{description && <small>{description}</small>}</span>
      <span className="admin-collapsible-state">{open ? '收起' : '展开'}<ChevronDown size={17} /></span>
    </button>
    {open && <div className="admin-collapsible-content">{children}</div>}
  </section>;
}

export function ConfirmDialog({ open, title, description, confirmLabel = '确认', danger = false, onConfirm, onClose }: { open: boolean; title: string; description: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  if (!open) return null;
  return <div className="admin-dialog-backdrop" role="presentation" onMouseDown={onClose}>
    <div className="admin-dialog" role="alertdialog" aria-modal="true" aria-labelledby="admin-dialog-title" onMouseDown={event => event.stopPropagation()}>
      <button type="button" className="admin-dialog-close" onClick={onClose} aria-label="关闭"><X size={18} /></button>
      <span className={`admin-dialog-icon ${danger ? 'danger' : ''}`}><AlertTriangle size={22} /></span>
      <h2 id="admin-dialog-title">{title}</h2><p>{description}</p>
      <div className="admin-dialog-actions"><AdminButton onClick={onClose}>取消</AdminButton><AdminButton variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</AdminButton></div>
    </div>
  </div>;
}
