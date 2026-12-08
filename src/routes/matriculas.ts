import { Hono } from 'hono'
import type { AppEnv, StatusMatricula } from '../types'
import { requireAdmin } from '../middleware/auth'
import { AlunoRepository } from '../repositories/alunoRepository'
import { MatriculaRepository } from '../repositories/matriculaRepository'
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

  let turmaId: number | undefined
  let alunoId: number | undefined

  if (turmaIdParam) {
    const parsed = parsePositiveId(turmaIdParam)
    if (!parsed) return c.json({ erro: 'Parâmetro "turma_id" inválido.' }, 400)
    turmaId = parsed
  }

  if (alunoIdParam) {
    const parsed = parsePositiveId(alunoIdParam)
    if (!parsed) return c.json({ erro: 'Parâmetro "aluno_id" inválido.' }, 400)
    alunoId = parsed
  }

  const repo = new MatriculaRepository(c.env.DB)
  const dados = await repo.findAll({ turmaId, alunoId })
  return c.json({ dados })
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

  const alunoRepo = new AlunoRepository(c.env.DB)
  if (!(await alunoRepo.exists(alunoId))) {
    return c.json({ erro: 'Aluno não encontrado.' }, 404)
  }

  const repo = new MatriculaRepository(c.env.DB)
  const turma = await repo.findTurmaOccupancy(turmaId)
  if (!turma) return c.json({ erro: 'Turma não encontrada.' }, 404)

  if (statusRaw === 'ativa' && turma.ocupadas >= turma.vagas) {
    return c.json({ erro: 'Esta turma não possui vagas disponíveis.' }, 409)
  }

  try {
    const criada = await repo.create(alunoId, turmaId, statusRaw as StatusMatricula)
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

  const repo = new MatriculaRepository(c.env.DB)
  const existente = await repo.findById(id)
  if (!existente) {
    return c.json({ erro: 'Matrícula não encontrada.' }, 404)
  }

  if (body.status === 'ativa' && existente.status !== 'ativa') {
    const turma = await repo.findTurmaOccupancy(existente.turma_id)
    if (turma && turma.ocupadas >= turma.vagas) {
      return c.json({ erro: 'Não há vagas disponíveis para reativar esta matrícula.' }, 409)
    }
  }

  const atualizada = await repo.updateStatus(id, body.status as StatusMatricula)
  return c.json({ mensagem: 'Status da matrícula atualizado.', dados: atualizada })
})

// Remove uma matrícula
matriculasRoutes.delete('/:id', async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de matrícula inválido.' }, 400)
  }

  const repo = new MatriculaRepository(c.env.DB)
  const removida = await repo.remove(id)
  if (!removida) {
    return c.json({ erro: 'Matrícula não encontrada.' }, 404)
  }

  return c.json({ mensagem: 'Matrícula removida com sucesso.' })
})
