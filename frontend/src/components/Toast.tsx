export interface ToastState {
  message: string
  type: 'ok' | 'err'
}

export function Toast({ toast }: { toast: ToastState | null }) {
  if (!toast) return null

  return (
    <div className={`toast ${toast.type}`} role="status" aria-live="polite">
      {toast.message}
    </div>
  )
}
