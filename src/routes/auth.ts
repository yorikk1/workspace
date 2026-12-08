import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { AppEnv, PapelUsuario, Usuario } from '../types'
import {
  constantTimeEqual,
  createSessionToken,
  getSessionSecret,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE
} from '../lib/session'

interface GitHubTokenResponse {
  access_token?: string
  token_type?: string
  scope?: string
  error?: string
  error_description?: string
}

interface GitHubUserResponse {
  id: number
  name: string | null
  login: string
  avatar_url: string
  email?: string | null
}

function parseAdminLogins(raw?: string): Set<string> {
  if (!raw) return new Set()
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
  )
}

function sanitizeAvatarUrl(raw: string): string {
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'https:' ? parsed.href : ''
  } catch {
    return ''
  }
}

/**
 * Sincroniza o usuário do GitHub no banco D1 e garante seu vínculo na tabela alunos.
 */
async function syncGitHubUser(
  db: D1Database,
  ghUser: GitHubUserResponse,
  adminLoginsRaw?: string
): Promise<Usuario> {
  const nome = (ghUser.name || ghUser.login).trim()
  const avatarUrl = sanitizeAvatarUrl(ghUser.avatar_url)
  const adminLogins = parseAdminLogins(adminLoginsRaw)
  const isConfiguredAdmin = adminLogins.has(ghUser.login.toLowerCase())

  const existing = await db
    .prepare(
      'SELECT id, github_id, github_login, nome, avatar_url, papel, criado_em FROM usuarios WHERE github_id = ?'
    )
    .bind(ghUser.id)
    .first<Usuario>()

  let usuario: Usuario

  if (existing) {
    const novoPapel: PapelUsuario = isConfiguredAdmin ? 'admin' : existing.papel
    await db
      .prepare(
        'UPDATE usuarios SET github_login = ?, nome = ?, avatar_url = ?, papel = ? WHERE id = ?'
      )
      .bind(ghUser.login, nome, avatarUrl, novoPapel, existing.id)
      .run()

    usuario = {
      ...existing,
      github_login: ghUser.login,
      nome,
      avatar_url: avatarUrl,
      papel: novoPapel
    }
  } else {
    let papel: PapelUsuario = 'aluno'
    if (isConfiguredAdmin) {
      papel = 'admin'
    } else if (adminLogins.size === 0) {
      // Facilita o primeiro acesso: se não houver nenhum admin cadastrado, o primeiro usuário vira admin
      const adminCount = await db
        .prepare("SELECT COUNT(*) AS total FROM usuarios WHERE papel = 'admin'")
        .first<{ total: number }>()
      if ((adminCount?.total ?? 0) === 0) {
        papel = 'admin'
      }
    }

    const inserted = await db
      .prepare(
        `INSERT INTO usuarios (github_id, github_login, nome, avatar_url, papel)
         VALUES (?, ?, ?, ?, ?)
         RETURNING id, github_id, github_login, nome, avatar_url, papel, criado_em`
      )
      .bind(ghUser.id, ghUser.login, nome, avatarUrl, papel)
      .first<Usuario>()

    if (!inserted) {
      throw new Error('Falha ao criar registro de usuário.')
    }
    usuario = inserted
  }

  // Vincula automaticamente com um registro existente de aluno (por usuario_id ou github_login) ou cria um novo
  const alunoExistente = await db
    .prepare(
      'SELECT id FROM alunos WHERE usuario_id = ? OR LOWER(github_login) = LOWER(?) LIMIT 1'
    )
    .bind(usuario.id, usuario.github_login)
    .first<{ id: number }>()

  if (alunoExistente) {
    await db
      .prepare('UPDATE alunos SET usuario_id = ?, github_login = ? WHERE id = ?')
      .bind(usuario.id, usuario.github_login, alunoExistente.id)
      .run()
  } else {
    const emailPadrao = ghUser.email?.trim() || `${usuario.github_login.toLowerCase()}@github.local`
    const matriculaGerada = `ALU-${usuario.github_id}`
    await db
      .prepare(
        `INSERT OR IGNORE INTO alunos (nome, email, matricula, usuario_id, github_login)
         VALUES (?, ?, ?, ?, ?)`
      )
      .bind(usuario.nome, emailPadrao, matriculaGerada, usuario.id, usuario.github_login)
      .run()
  }

  return usuario
}

function resolveFrontendBase(c: { env: { FRONTEND_URL?: string }; req: { url: string } }): string {
  if (c.env.FRONTEND_URL) {
    return c.env.FRONTEND_URL.replace(/\/+$/, '')
  }
  const reqUrl = new URL(c.req.url)
  // Em produção HTTPS (Static Assets no mesmo Worker), usa a mesma origem
  return reqUrl.protocol === 'https:' ? '' : 'http://127.0.0.1:3000'
}

export const authRoutes = new Hono<AppEnv>()

authRoutes.get('/github', (c) => {
  const state = crypto.randomUUID()

  setCookie(c, 'oauth_state', state, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    maxAge: 600
  })

  const params = new URLSearchParams({
    client_id: c.env.GITHUB_CLIENT_ID,
    redirect_uri: c.env.GITHUB_CALLBACK_URL,
    scope: 'read:user',
    state
  })

  return c.redirect(`https://github.com/login/oauth/authorize?${params}`)
})

authRoutes.get('/github/callback', async (c) => {
  const code = c.req.query('code')
  const state = c.req.query('state')
  const error = c.req.query('error')
  const savedState = getCookie(c, 'oauth_state')

  if (error) {
    return c.text(`Erro de autenticação: ${error}`, 400)
  }

  if (!code) {
    return c.text('Código de autorização ausente.', 400)
  }

  if (!state || !savedState || !(await constantTimeEqual(state, savedState))) {
    return c.text('Estado de autenticação inválido.', 400)
  }

  deleteCookie(c, 'oauth_state', { path: '/' })

  const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      client_id: c.env.GITHUB_CLIENT_ID,
      client_secret: c.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: c.env.GITHUB_CALLBACK_URL
    })
  })

  const tokenData = (await tokenResponse.json()) as GitHubTokenResponse

  if (!tokenResponse.ok || !tokenData.access_token) {
    console.error(
      JSON.stringify({
        message: 'oauth token exchange failed',
        status: tokenResponse.status,
        error: tokenData.error
      })
    )
    return c.text(
      `Erro ao obter token de acesso: ${tokenData.error_description || 'Desconhecido'}`,
      400
    )
  }

  const userResponse = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'Gestao-Cursos-Workspace'
    }
  })

  if (!userResponse.ok) {
    return c.text('Erro ao consultar o usuário do GitHub.', 502)
  }

  const ghUser = (await userResponse.json()) as GitHubUserResponse
  const usuario = await syncGitHubUser(c.env.DB, ghUser, c.env.ADMIN_GITHUB_LOGINS)

  const sessionToken = await createSessionToken(usuario.id, getSessionSecret(c.env))

  const reqUrl = new URL(c.req.url)
  const isHttps = reqUrl.protocol === 'https:'
  const frontendUrl = resolveFrontendBase(c)
  const isCrossOrigin = Boolean(
    frontendUrl && new URL(frontendUrl, reqUrl.origin).origin !== reqUrl.origin
  )

  setCookie(c, SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps && isCrossOrigin ? 'None' : 'Lax',
    path: '/',
    maxAge: SESSION_MAX_AGE
  })

  console.log(
    JSON.stringify({
      message: 'user authenticated',
      userId: usuario.id,
      githubLogin: usuario.github_login,
      role: usuario.papel
    })
  )

  c.header('Cache-Control', 'no-store')
  return c.redirect(usuario.papel === 'admin' ? `${frontendUrl}/admin` : `${frontendUrl}/aluno`)
})

authRoutes.get('/logout', (c) => {
  const reqUrl = new URL(c.req.url)
  const isHttps = reqUrl.protocol === 'https:'
  const frontendUrl = resolveFrontendBase(c)
  const isCrossOrigin = Boolean(
    frontendUrl && new URL(frontendUrl, reqUrl.origin).origin !== reqUrl.origin
  )
  deleteCookie(c, SESSION_COOKIE_NAME, {
    path: '/',
    secure: isHttps,
    sameSite: isHttps && isCrossOrigin ? 'None' : 'Lax'
  })
  return c.redirect(`${frontendUrl}/`)
})

authRoutes.post('/logout', (c) => {
  const reqUrl = new URL(c.req.url)
  const isHttps = reqUrl.protocol === 'https:'
  const frontendUrl = resolveFrontendBase(c)
  const isCrossOrigin = Boolean(
    frontendUrl && new URL(frontendUrl, reqUrl.origin).origin !== reqUrl.origin
  )
  deleteCookie(c, SESSION_COOKIE_NAME, {
    path: '/',
    secure: isHttps,
    sameSite: isHttps && isCrossOrigin ? 'None' : 'Lax'
  })
  return c.json({ mensagem: 'Sessão encerrada com sucesso.' })
})
