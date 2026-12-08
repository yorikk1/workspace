import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { GraduationCap, LogOut, ShieldCheck, User } from 'lucide-react'
import type { Usuario } from '../types'
import { API_URL } from '../services/api'

interface LayoutProps {
  user: Usuario | null
  activePage: 'home' | 'admin' | 'aluno'
  children: ReactNode
}

export function Layout({ user, activePage, children }: LayoutProps) {
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand">
            <span className="brand-mark">
              <GraduationCap size={19} />
            </span>
            <span>Gestão de Cursos</span>
          </Link>

          <nav className="user-nav">
            {user ? (
              <>
                {user.papel === 'admin' && activePage !== 'admin' && (
                  <Link to="/admin" className="btn btn-secondary btn-sm">
                    <ShieldCheck size={15} />
                    Painel Admin
                  </Link>
                )}

                {activePage !== 'aluno' && (
                  <Link to="/aluno" className="btn btn-secondary btn-sm">
                    <User size={15} />
                    {user.papel === 'admin' ? 'Ver Tela do Aluno' : 'Área do Aluno'}
                  </Link>
                )}

                <div className="user-chip">
                  {user.avatar_url && <img src={user.avatar_url} alt={user.nome} />}
                  <div>
                    <div style={{ fontWeight: 600, lineHeight: 1.2 }}>{user.nome}</div>
                    <div className="muted" style={{ fontSize: '0.76rem' }}>
                      @{user.github_login} ·{' '}
                      <span
                        className={
                          user.papel === 'admin' ? 'badge badge-blue' : 'badge badge-green'
                        }
                      >
                        {user.papel === 'admin' ? 'Admin' : 'Aluno'}
                      </span>
                    </div>
                  </div>
                </div>

                <a href={`${API_URL}/auth/logout`} className="btn btn-secondary btn-sm">
                  <LogOut size={14} />
                  Sair
                </a>
              </>
            ) : (
              <a href={`${API_URL}/auth/github`} className="btn btn-github btn-sm">
                Entrar com GitHub
              </a>
            )}
          </nav>
        </div>
      </header>

      <main className="container">{children}</main>
    </>
  )
}
