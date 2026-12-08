import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, Save, Trash2 } from 'lucide-react'
import type { Matricula, StatusMatricula, Turma, Usuario } from '../types'
import { ApiError, apiService } from '../services/api'
import { Layout } from '../components/Layout'

interface AlunoPageProps {
  onNotify: (message: string, type?: 'ok' | 'err') => void
}

export function AlunoPage({ onNotify }: AlunoPageProps) {
  const navigate = useNavigate()
  const [user, setUser] = useState<Usuario | null>(null)
  const [matriculaCode, setMatriculaCode] = useState('...')
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [matriculas, setMatriculas] = useState<Matricula[]>([])
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [loading, setLoading] = useState(true)

  const carregarPortal = useCallback(async () => {
    try {
      const [meRes, turmasRes] = await Promise.all([
        apiService.getMe(),
        apiService.getTurmasDisponiveis()
      ])
      setUser(meRes.dados.usuario)
      setMatriculaCode(meRes.dados.aluno.matricula)
      setNome(meRes.dados.aluno.nome)
      setEmail(meRes.dados.aluno.email)
      setMatriculas(meRes.dados.matriculas)
      setTurmas(turmasRes.dados)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        navigate('/', { replace: true })
        return
      }
      onNotify(err instanceof Error ? err.message : 'Erro ao carregar portal.', 'err')
    } finally {
      setLoading(false)
    }
  }, [navigate, onNotify])

  useEffect(() => {
    void carregarPortal()
  }, [carregarPortal])

  const handleSalvarPerfil = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const res = await apiService.updateMe({ nome, email })
      onNotify(res.mensagem)
      await carregarPortal()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao atualizar perfil.', 'err')
    }
  }

  const handleMatricular = async (turmaId: number) => {
    try {
      const res = await apiService.matricularSe(turmaId)
      onNotify(res.mensagem)
      await carregarPortal()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao realizar matrícula.', 'err')
    }
  }

  const handleCancelarMatricula = async (id: number) => {
    if (!confirm('Deseja cancelar sua matrícula nesta turma?')) return
    try {
      const res = await apiService.cancelarMinhaMatricula(id)
      onNotify(res.mensagem)
      await carregarPortal()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao cancelar matrícula.', 'err')
    }
  }

  const badgeStatus = (status: StatusMatricula) => {
    if (status === 'ativa') return 'badge-green'
    if (status === 'concluida') return 'badge-blue'
    return 'badge-red'
  }

  return (
    <Layout user={user} activePage="aluno">
      {user?.papel === 'admin' && (
        <div className="banner">
          <span>
            Você está visualizando a <strong>Tela do Aluno</strong> com sua conta de Administrador
            (útil para demonstração).
          </span>
          <Link to="/admin" className="btn btn-primary btn-sm">
            Voltar ao Painel Admin
          </Link>
        </div>
      )}

      <div className="page-header">
        <h1>Área do Aluno</h1>
        <p className="muted">
          Acompanhe suas matrículas, inscreva-se em turmas disponíveis e mantenha seus dados
          atualizados.
        </p>
      </div>

      <section className="card">
        <div className="card-title">
          <span>Meus Dados</span>
          <span className="badge badge-slate">
            Matrícula: <strong>{matriculaCode}</strong>
          </span>
        </div>
        <form onSubmit={handleSalvarPerfil}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="perfil-nome">Nome completo</label>
              <input
                id="perfil-nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="perfil-email">E-mail de contato</label>
              <input
                id="perfil-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary btn-sm">
              <Save size={14} /> Atualizar Meus Dados
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="card-title">Minhas Matrículas</div>
        {loading ? (
          <div className="empty-state">Carregando suas matrículas...</div>
        ) : matriculas.length === 0 ? (
          <div className="empty-state">
            Você ainda não está matriculado em nenhuma turma. Escolha uma turma disponível abaixo!
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Curso</th>
                  <th>Turma</th>
                  <th>Professor</th>
                  <th>Período</th>
                  <th>Carga</th>
                  <th>Status</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {matriculas.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.curso_nome}</strong></td>
                    <td>
                      <code>{m.turma_codigo}</code> · {m.turma_nome}
                    </td>
                    <td>{m.turma_professor}</td>
                    <td>{m.turma_periodo}</td>
                    <td>{m.curso_carga_horaria}h</td>
                    <td>
                      <span className={`badge ${badgeStatus(m.status)}`}>{m.status}</span>
                    </td>
                    <td>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleCancelarMatricula(m.id)}
                      >
                        <Trash2 size={13} /> Cancelar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-title">Turmas Disponíveis</div>
        {loading ? (
          <div className="empty-state">Carregando turmas disponíveis...</div>
        ) : turmas.length === 0 ? (
          <div className="empty-state">Nenhuma turma cadastrada no momento.</div>
        ) : (
          <div className="cards-grid">
            {turmas.map((t) => {
              const ocupadas = t.alunos_matriculados || 0
              const lotada = ocupadas >= t.vagas
              const jaMatriculado = Boolean(t.ja_matriculado)

              return (
                <article key={t.id} className="course-card">
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        marginBottom: 6
                      }}
                    >
                      <code>{t.codigo}</code>
                      <span className={`badge ${lotada ? 'badge-red' : 'badge-blue'}`}>
                        {ocupadas}/{t.vagas} vagas
                      </span>
                    </div>
                    <h3 style={{ fontSize: '1rem', marginBottom: 4 }}>{t.curso_nome}</h3>
                    <p className="muted" style={{ marginBottom: 10 }}>
                      {t.curso_descricao || 'Sem descrição informada.'}
                    </p>
                    <div className="course-meta">
                      <span><strong>Turma:</strong> {t.nome}</span>
                      <span><strong>Professor:</strong> {t.professor}</span>
                      <span>
                        <strong>Período:</strong> {t.periodo} · {t.curso_carga_horaria}h
                      </span>
                    </div>
                  </div>
                  <div>
                    {jaMatriculado ? (
                      <span className="badge badge-green">
                        <CheckCircle2 size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        Já matriculado
                      </span>
                    ) : lotada ? (
                      <span className="badge badge-red">Turma lotada</span>
                    ) : (
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => handleMatricular(t.id)}
                      >
                        Matricular-se
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </Layout>
  )
}
