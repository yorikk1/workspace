import { useCallback, useEffect, useRef, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { HomePage } from './pages/HomePage'
import { AdminPage } from './pages/AdminPage'
import { AlunoPage } from './pages/AlunoPage'
import { Toast, type ToastState } from './components/Toast'

export function App() {
  const [toast, setToast] = useState<ToastState | null>(null)
  const timerRef = useRef<number | null>(null)

  // Garante o mesmo hostname (127.0.0.1) usado pelo cookie de sessão da API
  useEffect(() => {
    if (window.location.hostname === 'localhost') {
      window.location.hostname = '127.0.0.1'
    }
  }, [])

  const notify = useCallback((message: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ message, type })
    if (timerRef.current) {
      window.clearTimeout(timerRef.current)
    }
    timerRef.current = window.setTimeout(() => setToast(null), 3500)
  }, [])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/admin" element={<AdminPage onNotify={notify} />} />
        <Route path="/aluno" element={<AlunoPage onNotify={notify} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toast toast={toast} />
    </BrowserRouter>
  )
}
