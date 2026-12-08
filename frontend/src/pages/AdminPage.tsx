import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  Code2,
  Pencil,
  Plus,
  Trash2,
  Users
} from 'lucide-react'
import type {
  Aluno,
  Curso,
  DashboardStats,
  Matricula,
  StatusMatricula,
  Turma,
  Usuario
} from '../types'
import { ApiError, apiService } from '../services/api'
import { Layout } from '../components/Layout'
import { StatCard } from '../components/StatCard'

type TabKey = 'cursos' | 'turmas' | 'alunos' | 'matriculas' | 'api'

interface AdminPageProps {
  onNotify: (message: string, type?: 'ok' | 'err') => void
}

export function AdminPage({ onNotify }: AdminPageProps) {
  const navigate = useNavigate()
  const [user, setUser] = useState<Usuario | null>(null)
  const [activeTab, setActiveTab] = useState<TabKey>('cursos')
  const [loading, setLoading] = useState(true)

  const [stats, setStats] = useState<DashboardStats>({
    cursos: 0,
    turmas: 0,
    alunos: 0,
    matriculas_ativas: 0
  })
  const [cursos, setCursos] = useState<Curso[]>([])
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [alunos, setAlunos] = useState<Aluno[]>([])
  const [matriculas, setMatriculas] = useState<Matricula[]>([])

  // Formulário de Curso
  const [cursoId, setCursoId] = useState<number | null>(null)
  const [cursoNome, setCursoNome] = useState('')
  const [cursoCarga, setCursoCarga] = useState('')
  const [cursoDesc, setCursoDesc] = useState('')

  // Formulário de Turma
  const [turmaId, setTurmaId] = useState<number | null>(null)
  const [turmaCursoId, setTurmaCursoId] = useState('')
  const [turmaCodigo, setTurmaCodigo] = useState('')
  const [turmaNome, setTurmaNome] = useState('')
  const [turmaProfessor, setTurmaProfessor] = useState('')
  const [turmaPeriodo, setTurmaPeriodo] = useState('')
  const [turmaVagas, setTurmaVagas] = useState('')

  // Formulário de Aluno
  const [alunoId, setAlunoId] = useState<number | null>(null)
  const [alunoNome, setAlunoNome] = useState('')
  const [alunoEmail, setAlunoEmail] = useState('')
  const [alunoMatricula, setAlunoMatricula] = useState('')
  const [alunoGithub, setAlunoGithub] = useState('')

  // Formulário de Matrícula
  const [matAlunoId, setMatAlunoId] = useState('')
  const [matTurmaId, setMatTurmaId] = useState('')

  const carregarDados = useCallback(async () => {
    try {
      const [dashRes, cursosRes, turmasRes, alunosRes, matRes] = await Promise.all([
        apiService.getDashboard(),
        apiService.getCursos(),
        apiService.getTurmas(),
        apiService.getAlunos(),
        apiService.getMatriculas()
      ])
      setStats(dashRes.dados)
      setCursos(cursosRes.dados)
      setTurmas(turmasRes.dados)
      setAlunos(alunosRes.dados)
      setMatriculas(matRes.dados)
    } catch (err) {
      if (err instanceof ApiError) {
        onNotify(err.message, 'err')
      }
    }
  }, [onNotify])

  useEffect(() => {
    apiService
      .getMe()
      .then(async (res) => {
        if (res.dados.usuario.papel !== 'admin') {
          navigate('/aluno', { replace: true })
          return
        }
        setUser(res.dados.usuario)
        await carregarDados()
      })
      .catch(() => navigate('/', { replace: true }))
      .finally(() => setLoading(false))
  }, [carregarDados, navigate])

  // ---------- CURSOS ----------
  const resetCursoForm = () => {
    setCursoId(null)
    setCursoNome('')
    setCursoCarga('')
    setCursoDesc('')
  }

  const handleSubmitCurso = async (e: FormEvent) => {
    e.preventDefault()
    const payload = {
      nome: cursoNome,
      carga_horaria: Number(cursoCarga),
      descricao: cursoDesc
    }
    try {
      const res = cursoId
        ? await apiService.updateCurso(cursoId, payload)
        : await apiService.createCurso(payload)
      onNotify(res.mensagem)
      resetCursoForm()
      await carregarDados()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar curso.', 'err')
    }
  }

  const handleEditarCurso = (c: Curso) => {
    setCursoId(c.id)
    setCursoNome(c.nome)
    setCursoCarga(String(c.carga_horaria))
    setCursoDesc(c.descricao)
  }

  const handleExcluirCurso = async (id: number) => {
    if (!confirm('Deseja excluir este curso? As turmas e matrículas vinculadas também serão removidas.')) {
      return
    }
    try {
      const res = await apiService.deleteCurso(id)
      onNotify(res.mensagem)
      await carregarDados()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao excluir curso.', 'err')
    }
  }

  // ---------- TURMAS ----------
  const resetTurmaForm = () => {
    setTurmaId(null)
    setTurmaCursoId('')
    setTurmaCodigo('')
    setTurmaNome('')
    setTurmaProfessor('')
    setTurmaPeriodo('')
    setTurmaVagas('')
  }

  const handleSubmitTurma = async (e: FormEvent) => {
    e.preventDefault()
    const payload = {
      curso_id: Number(turmaCursoId),
      codigo: turmaCodigo,
      nome: turmaNome,
      professor: turmaProfessor,
      periodo: turmaPeriodo,
      vagas: Number(turmaVagas)
    }
    try {
      const res = turmaId
        ? await apiService.updateTurma(turmaId, payload)
        : await apiService.createTurma(payload)
      onNotify(res.mensagem)
      resetTurmaForm()
      await carregarDados()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar turma.', 'err')
    }
  }

  const handleEditarTurma = (t: Turma) => {
    setTurmaId(t.id)
    setTurmaCursoId(String(t.curso_id))
    setTurmaCodigo(t.codigo)
    setTurmaNome(t.nome)
    setTurmaProfessor(t.professor)
    setTurmaPeriodo(t.periodo)
    setTurmaVagas(String(t.vagas))
  }

  const handleExcluirTurma = async (id: number) => {
    if (!confirm('Deseja excluir esta turma?')) return
    try {
      const res = await apiService.deleteTurma(id)
      onNotify(res.mensagem)
      await carregarDados()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao excluir turma.', 'err')
    }
  }

  // ---------- ALUNOS ----------
  const resetAlunoForm = () => {
    setAlunoId(null)
    setAlunoNome('')
    setAlunoEmail('')
    setAlunoMatricula('')
    setAlunoGithub('')
  }

  const handleSubmitAluno = async (e: FormEvent) => {
    e.preventDefault()
    const payload = {
      nome: alunoNome,
      email: alunoEmail,
      matricula: alunoMatricula,
      github_login: alunoGithub
    }
    try {
      const res = alunoId
        ? await apiService.updateAluno(alunoId, payload)
        : await apiService.createAluno(payload)
      onNotify(res.mensagem)
      resetAlunoForm()
      await carregarDados()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar aluno.', 'err')
    }
  }

  const handleEditarAluno = (a: Aluno) => {
    setAlunoId(a.id)
    setAlunoNome(a.nome)
    setAlunoEmail(a.email)
    setAlunoMatricula(a.matricula)
    setAlunoGithub(a.github_login || '')
  }

  const handleExcluirAluno = async (id: number) => {
    if (!confirm('Deseja excluir este aluno?')) return
    try {
      const res = await apiService.deleteAluno(id)
      onNotify(res.mensagem)
      await carregarDados()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao excluir aluno.', 'err')
    }
  }

  // ---------- MATRÍCULAS ----------
  const handleSubmitMatricula = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const res = await apiService.createMatricula({
        aluno_id: Number(matAlunoId),
        turma_id: Number(matTurmaId)
      })
      onNotify(res.mensagem)
      setMatAlunoId('')
      setMatTurmaId('')
      await carregarDados()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao realizar matrícula.', 'err')
    }
  }

  const handleStatusMatricula = async (id: number, status: StatusMatricula) => {
    try {
      const res = await apiService.updateMatriculaStatus(id, status)
      onNotify(res.mensagem)
      await carregarDados()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao atualizar status.', 'err')
      await carregarDados()
    }
  }

  const handleExcluirMatricula = async (id: number) => {
    if (!confirm('Deseja remover esta matrícula?')) return
    try {
      const res = await apiService.deleteMatricula(id)
      onNotify(res.mensagem)
      await carregarDados()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao remover matrícula.', 'err')
    }
  }

  const badgeStatus = (status: StatusMatricula) => {
    if (status === 'ativa') return 'badge-green'
    if (status === 'concluida') return 'badge-blue'
    return 'badge-red'
  }

  return (
    <Layout user={user} activePage="admin">
      <div className="page-header">
        <h1>Painel do Administrador</h1>
        <p className="muted">
          Gerencie cursos, turmas, alunos e matrículas consumindo a API REST em Cloudflare Workers.
        </p>
      </div>

      <section className="stats-grid">
        <StatCard label="Cursos" value={loading ? '—' : stats.cursos} icon={<BookOpen size={20} />} />
        <StatCard label="Turmas" value={loading ? '—' : stats.turmas} icon={<CalendarDays size={20} />} />
        <StatCard label="Alunos" value={loading ? '—' : stats.alunos} icon={<Users size={20} />} />
        <StatCard
          label="Matrículas Ativas"
          value={loading ? '—' : stats.matriculas_ativas}
          icon={<ClipboardList size={20} />}
        />
      </section>

      <div className="tabs" role="tablist">
        <button
          className={`tab-btn ${activeTab === 'cursos' ? 'active' : ''}`}
          onClick={() => setActiveTab('cursos')}
        >
          <BookOpen size={15} /> Cursos
        </button>
        <button
          className={`tab-btn ${activeTab === 'turmas' ? 'active' : ''}`}
          onClick={() => setActiveTab('turmas')}
        >
          <CalendarDays size={15} /> Turmas
        </button>
        <button
          className={`tab-btn ${activeTab === 'alunos' ? 'active' : ''}`}
          onClick={() => setActiveTab('alunos')}
        >
          <Users size={15} /> Alunos
        </button>
        <button
          className={`tab-btn ${activeTab === 'matriculas' ? 'active' : ''}`}
          onClick={() => setActiveTab('matriculas')}
        >
          <ClipboardList size={15} /> Matrículas
        </button>
        <button
          className={`tab-btn ${activeTab === 'api' ? 'active' : ''}`}
          onClick={() => setActiveTab('api')}
        >
          <Code2 size={15} /> Rotas da API
        </button>
      </div>

      {/* ABA CURSOS */}
      {activeTab === 'cursos' && (
        <>
          <div className="card">
            <div className="card-title">
              {cursoId ? 'Editar Curso' : 'Cadastrar Novo Curso'}
            </div>
            <form onSubmit={handleSubmitCurso}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="curso-nome">Nome do curso</label>
                  <input
                    id="curso-nome"
                    value={cursoNome}
                    onChange={(e) => setCursoNome(e.target.value)}
                    required
                    placeholder="Ex.: Desenvolvimento Web"
                  />
                </div>
                <div className="field">
                  <label htmlFor="curso-carga">Carga horária (horas)</label>
                  <input
                    id="curso-carga"
                    type="number"
                    min={1}
                    value={cursoCarga}
                    onChange={(e) => setCursoCarga(e.target.value)}
                    required
                    placeholder="60"
                  />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="curso-descricao">Descrição</label>
                  <input
                    id="curso-descricao"
                    value={cursoDesc}
                    onChange={(e) => setCursoDesc(e.target.value)}
                    placeholder="Resumo dos conteúdos do curso"
                  />
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  <Plus size={15} />
                  {cursoId ? 'Salvar Alterações' : 'Adicionar Curso'}
                </button>
                {cursoId && (
                  <button type="button" className="btn btn-secondary" onClick={resetCursoForm}>
                    Cancelar Edição
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="card">
            <div className="card-title">Cursos Cadastrados</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Curso</th>
                    <th>Descrição</th>
                    <th>Carga Horária</th>
                    <th>Turmas</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {cursos.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="empty-state">
                        Nenhum curso cadastrado.
                      </td>
                    </tr>
                  ) : (
                    cursos.map((c) => (
                      <tr key={c.id}>
                        <td><strong>{c.nome}</strong></td>
                        <td className="muted">{c.descricao || '—'}</td>
                        <td>{c.carga_horaria}h</td>
                        <td>
                          <span className="badge badge-blue">{c.total_turmas || 0} turma(s)</span>
                        </td>
                        <td className="actions-cell">
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleEditarCurso(c)}
                          >
                            <Pencil size={13} /> Editar
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleExcluirCurso(c.id)}
                          >
                            <Trash2 size={13} /> Excluir
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ABA TURMAS */}
      {activeTab === 'turmas' && (
        <>
          <div className="card">
            <div className="card-title">
              {turmaId ? 'Editar Turma' : 'Cadastrar Nova Turma'}
            </div>
            <form onSubmit={handleSubmitTurma}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="turma-curso">Curso</label>
                  <select
                    id="turma-curso"
                    value={turmaCursoId}
                    onChange={(e) => setTurmaCursoId(e.target.value)}
                    required
                  >
                    <option value="">Selecione um curso...</option>
                    {cursos.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="turma-codigo">Código</label>
                  <input
                    id="turma-codigo"
                    value={turmaCodigo}
                    onChange={(e) => setTurmaCodigo(e.target.value)}
                    required
                    placeholder="Ex.: WEB-2026-1C"
                  />
                </div>
                <div className="field">
                  <label htmlFor="turma-nome">Nome da turma</label>
                  <input
                    id="turma-nome"
                    value={turmaNome}
                    onChange={(e) => setTurmaNome(e.target.value)}
                    required
                    placeholder="Ex.: Turma C - Noturno"
                  />
                </div>
                <div className="field">
                  <label htmlFor="turma-professor">Professor</label>
                  <input
                    id="turma-professor"
                    value={turmaProfessor}
                    onChange={(e) => setTurmaProfessor(e.target.value)}
                    required
                    placeholder="Ex.: Prof. João Silva"
                  />
                </div>
                <div className="field">
                  <label htmlFor="turma-periodo">Período</label>
                  <input
                    id="turma-periodo"
                    value={turmaPeriodo}
                    onChange={(e) => setTurmaPeriodo(e.target.value)}
                    required
                    placeholder="Ex.: 2026.1"
                  />
                </div>
                <div className="field">
                  <label htmlFor="turma-vagas">Vagas</label>
                  <input
                    id="turma-vagas"
                    type="number"
                    min={1}
                    value={turmaVagas}
                    onChange={(e) => setTurmaVagas(e.target.value)}
                    required
                    placeholder="30"
                  />
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  <Plus size={15} />
                  {turmaId ? 'Salvar Alterações' : 'Adicionar Turma'}
                </button>
                {turmaId && (
                  <button type="button" className="btn btn-secondary" onClick={resetTurmaForm}>
                    Cancelar Edição
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="card">
            <div className="card-title">Turmas Cadastradas</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Curso</th>
                    <th>Turma</th>
                    <th>Professor</th>
                    <th>Período</th>
                    <th>Ocupação</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {turmas.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="empty-state">
                        Nenhuma turma cadastrada.
                      </td>
                    </tr>
                  ) : (
                    turmas.map((t) => {
                      const ocupadas = t.alunos_matriculados || 0
                      const lotada = ocupadas >= t.vagas
                      return (
                        <tr key={t.id}>
                          <td><code>{t.codigo}</code></td>
                          <td><strong>{t.curso_nome}</strong></td>
                          <td>{t.nome}</td>
                          <td>{t.professor}</td>
                          <td>{t.periodo}</td>
                          <td>
                            <span className={`badge ${lotada ? 'badge-red' : 'badge-green'}`}>
                              {ocupadas} / {t.vagas}
                            </span>
                          </td>
                          <td className="actions-cell">
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleEditarTurma(t)}
                            >
                              <Pencil size={13} /> Editar
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleExcluirTurma(t.id)}
                            >
                              <Trash2 size={13} /> Excluir
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ABA ALUNOS */}
      {activeTab === 'alunos' && (
        <>
          <div className="card">
            <div className="card-title">
              {alunoId ? 'Editar Aluno' : 'Cadastrar Novo Aluno'}
            </div>
            <form onSubmit={handleSubmitAluno}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="aluno-nome">Nome completo</label>
                  <input
                    id="aluno-nome"
                    value={alunoNome}
                    onChange={(e) => setAlunoNome(e.target.value)}
                    required
                    placeholder="Ex.: Maria Fernanda"
                  />
                </div>
                <div className="field">
                  <label htmlFor="aluno-email">E-mail</label>
                  <input
                    id="aluno-email"
                    type="email"
                    value={alunoEmail}
                    onChange={(e) => setAlunoEmail(e.target.value)}
                    required
                    placeholder="maria@faculdade.edu.br"
                  />
                </div>
                <div className="field">
                  <label htmlFor="aluno-matricula">Matrícula</label>
                  <input
                    id="aluno-matricula"
                    value={alunoMatricula}
                    onChange={(e) => setAlunoMatricula(e.target.value)}
                    required
                    placeholder="Ex.: 2026004"
                  />
                </div>
                <div className="field">
                  <label htmlFor="aluno-github">Usuário GitHub (opcional)</label>
                  <input
                    id="aluno-github"
                    value={alunoGithub}
                    onChange={(e) => setAlunoGithub(e.target.value)}
                    placeholder="Ex.: mariafernanda"
                  />
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  <Plus size={15} />
                  {alunoId ? 'Salvar Alterações' : 'Cadastrar Aluno'}
                </button>
                {alunoId && (
                  <button type="button" className="btn btn-secondary" onClick={resetAlunoForm}>
                    Cancelar Edição
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="card">
            <div className="card-title">Alunos Cadastrados</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Matrícula</th>
                    <th>Nome</th>
                    <th>E-mail</th>
                    <th>GitHub</th>
                    <th>Matrículas</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {alunos.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-state">
                        Nenhum aluno cadastrado.
                      </td>
                    </tr>
                  ) : (
                    alunos.map((a) => (
                      <tr key={a.id}>
                        <td><code>{a.matricula}</code></td>
                        <td><strong>{a.nome}</strong></td>
                        <td>{a.email}</td>
                        <td>
                          {a.github_login ? (
                            <span className="badge badge-slate">@{a.github_login}</span>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                        <td>
                          <span className="badge badge-blue">
                            {a.total_matriculas || 0} ativa(s)
                          </span>
                        </td>
                        <td className="actions-cell">
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleEditarAluno(a)}
                          >
                            <Pencil size={13} /> Editar
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleExcluirAluno(a.id)}
                          >
                            <Trash2 size={13} /> Excluir
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ABA MATRÍCULAS */}
      {activeTab === 'matriculas' && (
        <>
          <div className="card">
            <div className="card-title">Matricular Aluno em Turma</div>
            <form onSubmit={handleSubmitMatricula}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="mat-aluno">Aluno</label>
                  <select
                    id="mat-aluno"
                    value={matAlunoId}
                    onChange={(e) => setMatAlunoId(e.target.value)}
                    required
                  >
                    <option value="">Selecione um aluno...</option>
                    {alunos.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nome} ({a.matricula})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="mat-turma">Turma</label>
                  <select
                    id="mat-turma"
                    value={matTurmaId}
                    onChange={(e) => setMatTurmaId(e.target.value)}
                    required
                  >
                    <option value="">Selecione uma turma...</option>
                    {turmas.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.codigo} — {t.curso_nome} ({t.alunos_matriculados || 0}/{t.vagas} vagas)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  <Plus size={15} /> Realizar Matrícula
                </button>
              </div>
            </form>
          </div>

          <div className="card">
            <div className="card-title">Matrículas Registradas</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Aluno</th>
                    <th>Curso</th>
                    <th>Turma</th>
                    <th>Período</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {matriculas.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-state">
                        Nenhuma matrícula registrada.
                      </td>
                    </tr>
                  ) : (
                    matriculas.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <strong>{m.aluno_nome}</strong>
                          <div className="muted">{m.aluno_matricula}</div>
                        </td>
                        <td>{m.curso_nome}</td>
                        <td>
                          <code>{m.turma_codigo}</code> · {m.turma_nome}
                        </td>
                        <td>{m.turma_periodo}</td>
                        <td>
                          <span className={`badge ${badgeStatus(m.status)}`}>{m.status}</span>
                        </td>
                        <td className="actions-cell">
                          <select
                            className="btn btn-secondary btn-sm"
                            value={m.status}
                            onChange={(e) =>
                              handleStatusMatricula(m.id, e.target.value as StatusMatricula)
                            }
                          >
                            <option value="ativa">Ativa</option>
                            <option value="concluida">Concluída</option>
                            <option value="cancelada">Cancelada</option>
                          </select>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleExcluirMatricula(m.id)}
                          >
                            <Trash2 size={13} /> Remover
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ABA ROTAS DA API */}
      {activeTab === 'api' && (
        <div className="card">
          <div className="card-title">Endpoints da API REST</div>
          <p className="muted" style={{ marginBottom: 14 }}>
            Esta interface React consome diretamente a API REST em{' '}
            <code>http://127.0.0.1:8787</code> via <code>fetch</code> com cookies de sessão.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Método</th>
                  <th>Endpoint</th>
                  <th>Permissão</th>
                  <th>Descrição</th>
                </tr>
              </thead>
              <tbody>
                <tr><td><span className="badge badge-green">GET</span></td><td><code>/api/cursos</code></td><td>Autenticado</td><td>Lista todos os cursos</td></tr>
                <tr><td><span className="badge badge-blue">POST</span></td><td><code>/api/cursos</code></td><td>Admin</td><td>Cria um novo curso</td></tr>
                <tr><td><span className="badge badge-amber">PUT</span></td><td><code>/api/cursos/:id</code></td><td>Admin</td><td>Atualiza um curso</td></tr>
                <tr><td><span className="badge badge-red">DELETE</span></td><td><code>/api/cursos/:id</code></td><td>Admin</td><td>Remove um curso</td></tr>
                <tr><td><span className="badge badge-green">GET</span></td><td><code>/api/turmas</code></td><td>Autenticado</td><td>Lista turmas (aceita <code>?curso_id=</code>)</td></tr>
                <tr><td><span className="badge badge-blue">POST</span></td><td><code>/api/turmas</code></td><td>Admin</td><td>Cria uma turma em um curso</td></tr>
                <tr><td><span className="badge badge-amber">PUT</span></td><td><code>/api/turmas/:id</code></td><td>Admin</td><td>Atualiza dados e vagas da turma</td></tr>
                <tr><td><span className="badge badge-red">DELETE</span></td><td><code>/api/turmas/:id</code></td><td>Admin</td><td>Remove uma turma</td></tr>
                <tr><td><span className="badge badge-green">GET</span></td><td><code>/api/alunos</code></td><td>Admin</td><td>Lista alunos (aceita <code>?q=</code>)</td></tr>
                <tr><td><span className="badge badge-blue">POST</span></td><td><code>/api/alunos</code></td><td>Admin</td><td>Cadastra um aluno</td></tr>
                <tr><td><span className="badge badge-amber">PUT</span></td><td><code>/api/alunos/:id</code></td><td>Admin</td><td>Atualiza um aluno</td></tr>
                <tr><td><span className="badge badge-red">DELETE</span></td><td><code>/api/alunos/:id</code></td><td>Admin</td><td>Remove um aluno</td></tr>
                <tr><td><span className="badge badge-green">GET</span></td><td><code>/api/matriculas</code></td><td>Admin</td><td>Lista matrículas registradas</td></tr>
                <tr><td><span className="badge badge-blue">POST</span></td><td><code>/api/matriculas</code></td><td>Admin</td><td>Matricula aluno em uma turma</td></tr>
                <tr><td><span className="badge badge-amber">PATCH</span></td><td><code>/api/matriculas/:id</code></td><td>Admin</td><td>Atualiza status da matrícula</td></tr>
                <tr><td><span className="badge badge-red">DELETE</span></td><td><code>/api/matriculas/:id</code></td><td>Admin</td><td>Remove uma matrícula</td></tr>
                <tr><td><span className="badge badge-green">GET</span></td><td><code>/api/me</code></td><td>Aluno / Admin</td><td>Dados e matrículas do usuário logado</td></tr>
                <tr><td><span className="badge badge-blue">POST</span></td><td><code>/api/me/matriculas</code></td><td>Aluno / Admin</td><td>Autoatendimento: matricular-se em turma</td></tr>
                <tr><td><span className="badge badge-red">DELETE</span></td><td><code>/api/me/matriculas/:id</code></td><td>Aluno / Admin</td><td>Cancela a própria matrícula</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Layout>
  )
}
