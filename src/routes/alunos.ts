import { Hono } from 'hono'
import type { Aluno, AppEnv, MatriculaDetalhada } from '../types'
import { requireAdmin } from '../middleware/auth'
import {
  isUniqueConstraintError,
  isValidEmail,
  parsePositiveId,
  readJsonObject,
  readOptionalString,
  readRequiredString
} from '../lib/validation'

export const alunosRoutes = new Hono<AppEnv>()

// Todas as rotas de gerenciamento geral de alunos exigem perfil admin
alunosRoutes.use('*', requireAdmin)

// Lista alunos com busca opcional (?q=) e total de matrículas ativas
alunosRoutes.get('/', async (c) => {
  const q = c.req.query('q')?.trim()

  if (q) {
    const pattern = `%${q}%`
    const { results } = await c.env.DB
      .prepare(
        `SELECT a.id, a.nome, a.email, a.matricula, a.usuario_id, a.github_login, a.criado_em,
                COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS total_matriculas
         FROM alunos a
         LEFT JOIN matriculas m ON m.aluno_id = a.id
         WHERE a.nome LIKE ? OR a.email LIKE ? OR a.matricula LIKE ? OR COALESCE(a.github_login, '') LIKE ?
         GROUP BY a.id
         ORDER BY a.nome ASC`
      )
      .bind(pattern, pattern, pattern, pattern)
      .all<Aluno>()

    return c.json({ dados: results })
  }

  const { results } = await c.env.DB
    .prepare(
      `SELECT a.id, a.nome, a.email, a.matricula, a.usuario_id, a.github_login, a.criado_em,
              COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS total_matriculas
       FROM alunos a
       LEFT JOIN matriculas m ON m.aluno_id = a.id
       GROUP BY a.id
       ORDER BY a.nome ASC`
    )
    .all<Aluno>()

  return c.json({ dados: results })
})

// Busca detalhes de um aluno e suas matrículas
alunosRoutes.get('/:id', async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de aluno inválido.' }, 400)
  }

  const aluno = await c.env.DB
    .prepare(
      'SELECT id, nome, email, matricula, usuario_id, github_login, criado_em FROM alunos WHERE id = ?'
    )
    .bind(id)
    .first<Aluno>()

  if (!aluno) {
    return c.json({ erro: 'Aluno não encontrado.' }, 404)
  }

  const { results: matriculas } = await c.env.DB
    .prepare(
      `SELECT m.id, m.aluno_id, m.turma_id, m.status, m.matriculado_em,
              t.codigo AS turma_codigo, t.nome AS turma_nome, t.professor AS turma_professor,
              t.periodo AS turma_periodo, c.id AS curso_id, c.nome AS curso_nome,
              c.carga_horaria AS curso_carga_horaria
       FROM matriculas m
       INNER JOIN turmas t ON t.id = m.turma_id
       INNER JOIN cursos c ON c.id = t.curso_id
       WHERE m.aluno_id = ?
       ORDER BY m.matriculado_em DESC`
    )
    .bind(id)
    .all<Partial<MatriculaDetalhada>>()

  return c.json({ dados: { ...aluno, matriculas } })
})

// Cadastra um novo aluno
alunosRoutes.post('/', async (c) => {
  const body = await readJsonObject(c)
  if (!body) {
    return c.json({ erro: 'Corpo JSON inválido.' }, 400)
  }

  const nome = readRequiredString(body.nome, 2, 120)
  const email = readRequiredString(body.email, 5, 160)?.toLowerCase() ?? null
  const matricula = readRequiredString(body.matricula, 2, 40)
  const githubLoginRaw = readOptionalString(body.github_login, 60)

  if (!nome) return c.json({ erro: 'O campo "nome" é obrigatório (2 a 120 caracteres).' }, 400)
  if (!email || !isValidEmail(email)) return c.json({ erro: 'Informe um e-mail válido.' }, 400)
  if (!matricula) return c.json({ erro: 'O campo "matricula" é obrigatório.' }, 400)
  if (githubLoginRaw === null) {
    return c.json({ erro: 'O campo "github_login" deve ser um texto válido.' }, 400)
  }

  const githubLogin = githubLoginRaw ? githubLoginRaw.replace(/^@/, '') : null

  try {
    const criado = await c.env.DB
      .prepare(
        `INSERT INTO alunos (nome, email, matricula, github_login)
         VALUES (?, ?, ?, ?)
         RETURNING id, nome, email, matricula, usuario_id, github_login, criado_em`
      )
      .bind(nome, email, matricula, githubLogin)
      .first<Aluno>()

    return c.json({ mensagem: 'Aluno cadastrado com sucesso.', dados: criado }, 201)
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return c.json(
        { erro: 'Já existe um aluno com esse e-mail, matrícula ou usuário GitHub.' },
        409
      )
    }
    throw error
  }
})

// Atualiza dados de um aluno
alunosRoutes.put('/:id', async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de aluno inválido.' }, 400)
  }

  const body = await readJsonObject(c)
  if (!body) {
    return c.json({ erro: 'Corpo JSON inválido.' }, 400)
  }

  const nome = readRequiredString(body.nome, 2, 120)
  const email = readRequiredString(body.email, 5, 160)?.toLowerCase() ?? null
  const matricula = readRequiredString(body.matricula, 2, 40)
  const githubLoginRaw = readOptionalString(body.github_login, 60)

  if (!nome) return c.json({ erro: 'O campo "nome" é obrigatório (2 a 120 caracteres).' }, 400)
  if (!email || !isValidEmail(email)) return c.json({ erro: 'Informe um e-mail válido.' }, 400)
  if (!matricula) return c.json({ erro: 'O campo "matricula" é obrigatório.' }, 400)
  if (githubLoginRaw === null) {
    return c.json({ erro: 'O campo "github_login" deve ser um texto válido.' }, 400)
  }

  const githubLogin = githubLoginRaw ? githubLoginRaw.replace(/^@/, '') : null

  try {
    const atualizado = await c.env.DB
      .prepare(
        `UPDATE alunos
         SET nome = ?, email = ?, matricula = ?, github_login = ?
         WHERE id = ?
         RETURNING id, nome, email, matricula, usuario_id, github_login, criado_em`
      )
      .bind(nome, email, matricula, githubLogin, id)
      .first<Aluno>()

    if (!atualizado) {
      return c.json({ erro: 'Aluno não encontrado.' }, 404)
    }

    return c.json({ mensagem: 'Aluno atualizado com sucesso.', dados: atualizado })
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return c.json(
        { erro: 'Já existe outro aluno com esse e-mail, matrícula ou usuário GitHub.' },
        409
      )
    }
    throw error
  }
})

// Remove um aluno
alunosRoutes.delete('/:id', async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de aluno inválido.' }, 400)
  }

  const resultado = await c.env.DB
    .prepare('DELETE FROM alunos WHERE id = ? RETURNING id')
    .bind(id)
    .first<{ id: number }>()

  if (!resultado) {
    return c.json({ erro: 'Aluno não encontrado.' }, 404)
  }

  return c.json({ mensagem: 'Aluno removido com sucesso.' })
})
