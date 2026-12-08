export type PapelUsuario = 'admin' | 'aluno'
export type StatusMatricula = 'ativa' | 'concluida' | 'cancelada'

export interface Usuario {
  id: number
  github_id: number
  github_login: string
  nome: string
  avatar_url: string
  papel: PapelUsuario
  criado_em: string
}

export interface Curso {
  id: number
  nome: string
  descricao: string
  carga_horaria: number
  criado_em: string
  total_turmas?: number
}

export interface Turma {
  id: number
  curso_id: number
  curso_nome?: string
  curso_descricao?: string
  curso_carga_horaria?: number
  codigo: string
  nome: string
  professor: string
  periodo: string
  vagas: number
  criado_em: string
  alunos_matriculados?: number
  ja_matriculado?: number
}

export interface Aluno {
  id: number
  nome: string
  email: string
  matricula: string
  usuario_id: number | null
  github_login: string | null
  criado_em: string
  total_matriculas?: number
}

export interface Matricula {
  id: number
  aluno_id: number
  turma_id: number
  status: StatusMatricula
  matriculado_em: string
  aluno_nome: string
  aluno_email: string
  aluno_matricula: string
  turma_codigo: string
  turma_nome: string
  turma_professor: string
  turma_periodo: string
  curso_id: number
  curso_nome: string
  curso_carga_horaria: number
}

export interface DashboardStats {
  cursos: number
  turmas: number
  alunos: number
  matriculas_ativas: number
}

export interface MeResponse {
  usuario: Usuario
  aluno: Aluno
  matriculas: Matricula[]
}
