import { Hono } from 'hono'
import type { AppEnv, MatriculaDetalhada, StatusMatricula } from '../types'
import { requireAdmin } from '../middleware/auth'
import {
  isUniqueConstraintError,
  parsePositiveId,
  readJsonObject,
  readPositiveInt
} from '../lib/validation'

const STATUS_VALIDOS: ReadonlySet<StatusMatricula> = new Set(['ativa', 'concluida', 'cancelada'])

export const matriculasRoutes = new Hono<AppEnv>()

matriculasRoutes.use('*', requireAdmin)

// Lista matrículas com filtros opcionais (?turma_id= e/ou ?aluno_id=)
matriculasRoutes.get('/', async (c) => {
  const turmaIdParam = c.req.query('turma_id')
  const alunoIdParam = c.req.query('aluno_id')

  const clauses: string[] = []
  const params: number[] = []

  if (turmaIdParam) {
    const turmaId = parsePositiveId(turmaIdParam)
    if (!turmaId) return c.json({ erro: 'Parâmetro "turma_id" inválido.' }, 400)
    clauses.push('m.turma_id = ?')
    params.push(turmaId)
  }

  if (alunoIdParam) {
    const alunoId = parsePositiveId(alunoIdParam)
    if (!alunoId) return c.json({ erro: 'Parâmetro "aluno_id" inválido.' }, 400)
    clauses.push('m.aluno_id = ?')
    params.push(alunoId)
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''

  const { results } = await c.env.DB
    .prepare(
      `SELECT m.id, m.aluno_id, m.turma_id, m.status, m.matriculado_em,
              a.nome AS aluno_nome, a.email AS aluno_email, a.matricula AS aluno_matricula,
              t.codigo AS turma_codigo, t.nome AS turma_nome, t.professor AS turma_professor,
              t.periodo AS turma_periodo, c.id AS curso_id, c.nome AS curso_nome,
              c.carga_horaria AS curso_carga_horaria
       FROM matriculas m
       INNER JOIN alunos a ON a.id = m.aluno_id
       INNER JOIN turmas t ON t.id = m.turma_id
       INNER JOIN cursos c ON c.id = t.curso_id
       ${where}
       ORDER BY m.matriculado_em DESC`
    )
    .bind(...params)
    .all<MatriculaDetalhada>()

  return c.json({ dados: results })
})

// Matricula um aluno em uma turma validando existência e limite de vagas
matriculasRoutes.post('/', async (c) => {
  const body = await readJsonObject(c)
  if (!body) {
    return c.json({ erro: 'Corpo JSON inválido.' }, 400)
  }

  const alunoId = readPositiveInt(body.aluno_id, 1_000_000)
  const turmaId = readPositiveInt(body.turma_id, 1_000_000)
  const statusRaw = typeof body.status === 'string' ? body.status : 'ativa'

  if (!alunoId) return c.json({ erro: 'O campo "aluno_id" é obrigatório.' }, 400)
  if (!turmaId) return c.json({ erro: 'O campo "turma_id" é obrigatório.' }, 400)
  if (!STATUS_VALIDOS.has(statusRaw as StatusMatricula)) {
    return c.json({ erro: 'Status inválido. Use: ativa, concluida ou cancelada.' }, 400)
  }

  const aluno = await c.env.DB
    .prepare('SELECT id FROM alunos WHERE id = ?')
    .bind(alunoId)
    .first<{ id: number }>()
  if (!aluno) return c.json({ erro: 'Aluno não encontrado.' }, 404)

  const turma = await c.env.DB
    .prepare(
      `SELECT t.id, t.vagas,
              COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS ocupadas
       FROM turmas t
       LEFT JOIN matriculas m ON m.turma_id = t.id
       WHERE t.id = ?
       GROUP BY t.id`
    )
    .bind(turmaId)
    .first<{ id: number; vagas: number; ocupadas: number }>()

  if (!turma) return c.json({ erro: 'Turma não encontrada.' }, 404)

  if (statusRaw === 'ativa' && turma.ocupadas >= turma.vagas) {
    return c.json({ erro: 'Esta turma não possui vagas disponíveis.' }, 409)
  }

  try {
    const criada = await c.env.DB
      .prepare(
        `INSERT INTO matriculas (aluno_id, turma_id, status)
         VALUES (?, ?, ?)
         RETURNING id, aluno_id, turma_id, status, matriculado_em`
      )
      .bind(alunoId, turmaId, statusRaw)
      .first()

    return c.json({ mensagem: 'Matrícula realizada com sucesso.', dados: criada }, 201)
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return c.json({ erro: 'Este aluno já está matriculado nesta turma.' }, 409)
    }
    throw error
  }
})

// Altera o status de uma matrícula
matriculasRoutes.patch('/:id', async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de matrícula inválido.' }, 400)
  }

  const body = await readJsonObject(c)
  if (!body || typeof body.status !== 'string' || !STATUS_VALIDOS.has(body.status as StatusMatricula)) {
    return c.json({ erro: 'Informe um status válido: ativa, concluida ou cancelada.' }, 400)
  }

  const existente = await c.env.DB
    .prepare('SELECT id, turma_id, status FROM matriculas WHERE id = ?')
    .bind(id)
    .first<{ id: number; turma_id: number; status: StatusMatricula }>()

  if (!existente) {
    return c.json({ erro: 'Matrícula não encontrada.' }, 404)
  }

  if (body.status === 'ativa' && existente.status !== 'ativa') {
    const turma = await c.env.DB
      .prepare(
        `SELECT t.vagas, COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS ocupadas
         FROM turmas t
         LEFT JOIN matriculas m ON m.turma_id = t.id
         WHERE t.id = ?
         GROUP BY t.id`
      )
      .bind(existente.turma_id)
      .first<{ vagas: number; ocupadas: number }>()

    if (turma && turma.ocupadas >= turma.vagas) {
      return c.json({ erro: 'Não há vagas disponíveis para reativar esta matrícula.' }, 409)
    }
  }

  const atualizada = await c.env.DB
    .prepare(
      `UPDATE matriculas SET status = ? WHERE id = ?
       RETURNING id, aluno_id, turma_id, status, matriculado_em`
    )
    .bind(body.status, id)
    .first()

  return c.json({ mensagem: 'Status da matrícula atualizado.', dados: atualizada })
})

// Remove uma matrícula
matriculasRoutes.delete('/:id', async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de matrícula inválido.' }, 400)
  }

  const resultado = await c.env.DB
    .prepare('DELETE FROM matriculas WHERE id = ? RETURNING id')
    .bind(id)
    .first<{ id: number }>()

  if (!resultado) {
    return c.json({ erro: 'Matrícula não encontrada.' }, 404)
  }

  return c.json({ mensagem: 'Matrícula removida com sucesso.' })
})
