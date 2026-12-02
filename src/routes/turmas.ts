import { Hono } from 'hono'
import type { AppEnv, Turma } from '../types'
import { requireAdmin, requireAuth } from '../middleware/auth'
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

  if (cursoIdParam) {
    const cursoId = parsePositiveId(cursoIdParam)
    if (!cursoId) {
      return c.json({ erro: 'Parâmetro "curso_id" inválido.' }, 400)
    }

    const { results } = await c.env.DB
      .prepare(
        `SELECT t.id, t.curso_id, c.nome AS curso_nome, t.codigo, t.nome,
                t.professor, t.periodo, t.vagas, t.criado_em,
                COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS alunos_matriculados
         FROM turmas t
         INNER JOIN cursos c ON c.id = t.curso_id
         LEFT JOIN matriculas m ON m.turma_id = t.id
         WHERE t.curso_id = ?
         GROUP BY t.id
         ORDER BY t.codigo ASC`
      )
      .bind(cursoId)
      .all<Turma>()

    return c.json({ dados: results })
  }

  const { results } = await c.env.DB
    .prepare(
      `SELECT t.id, t.curso_id, c.nome AS curso_nome, t.codigo, t.nome,
              t.professor, t.periodo, t.vagas, t.criado_em,
              COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS alunos_matriculados
       FROM turmas t
       INNER JOIN cursos c ON c.id = t.curso_id
       LEFT JOIN matriculas m ON m.turma_id = t.id
       GROUP BY t.id
       ORDER BY c.nome ASC, t.codigo ASC`
    )
    .all<Turma>()

  return c.json({ dados: results })
})

// Busca detalhes de uma turma e os alunos matriculados nela
turmasRoutes.get('/:id', requireAuth, async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de turma inválido.' }, 400)
  }

  const turma = await c.env.DB
    .prepare(
      `SELECT t.id, t.curso_id, c.nome AS curso_nome, t.codigo, t.nome,
              t.professor, t.periodo, t.vagas, t.criado_em,
              COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS alunos_matriculados
       FROM turmas t
       INNER JOIN cursos c ON c.id = t.curso_id
       LEFT JOIN matriculas m ON m.turma_id = t.id
       WHERE t.id = ?
       GROUP BY t.id`
    )
    .bind(id)
    .first<Turma>()

  if (!turma) {
    return c.json({ erro: 'Turma não encontrada.' }, 404)
  }

  const user = c.get('user')
  // Apenas administradores visualizam a lista completa de alunos da turma
  if (user?.papel === 'admin') {
    const { results: alunos } = await c.env.DB
      .prepare(
        `SELECT m.id AS matricula_id, m.status, m.matriculado_em,
                a.id AS aluno_id, a.nome, a.email, a.matricula
         FROM matriculas m
         INNER JOIN alunos a ON a.id = m.aluno_id
         WHERE m.turma_id = ?
         ORDER BY a.nome ASC`
      )
      .bind(id)
      .all()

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

  const cursoExiste = await c.env.DB
    .prepare('SELECT id FROM cursos WHERE id = ?')
    .bind(cursoId)
    .first<{ id: number }>()

  if (!cursoExiste) {
    return c.json({ erro: 'Curso informado não encontrado.' }, 404)
  }

  try {
    const criada = await c.env.DB
      .prepare(
        `INSERT INTO turmas (curso_id, codigo, nome, professor, periodo, vagas)
         VALUES (?, ?, ?, ?, ?, ?)
         RETURNING id, curso_id, codigo, nome, professor, periodo, vagas, criado_em`
      )
      .bind(cursoId, codigo.toUpperCase(), nome, professor, periodo, vagas)
      .first<Turma>()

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

  const cursoExiste = await c.env.DB
    .prepare('SELECT id FROM cursos WHERE id = ?')
    .bind(cursoId)
    .first<{ id: number }>()

  if (!cursoExiste) {
    return c.json({ erro: 'Curso informado não encontrado.' }, 404)
  }

  const ocupacao = await c.env.DB
    .prepare("SELECT COUNT(*) AS total FROM matriculas WHERE turma_id = ? AND status = 'ativa'")
    .bind(id)
    .first<{ total: number }>()

  if ((ocupacao?.total ?? 0) > vagas) {
    return c.json(
      { erro: `Não é possível definir ${vagas} vagas pois há ${ocupacao?.total} matrículas ativas.` },
      409
    )
  }

  try {
    const atualizada = await c.env.DB
      .prepare(
        `UPDATE turmas
         SET curso_id = ?, codigo = ?, nome = ?, professor = ?, periodo = ?, vagas = ?
         WHERE id = ?
         RETURNING id, curso_id, codigo, nome, professor, periodo, vagas, criado_em`
      )
      .bind(cursoId, codigo.toUpperCase(), nome, professor, periodo, vagas, id)
      .first<Turma>()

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

  const resultado = await c.env.DB
    .prepare('DELETE FROM turmas WHERE id = ? RETURNING id')
    .bind(id)
    .first<{ id: number }>()

  if (!resultado) {
    return c.json({ erro: 'Turma não encontrada.' }, 404)
  }

  return c.json({ mensagem: 'Turma removida com sucesso.' })
})
