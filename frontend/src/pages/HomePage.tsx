import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Github, Layers, ShieldCheck, UserCheck } from 'lucide-react'
import type { Usuario } from '../types'
import { API_URL, apiService } from '../services/api'
import { Layout } from '../components/Layout'

export function HomePage() {
  const [user, setUser] = useState<Usuario | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    apiService
      .getMe()
      .then((res) => setUser(res.dados.usuario))
      .catch(() => setUser(null))
      .finally(() => setChecking(false))
  }, [])

  return (
    <Layout user={user} activePage="home">
      <section className="hero">
        <div className="card" style={{ padding: '38px 28px' }}>
          <span className="badge badge-blue" style={{ marginBottom: 12 }}>
            React + Vite + TypeScript · API REST (OAuth 2.0 + D1)
          </span>
          <h1>Sistema de Gestão de Cursos, Turmas e Alunos</h1>
          <p>
            Front-end SPA separado consumindo a API REST em Cloudflare Workers, com autenticação via
            GitHub OAuth 2.0 e painéis dedicados para Administrador e Aluno.
          </p>

          <div className="form-actions" style={{ justifyContent: 'center' }}>
            {checking ? (
              <span className="muted">Verificando sessão...</span>
            ) : user ? (
              <>
                {user.papel === 'admin' && (
                  <Link to="/admin" className="btn btn-primary">
                    <ShieldCheck size={17} />
                    Acessar Painel do Administrador
                  </Link>
                )}
                <Link to="/aluno" className="btn btn-secondary">
                  <UserCheck size={17} />
                  Acessar Tela do Aluno
                </Link>
              </>
            ) : (
              <a href={`${API_URL}/auth/github`} className="btn btn-github">
                <Github size={18} />
                Entrar com GitHub
              </a>
            )}
          </div>

          <div className="feature-grid">
            <div className="card" style={{ boxShadow: 'none' }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <ShieldCheck size={16} color="#2563eb" />
                Painel Administrativo
              </strong>
              <p className="muted">
                Cadastre, edite e remova cursos, turmas, alunos e gerencie matrículas com validação de
                vagas.
              </p>
            </div>

            <div className="card" style={{ boxShadow: 'none' }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <UserCheck size={16} color="#059669" />
                Portal do Aluno
              </strong>
              <p className="muted">
                Consulte suas matrículas, explore turmas disponíveis, realize matrícula online e
                atualize seus dados.
              </p>
            </div>

            <div className="card" style={{ boxShadow: 'none' }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <Layers size={16} color="#7c3aed" />
                Arquitetura Desacoplada
              </strong>
              <p className="muted">
                Front-end React em <code>127.0.0.1:3000</code> comunicando via CORS com a API em{' '}
                <code>127.0.0.1:8787</code>.
              </p>
            </div>
          </div>
        </div>
      </section>
    </Layout>
  )
}
