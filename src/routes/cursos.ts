import { Hono } from 'hono'
import type { AppEnv, Curso, Turma } from '../types'
import { requireAdmin, requireAuth } from '../middleware/auth'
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
  const { results } = await c.env.DB
    .prepare(
      `SELECT c.id, c.nome, c.descricao, c.carga_horaria, c.criado_em,
              COUNT(t.id) AS total_turmas
       FROM cursos c
       LEFT JOIN turmas t ON t.curso_id = c.id
       GROUP BY c.id
       ORDER BY c.nome ASC`
    )
    .all<Curso>()

  return c.json({ dados: results })
})

// Busca detalhes de um curso e suas turmas
cursosRoutes.get('/:id', requireAuth, async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de curso inválido.' }, 400)
  }

  const curso = await c.env.DB
    .prepare('SELECT id, nome, descricao, carga_horaria, criado_em FROM cursos WHERE id = ?')
    .bind(id)
    .first<Curso>()

  if (!curso) {
    return c.json({ erro: 'Curso não encontrado.' }, 404)
  }

  const { results: turmas } = await c.env.DB
    .prepare(
      `SELECT t.id, t.curso_id, t.codigo, t.nome, t.professor, t.periodo, t.vagas, t.criado_em,
              COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS alunos_matriculados
       FROM turmas t
       LEFT JOIN matriculas m ON m.turma_id = t.id
       WHERE t.curso_id = ?
       GROUP BY t.id
       ORDER BY t.codigo ASC`
    )
    .bind(id)
    .all<Turma>()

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
    const criado = await c.env.DB
      .prepare(
        `INSERT INTO cursos (nome, descricao, carga_horaria)
         VALUES (?, ?, ?)
         RETURNING id, nome, descricao, carga_horaria, criado_em`
      )
      .bind(nome, descricao, cargaHoraria)
      .first<Curso>()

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
    const atualizado = await c.env.DB
      .prepare(
        `UPDATE cursos
         SET nome = ?, descricao = ?, carga_horaria = ?
         WHERE id = ?
         RETURNING id, nome, descricao, carga_horaria, criado_em`
      )
      .bind(nome, descricao, cargaHoraria, id)
      .first<Curso>()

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

  const resultado = await c.env.DB
    .prepare('DELETE FROM cursos WHERE id = ? RETURNING id')
    .bind(id)
    .first<{ id: number }>()

  if (!resultado) {
    return c.json({ erro: 'Curso não encontrado.' }, 404)
  }

  return c.json({ mensagem: 'Curso removido com sucesso.' })
})
