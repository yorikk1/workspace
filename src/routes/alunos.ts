import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { requireAdmin } from '../middleware/auth'
import { AlunoRepository } from '../repositories/alunoRepository'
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
  const repo = new AlunoRepository(c.env.DB)
  const dados = await repo.findAll(q)
  return c.json({ dados })
})

// Busca detalhes de um aluno e suas matrículas
alunosRoutes.get('/:id', async (c) => {
  const id = parsePositiveId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'ID de aluno inválido.' }, 400)
  }

  const repo = new AlunoRepository(c.env.DB)
  const aluno = await repo.findById(id)
  if (!aluno) {
    return c.json({ erro: 'Aluno não encontrado.' }, 404)
  }

  const matriculas = await repo.findEnrollments(id)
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
    const repo = new AlunoRepository(c.env.DB)
    const criado = await repo.create({ nome, email, matricula, github_login: githubLogin })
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
    const repo = new AlunoRepository(c.env.DB)
    const atualizado = await repo.update(id, { nome, email, matricula, github_login: githubLogin })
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

  const repo = new AlunoRepository(c.env.DB)
  const removido = await repo.remove(id)
  if (!removido) {
    return c.json({ erro: 'Aluno não encontrado.' }, 404)
  }

  return c.json({ mensagem: 'Aluno removido com sucesso.' })
})
