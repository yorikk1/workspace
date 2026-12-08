import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Github, GraduationCap } from 'lucide-react'
import { API_URL, apiService } from '../services/api'

export function HomePage() {
  const navigate = useNavigate()
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    apiService
      .getMe()
      .then((res) => {
        const destino = res.dados.usuario.papel === 'admin' ? '/admin' : '/aluno'
        navigate(destino, { replace: true })
      })
      .catch(() => setChecking(false))
  }, [navigate])

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px'
      }}
    >
      <section
        className="card"
        style={{
          width: '100%',
          maxWidth: '400px',
          padding: '36px 28px',
          textAlign: 'center'
        }}
      >
        <div
          className="brand-mark"
          style={{
            width: 48,
            height: 48,
            margin: '0 auto 16px',
            borderRadius: 12
          }}
        >
          <GraduationCap size={26} />
        </div>

        <h1 style={{ fontSize: '1.45rem', marginBottom: 8 }}>Gestão de Cursos</h1>
        <p className="muted" style={{ marginBottom: 24 }}>
          Entre com sua conta do GitHub para acessar o sistema.
        </p>

        {checking ? (
          <p className="muted">Verificando sessão...</p>
        ) : (
          <a
            href={`${API_URL}/auth/github`}
            className="btn btn-github"
            style={{ width: '100%' }}
          >
            <Github size={18} />
            Entrar com GitHub
          </a>
        )}
      </section>
    </main>
  )
}
