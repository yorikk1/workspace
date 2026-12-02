import { Hono } from 'hono'
import type { AppEnv } from './types'
import { loadSession } from './middleware/auth'
import { authRoutes } from './routes/auth'
import { cursosRoutes } from './routes/cursos'
import { turmasRoutes } from './routes/turmas'

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }
    return entities[char]
  })
}

const app = new Hono<AppEnv>()

// Carrega o usuário autenticado (quando houver cookie de sessão válido)
app.use('*', loadSession)

// Página inicial simples (Etapa 1: autenticação e endpoints de cursos e turmas)
app.get('/', (c) => {
  const user = c.get('user')
  c.header('Cache-Control', 'no-store')

  if (!user) {
    return c.html(`
      <!DOCTYPE html>
      <html lang="pt-BR">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>Gestão de Cursos — API REST</title>
        </head>
        <body style="font-family: system-ui, sans-serif; max-width: 720px; margin: 40px auto; padding: 0 16px;">
          <h1>Gestão de Cursos — API REST</h1>
          <p>Faça login com sua conta do GitHub para iniciar uma sessão e consumir os endpoints da API.</p>
          <p><a href="/auth/github">Login com GitHub</a></p>
          <p><a href="/api">Ver índice da API (/api)</a></p>
        </body>
      </html>
    `)
  }

  const nome = escapeHtml(user.nome)
  const login = escapeHtml(user.github_login)
  const papel = escapeHtml(user.papel)
  const avatar = user.avatar_url
    ? `<img src="${escapeHtml(user.avatar_url)}" alt="Foto de perfil" width="72" style="border-radius: 50%;" />`
    : ''

  return c.html(`
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Gestão de Cursos — API REST</title>
      </head>
      <body style="font-family: system-ui, sans-serif; max-width: 720px; margin: 40px auto; padding: 0 16px;">
        <h1>Gestão de Cursos — API REST</h1>
        ${avatar}
        <h2>${nome}</h2>
        <p>Usuário: @${login} | Perfil: <strong>${papel}</strong></p>
        <p>Sessão autenticada com sucesso! Endpoints disponíveis nesta etapa:</p>
        <ul>
          <li><a href="/api">/api</a> — Índice da API</li>
          <li><a href="/api/cursos">/api/cursos</a> — Cursos</li>
          <li><a href="/api/turmas">/api/turmas</a> — Turmas</li>
        </ul>
        <p><a href="/auth/logout">Sair</a></p>
      </body>
    </html>
  `)
})

// Índice informativo da API REST
app.get('/api', (c) => {
  return c.json({
    nome: 'API REST — Gestão de Cursos e Turmas',
    autenticacao: 'GitHub OAuth 2.0 (/auth/github)',
    endpoints: {
      cursos: '/api/cursos',
      turmas: '/api/turmas'
    }
  })
})

// Rotas de autenticação (GitHub OAuth 2.0 + logout)
app.route('/auth', authRoutes)

// Rotas da API REST (Etapa 1: Cursos e Turmas)
app.route('/api/cursos', cursosRoutes)
app.route('/api/turmas', turmasRoutes)

// Tratamento padronizado para rotas não encontradas
app.notFound((c) => {
  if (c.req.path.startsWith('/api')) {
    return c.json({ erro: 'Endpoint não encontrado.' }, 404)
  }
  return c.text('Página não encontrada.', 404)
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

  if (c.req.path.startsWith('/api')) {
    return c.json({ erro: 'Erro interno no servidor.' }, 500)
  }
  return c.text('Erro interno no servidor.', 500)
})

export default app
