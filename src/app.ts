import { Hono } from 'hono'
import { cors } from 'hono/cors'
import type { AppEnv } from './types'
import { loadSession } from './middleware/auth'
import { authRoutes } from './routes/auth'
import { cursosRoutes } from './routes/cursos'
import { turmasRoutes } from './routes/turmas'
import { alunosRoutes } from './routes/alunos'
import { matriculasRoutes } from './routes/matriculas'
import { meRoutes } from './routes/me'

const app = new Hono<AppEnv>()

// Habilita CORS para permitir chamadas do front-end separado com cookie de sessão
app.use(
  '/api/*',
  cors({
    origin: (origin, c) => {
      const configured = c.env.FRONTEND_URL?.replace(/\/+$/, '')
      const allowed = new Set([
        'http://127.0.0.1:3000',
        'http://localhost:3000',
        ...(configured ? [configured] : [])
      ])
      return origin && allowed.has(origin) ? origin : 'http://127.0.0.1:3000'
    },
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type'],
    credentials: true
  })
)

// Carrega o usuário autenticado (quando houver cookie de sessão válido)
app.use('*', loadSession)

// Raiz da API: apenas informa status e índice de endpoints (sem HTML de front-end)
app.get('/', (c) => {
  return c.json({
    nome: 'API REST — Gestão de Cursos, Turmas e Alunos',
    status: 'online',
    autenticacao: '/auth/github',
    endpoints: '/api'
  })
})

// Índice informativo da API REST
app.get('/api', (c) => {
  return c.json({
    nome: 'API REST — Gestão de Cursos, Turmas e Alunos',
    autenticacao: 'GitHub OAuth 2.0 (/auth/github)',
    endpoints: {
      cursos: '/api/cursos',
      turmas: '/api/turmas',
      alunos: '/api/alunos',
      matriculas: '/api/matriculas',
      me: '/api/me',
      dashboard: '/api/dashboard'
    }
  })
})

// Rotas de autenticação (GitHub OAuth 2.0 + logout)
app.route('/auth', authRoutes)

// Rotas da API REST
app.route('/api/cursos', cursosRoutes)
app.route('/api/turmas', turmasRoutes)
app.route('/api/alunos', alunosRoutes)
app.route('/api/matriculas', matriculasRoutes)
app.route('/api', meRoutes)

// Tratamento padronizado para rotas não encontradas
app.notFound((c) => {
  return c.json({ erro: 'Endpoint não encontrado.' }, 404)
})

// Tratamento global de erros inesperados
app.onError((err, c) => {
  console.error(
    JSON.stringify({
      message: 'unhandled error',
      path: c.req.path,
      method: c.req.method,
      error: err instanceof Error ? err.message : String(err)
    })
  )

  return c.json({ erro: 'Erro interno no servidor.' }, 500)
})

export default app
