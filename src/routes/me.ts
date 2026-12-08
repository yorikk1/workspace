import { Hono } from 'hono'
import type { Aluno, AppEnv, MatriculaDetalhada, Usuario } from '../types'
import { requireAdmin, requireAuth } from '../middleware/auth'
import {
  isUniqueConstraintError,
  isValidEmail,
  parsePositiveId,
  readJsonObject,
  readPositiveInt,
  readRequiredString
} from '../lib/validation'

async function getOrCreateAlunoForUser(db: D1Database, user: Usuario): Promise<Aluno> {
  const existing = await db
    .prepare(
      'SELECT id, nome, email, matricula, usuario_id, github_login, criado_em FROM alunos WHERE usuario_id = ?'
    )
    .bind(user.id)
    .first<Aluno>()

  if (existing) return existing

  const created = await db
    .prepare(
      `INSERT INTO alunos (nome, email, matricula, usuario_id, github_login)
       VALUES (?, ?, ?, ?, ?)
       RETURNING id, nome, email, matricula, usuario_id, github_login, criado_em`
    )
    .bind(
      user.nome,
      `${user.github_login.toLowerCase()}@github.local`,
      `ALU-${user.github_id}`,
      user.id,
      user.github_login
    )
    .first<Aluno>()

  if (!created) {
    throw new Error('Não foi possível localizar ou criar o perfil de aluno.')
  }
  return created
}

export const meRoutes = new Hono<AppEnv>()

// Retorna perfil do usuário autenticado, dados de aluno e suas matrículas
meRoutes.get('/me', requireAuth, async (c) => {
  const user = c.get('user')!
  const aluno = await getOrCreateAlunoForUser(c.env.DB, user)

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
    .bind(aluno.id)
    .all<Partial<MatriculaDetalhada>>()

  return c.json({
    dados: {
      usuario: user,
      aluno,
      matriculas
    }
  })
})

// Permite ao aluno atualizar seus próprios dados (nome e e-mail)
meRoutes.put('/me', requireAuth, async (c) => {
  const user = c.get('user')!
  const aluno = await getOrCreateAlunoForUser(c.env.DB, user)

  const body = await readJsonObject(c)
  if (!body) {
    return c.json({ erro: 'Corpo JSON inválido.' }, 400)
  }

  const nome = readRequiredString(body.nome, 2, 120)
  const email = readRequiredString(body.email, 5, 160)?.toLowerCase() ?? null

  if (!nome) return c.json({ erro: 'O campo "nome" é obrigatório (2 a 120 caracteres).' }, 400)
  if (!email || !isValidEmail(email)) return c.json({ erro: 'Informe um e-mail válido.' }, 400)

  try {
    const atualizado = await c.env.DB
      .prepare(
        `UPDATE alunos SET nome = ?, email = ? WHERE id = ?
         RETURNING id, nome, email, matricula, usuario_id, github_login, criado_em`
      )
      .bind(nome, email, aluno.id)
      .first<Aluno>()

    return c.json({ mensagem: 'Seus dados foram atualizados.', dados: atualizado })
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return c.json({ erro: 'Este e-mail já está em uso por outro aluno.' }, 409)
    }
    throw error
  }
})

// Lista todas as turmas com disponibilidade de vagas para o aluno
meRoutes.get('/me/turmas-disponiveis', requireAuth, async (c) => {
  const user = c.get('user')!
  const aluno = await getOrCreateAlunoForUser(c.env.DB, user)

  const { results } = await c.env.DB
    .prepare(
      `SELECT t.id, t.curso_id, c.nome AS curso_nome, c.descricao AS curso_descricao,
              c.carga_horaria AS curso_carga_horaria, t.codigo, t.nome,
              t.professor, t.periodo, t.vagas,
              COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS alunos_matriculados,
              MAX(CASE WHEN m.aluno_id = ? THEN 1 ELSE 0 END) AS ja_matriculado
       FROM turmas t
       INNER JOIN cursos c ON c.id = t.curso_id
       LEFT JOIN matriculas m ON m.turma_id = t.id
       GROUP BY t.id
       ORDER BY c.nome ASC, t.codigo ASC`
    )
    .bind(aluno.id)
    .all()

  return c.json({ dados: results })
})

// Aluno realiza a própria matrícula em uma turma disponível
meRoutes.post('/me/matriculas', requireAuth, async (c) => {
  const user = c.get('user')!
  const aluno = await getOrCreateAlunoForUser(c.env.DB, user)

  const body = await readJsonObject(c)
  if (!body) {
    return c.json({ erro: 'Corpo JSON inválido.' }, 400)
  }

  const turmaId = readPositiveInt(body.turma_id, 1_000_000)
  if (!turmaId) {
    return c.json({ erro: 'Informe um "turma_id" válido.' }, 400)
  }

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

  if (!turma) {
    return c.json({ erro: 'Turma não encontrada.' }, 404)
  }

  if (turma.ocupadas >= turma.vagas) {
    return c.json({ erro: 'Não há vagas disponíveis nesta turma.' }, 409)
  }

  try {
    const criada = await c.env.DB
      .prepare(
        `INSERT INTO matriculas (aluno_id, turma_id, status)
         VALUES (?, ?, 'ativa')
         RETURNING id, aluno_id, turma_id, status, matriculado_em`
      )
      .bind(aluno.id, turmaId)
      .first()

    return c.json({ mensagem: 'Matrícula realizada com sucesso!', dados: criada }, 201)
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return c.json({ erro: 'Você já possui matrícula nesta turma.' }, 409)
    }
    throw error
  }
})

// Aluno cancela uma de suas próprias matrículas
meRoutes.delete('/me/matriculas/:id', requireAuth, async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de matrícula inválido.' }, 400)
  }

  const user = c.get('user')!
  const aluno = await getOrCreateAlunoForUser(c.env.DB, user)

  const resultado = await c.env.DB
    .prepare('DELETE FROM matriculas WHERE id = ? AND aluno_id = ? RETURNING id')
    .bind(id, aluno.id)
    .first<{ id: number }>()

  if (!resultado) {
    return c.json({ erro: 'Matrícula não encontrada.' }, 404)
  }

  return c.json({ mensagem: 'Matrícula cancelada com sucesso.' })
})

// Resumo numérico para o painel administrativo
meRoutes.get('/dashboard', requireAdmin, async (c) => {
  const [cursos, turmas, alunos, matriculasAtivas] = await Promise.all([
    c.env.DB.prepare('SELECT COUNT(*) AS total FROM cursos').first<{ total: number }>(),
    c.env.DB.prepare('SELECT COUNT(*) AS total FROM turmas').first<{ total: number }>(),
    c.env.DB.prepare('SELECT COUNT(*) AS total FROM alunos').first<{ total: number }>(),
    c.env.DB
      .prepare("SELECT COUNT(*) AS total FROM matriculas WHERE status = 'ativa'")
      .first<{ total: number }>()
  ])

  return c.json({
    dados: {
      cursos: cursos?.total ?? 0,
      turmas: turmas?.total ?? 0,
      alunos: alunos?.total ?? 0,
      matriculas_ativas: matriculasAtivas?.total ?? 0
    }
  })
})
