import type {
  Aluno,
  Curso,
  DashboardStats,
  Matricula,
  MeResponse,
  StatusMatricula,
  Turma
} from '../types'

export const API_URL =
  import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://127.0.0.1:8787' : '')

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  })

  const payload = (await res.json().catch(() => ({}))) as { erro?: string }
  if (!res.ok) {
    throw new ApiError(payload.erro || `Erro na requisição (${res.status})`, res.status)
  }
  return payload as T
}

export const apiService = {
  // Autenticação e perfil do usuário logado
  getMe: () => request<{ dados: MeResponse }>('/api/me'),
  updateMe: (data: { nome: string; email: string }) =>
    request<{ mensagem: string; dados: Aluno }>('/api/me', {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  getTurmasDisponiveis: () => request<{ dados: Turma[] }>('/api/me/turmas-disponiveis'),
  matricularSe: (turma_id: number) =>
    request<{ mensagem: string }>('/api/me/matriculas', {
      method: 'POST',
      body: JSON.stringify({ turma_id })
    }),
  cancelarMinhaMatricula: (id: number) =>
    request<{ mensagem: string }>(`/api/me/matriculas/${id}`, { method: 'DELETE' }),

  // Dashboard Admin
  getDashboard: () => request<{ dados: DashboardStats }>('/api/dashboard'),

  // Cursos
  getCursos: () => request<{ dados: Curso[] }>('/api/cursos'),
  createCurso: (data: { nome: string; descricao: string; carga_horaria: number }) =>
    request<{ mensagem: string; dados: Curso }>('/api/cursos', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateCurso: (id: number, data: { nome: string; descricao: string; carga_horaria: number }) =>
    request<{ mensagem: string; dados: Curso }>(`/api/cursos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  deleteCurso: (id: number) =>
    request<{ mensagem: string }>(`/api/cursos/${id}`, { method: 'DELETE' }),

  // Turmas
  getTurmas: () => request<{ dados: Turma[] }>('/api/turmas'),
  createTurma: (data: {
    curso_id: number
    codigo: string
    nome: string
    professor: string
    periodo: string
    vagas: number
  }) =>
    request<{ mensagem: string; dados: Turma }>('/api/turmas', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateTurma: (
    id: number,
    data: {
      curso_id: number
      codigo: string
      nome: string
      professor: string
      periodo: string
      vagas: number
    }
  ) =>
    request<{ mensagem: string; dados: Turma }>(`/api/turmas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  deleteTurma: (id: number) =>
    request<{ mensagem: string }>(`/api/turmas/${id}`, { method: 'DELETE' }),

  // Alunos
  getAlunos: (q?: string) =>
    request<{ dados: Aluno[] }>(q ? `/api/alunos?q=${encodeURIComponent(q)}` : '/api/alunos'),
  createAluno: (data: {
    nome: string
    email: string
    matricula: string
    github_login?: string
  }) =>
    request<{ mensagem: string; dados: Aluno }>('/api/alunos', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateAluno: (
    id: number,
    data: { nome: string; email: string; matricula: string; github_login?: string }
  ) =>
    request<{ mensagem: string; dados: Aluno }>(`/api/alunos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  deleteAluno: (id: number) =>
    request<{ mensagem: string }>(`/api/alunos/${id}`, { method: 'DELETE' }),

  // Matrículas
  getMatriculas: () => request<{ dados: Matricula[] }>('/api/matriculas'),
  createMatricula: (data: { aluno_id: number; turma_id: number }) =>
    request<{ mensagem: string }>('/api/matriculas', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateMatriculaStatus: (id: number, status: StatusMatricula) =>
    request<{ mensagem: string }>(`/api/matriculas/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    }),
  deleteMatricula: (id: number) =>
    request<{ mensagem: string }>(`/api/matriculas/${id}`, { method: 'DELETE' })
}
