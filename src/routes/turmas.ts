import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { requireAdmin, requireAuth } from '../middleware/auth'
import { CursoRepository } from '../repositories/cursoRepository'
import { TurmaRepository } from '../repositories/turmaRepository'
import {
  isUniqueConstraintError,
  parsePositiveId,
  readJsonObject,
  readPositiveInt,
  readRequiredString
} from '../lib/validation'

export const turmasRoutes = new Hono<AppEnv>()

// Lista todas as turmas (com filtro opcional por ?curso_id=)
turmasRoutes.get('/', requireAuth, async (c) => {
  const cursoIdParam = c.req.query('curso_id')
  let cursoId: number | undefined

  if (cursoIdParam) {
    const parsed = parsePositiveId(cursoIdParam)
    if (!parsed) {
      return c.json({ erro: 'Parâmetro "curso_id" inválido.' }, 400)
    }
    cursoId = parsed
  }

  const repo = new TurmaRepository(c.env.DB)
  const dados = await repo.findAll(cursoId)
  return c.json({ dados })
})

// Busca detalhes de uma turma e os alunos matriculados nela
turmasRoutes.get('/:id', requireAuth, async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de turma inválido.' }, 400)
  }

  const repo = new TurmaRepository(c.env.DB)
  const turma = await repo.findById(id)
  if (!turma) {
    return c.json({ erro: 'Turma não encontrada.' }, 404)
  }

  const user = c.get('user')
  if (user?.papel === 'admin') {
    const alunos = await repo.findEnrolledStudents(id)
    return c.json({ dados: { ...turma, alunos } })
  }

  return c.json({ dados: turma })
})

// Cria uma nova turma vinculada a um curso (apenas admin)
turmasRoutes.post('/', requireAdmin, async (c) => {
  const body = await readJsonObject(c)
  if (!body) {
    return c.json({ erro: 'Corpo JSON inválido.' }, 400)
  }

  const cursoId = readPositiveInt(body.curso_id, 1_000_000)
  const codigo = readRequiredString(body.codigo, 2, 40)
  const nome = readRequiredString(body.nome, 2, 120)
  const professor = readRequiredString(body.professor, 2, 120)
  const periodo = readRequiredString(body.periodo, 2, 40)
  const vagas = readPositiveInt(body.vagas, 1000)

  if (!cursoId) return c.json({ erro: 'O campo "curso_id" é obrigatório.' }, 400)
  if (!codigo) return c.json({ erro: 'O campo "codigo" é obrigatório (2 a 40 caracteres).' }, 400)
  if (!nome) return c.json({ erro: 'O campo "nome" é obrigatório (2 a 120 caracteres).' }, 400)
  if (!professor) return c.json({ erro: 'O campo "professor" é obrigatório.' }, 400)
  if (!periodo) return c.json({ erro: 'O campo "periodo" é obrigatório (ex.: 2026.1).' }, 400)
  if (!vagas) return c.json({ erro: 'O campo "vagas" deve ser um inteiro positivo.' }, 400)

  const cursoRepo = new CursoRepository(c.env.DB)
  if (!(await cursoRepo.exists(cursoId))) {
    return c.json({ erro: 'Curso informado não encontrado.' }, 404)
  }

  try {
    const repo = new TurmaRepository(c.env.DB)
    const criada = await repo.create({
      curso_id: cursoId,
      codigo,
      nome,
      professor,
      periodo,
      vagas
    })
    return c.json({ mensagem: 'Turma criada com sucesso.', dados: criada }, 201)
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return c.json({ erro: 'Já existe uma turma com esse código.' }, 409)
    }
    throw error
  }
})

// Atualiza os dados de uma turma (apenas admin)
turmasRoutes.put('/:id', requireAdmin, async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de turma inválido.' }, 400)
  }

  const body = await readJsonObject(c)
  if (!body) {
    return c.json({ erro: 'Corpo JSON inválido.' }, 400)
  }

  const cursoId = readPositiveInt(body.curso_id, 1_000_000)
  const codigo = readRequiredString(body.codigo, 2, 40)
  const nome = readRequiredString(body.nome, 2, 120)
  const professor = readRequiredString(body.professor, 2, 120)
  const periodo = readRequiredString(body.periodo, 2, 40)
  const vagas = readPositiveInt(body.vagas, 1000)

  if (!cursoId) return c.json({ erro: 'O campo "curso_id" é obrigatório.' }, 400)
  if (!codigo) return c.json({ erro: 'O campo "codigo" é obrigatório (2 a 40 caracteres).' }, 400)
  if (!nome) return c.json({ erro: 'O campo "nome" é obrigatório (2 a 120 caracteres).' }, 400)
  if (!professor) return c.json({ erro: 'O campo "professor" é obrigatório.' }, 400)
  if (!periodo) return c.json({ erro: 'O campo "periodo" é obrigatório.' }, 400)
  if (!vagas) return c.json({ erro: 'O campo "vagas" deve ser um inteiro positivo.' }, 400)

  const cursoRepo = new CursoRepository(c.env.DB)
  if (!(await cursoRepo.exists(cursoId))) {
    return c.json({ erro: 'Curso informado não encontrado.' }, 404)
  }

  const repo = new TurmaRepository(c.env.DB)
  const ocupacao = await repo.countActiveEnrollments(id)
  if (ocupacao > vagas) {
    return c.json(
      { erro: `Não é possível definir ${vagas} vagas pois há ${ocupacao} matrículas ativas.` },
      409
    )
  }

  try {
    const atualizada = await repo.update(id, {
      curso_id: cursoId,
      codigo,
      nome,
      professor,
      periodo,
      vagas
    })
    if (!atualizada) {
      return c.json({ erro: 'Turma não encontrada.' }, 404)
    }
    return c.json({ mensagem: 'Turma atualizada com sucesso.', dados: atualizada })
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return c.json({ erro: 'Já existe outra turma com esse código.' }, 409)
    }
    throw error
  }
})

// Remove uma turma (apenas admin)
turmasRoutes.delete('/:id', requireAdmin, async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de turma inválido.' }, 400)
  }

  const repo = new TurmaRepository(c.env.DB)
  const removida = await repo.remove(id)
  if (!removida) {
    return c.json({ erro: 'Turma não encontrada.' }, 404)
  }

  return c.json({ mensagem: 'Turma removida com sucesso.' })
})
