import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { requireAdmin, requireAuth } from '../middleware/auth'
import { CursoRepository } from '../repositories/cursoRepository'
import {
  isUniqueConstraintError,
  parsePositiveId,
  readJsonObject,
  readOptionalString,
  readPositiveInt,
  readRequiredString
} from '../lib/validation'

export const cursosRoutes = new Hono<AppEnv>()

// Lista todos os cursos com a quantidade de turmas vinculadas
cursosRoutes.get('/', requireAuth, async (c) => {
  const repo = new CursoRepository(c.env.DB)
  const dados = await repo.findAll()
  return c.json({ dados })
})

// Busca detalhes de um curso e suas turmas
cursosRoutes.get('/:id', requireAuth, async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de curso inválido.' }, 400)
  }

  const repo = new CursoRepository(c.env.DB)
  const curso = await repo.findById(id)
  if (!curso) {
    return c.json({ erro: 'Curso não encontrado.' }, 404)
  }

  const turmas = await repo.findTurmasByCursoId(id)
  return c.json({ dados: { ...curso, turmas } })
})

// Cria um novo curso (apenas admin)
cursosRoutes.post('/', requireAdmin, async (c) => {
  const body = await readJsonObject(c)
  if (!body) {
    return c.json({ erro: 'Corpo JSON inválido.' }, 400)
  }

  const nome = readRequiredString(body.nome, 2, 120)
  const descricao = readOptionalString(body.descricao, 500)
  const cargaHoraria = readPositiveInt(body.carga_horaria, 5000)

  if (!nome) {
    return c.json({ erro: 'O campo "nome" é obrigatório (2 a 120 caracteres).' }, 400)
  }
  if (descricao === null) {
    return c.json({ erro: 'O campo "descricao" deve ser um texto de até 500 caracteres.' }, 400)
  }
  if (!cargaHoraria) {
    return c.json({ erro: 'O campo "carga_horaria" deve ser um número inteiro positivo.' }, 400)
  }

  try {
    const repo = new CursoRepository(c.env.DB)
    const criado = await repo.create({ nome, descricao, carga_horaria: cargaHoraria })
    return c.json({ mensagem: 'Curso criado com sucesso.', dados: criado }, 201)
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return c.json({ erro: 'Já existe um curso cadastrado com esse nome.' }, 409)
    }
    throw error
  }
})

// Atualiza um curso existente (apenas admin)
cursosRoutes.put('/:id', requireAdmin, async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de curso inválido.' }, 400)
  }

  const body = await readJsonObject(c)
  if (!body) {
    return c.json({ erro: 'Corpo JSON inválido.' }, 400)
  }

  const nome = readRequiredString(body.nome, 2, 120)
  const descricao = readOptionalString(body.descricao, 500)
  const cargaHoraria = readPositiveInt(body.carga_horaria, 5000)

  if (!nome) {
    return c.json({ erro: 'O campo "nome" é obrigatório (2 a 120 caracteres).' }, 400)
  }
  if (descricao === null) {
    return c.json({ erro: 'O campo "descricao" deve ser um texto de até 500 caracteres.' }, 400)
  }
  if (!cargaHoraria) {
    return c.json({ erro: 'O campo "carga_horaria" deve ser um número inteiro positivo.' }, 400)
  }

  try {
    const repo = new CursoRepository(c.env.DB)
    const atualizado = await repo.update(id, { nome, descricao, carga_horaria: cargaHoraria })
    if (!atualizado) {
      return c.json({ erro: 'Curso não encontrado.' }, 404)
    }
    return c.json({ mensagem: 'Curso atualizado com sucesso.', dados: atualizado })
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return c.json({ erro: 'Já existe outro curso cadastrado com esse nome.' }, 409)
    }
    throw error
  }
})

// Remove um curso (apenas admin)
cursosRoutes.delete('/:id', requireAdmin, async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de curso inválido.' }, 400)
  }

  const repo = new CursoRepository(c.env.DB)
  const removido = await repo.remove(id)
  if (!removido) {
    return c.json({ erro: 'Curso não encontrado.' }, 404)
  }

  return c.json({ mensagem: 'Curso removido com sucesso.' })
})
