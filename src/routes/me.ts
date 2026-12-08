import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { requireAdmin, requireAuth } from '../middleware/auth'
import { AlunoRepository } from '../repositories/alunoRepository'
import { CursoRepository } from '../repositories/cursoRepository'
import { MatriculaRepository } from '../repositories/matriculaRepository'
import { TurmaRepository } from '../repositories/turmaRepository'
import {
  isUniqueConstraintError,
  isValidEmail,
  parsePositiveId,
  readJsonObject,
  readPositiveInt,
  readRequiredString
} from '../lib/validation'

export const meRoutes = new Hono<AppEnv>()

// Retorna perfil do usuário autenticado, dados de aluno e suas matrículas
meRoutes.get('/me', requireAuth, async (c) => {
  const user = c.get('user')!
  const alunoRepo = new AlunoRepository(c.env.DB)
  const aluno = await alunoRepo.findOrCreateByUsuario(user)
  const matriculas = await alunoRepo.findEnrollments(aluno.id)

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
  const alunoRepo = new AlunoRepository(c.env.DB)
  const aluno = await alunoRepo.findOrCreateByUsuario(user)

  const body = await readJsonObject(c)
  if (!body) {
    return c.json({ erro: 'Corpo JSON inválido.' }, 400)
  }

  const nome = readRequiredString(body.nome, 2, 120)
  const email = readRequiredString(body.email, 5, 160)?.toLowerCase() ?? null

  if (!nome) return c.json({ erro: 'O campo "nome" é obrigatório (2 a 120 caracteres).' }, 400)
  if (!email || !isValidEmail(email)) return c.json({ erro: 'Informe um e-mail válido.' }, 400)

  try {
    const atualizado = await alunoRepo.updateContact(aluno.id, { nome, email })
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
  const alunoRepo = new AlunoRepository(c.env.DB)
  const turmaRepo = new TurmaRepository(c.env.DB)

  const aluno = await alunoRepo.findOrCreateByUsuario(user)
  const dados = await turmaRepo.findDisponiveisParaAluno(aluno.id)
  return c.json({ dados })
})

// Aluno realiza a própria matrícula em uma turma disponível
meRoutes.post('/me/matriculas', requireAuth, async (c) => {
  const user = c.get('user')!
  const alunoRepo = new AlunoRepository(c.env.DB)
  const matRepo = new MatriculaRepository(c.env.DB)

  const aluno = await alunoRepo.findOrCreateByUsuario(user)

  const body = await readJsonObject(c)
  if (!body) {
    return c.json({ erro: 'Corpo JSON inválido.' }, 400)
  }

  const turmaId = readPositiveInt(body.turma_id, 1_000_000)
  if (!turmaId) {
    return c.json({ erro: 'Informe um "turma_id" válido.' }, 400)
  }

  const turma = await matRepo.findTurmaOccupancy(turmaId)
  if (!turma) {
    return c.json({ erro: 'Turma não encontrada.' }, 404)
  }

  if (turma.ocupadas >= turma.vagas) {
    return c.json({ erro: 'Não há vagas disponíveis nesta turma.' }, 409)
  }

  try {
    const criada = await matRepo.create(aluno.id, turmaId, 'ativa')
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
  const alunoRepo = new AlunoRepository(c.env.DB)
  const matRepo = new MatriculaRepository(c.env.DB)

  const aluno = await alunoRepo.findOrCreateByUsuario(user)
  const removida = await matRepo.removeByAluno(id, aluno.id)

  if (!removida) {
    return c.json({ erro: 'Matrícula não encontrada.' }, 404)
  }

  return c.json({ mensagem: 'Matrícula cancelada com sucesso.' })
})

// Resumo numérico para o painel administrativo
meRoutes.get('/dashboard', requireAdmin, async (c) => {
  const cursoRepo = new CursoRepository(c.env.DB)
  const turmaRepo = new TurmaRepository(c.env.DB)
  const alunoRepo = new AlunoRepository(c.env.DB)
  const matRepo = new MatriculaRepository(c.env.DB)

  const [cursos, turmas, alunos, matriculas_ativas] = await Promise.all([
    cursoRepo.count(),
    turmaRepo.count(),
    alunoRepo.count(),
    matRepo.countActive()
  ])

  return c.json({
    dados: {
      cursos,
      turmas,
      alunos,
      matriculas_ativas
    }
  })
})
