import { createMiddleware } from 'hono/factory'
import { deleteCookie, getCookie } from 'hono/cookie'
import type { AppEnv, Usuario } from '../types'
import {
  getSessionSecret,
  SESSION_COOKIE_NAME,
  verifySessionToken
} from '../lib/session'

/**
 * Carrega o usuário autenticado a partir do cookie de sessão assinado.
 * Não bloqueia a requisição caso o visitante não esteja logado.
 */
export const loadSession = createMiddleware<AppEnv>(async (c, next) => {
  c.set('user', null)

  const token = getCookie(c, SESSION_COOKIE_NAME)
  if (!token) {
    return next()
  }

  const secret = getSessionSecret(c.env)
  const payload = await verifySessionToken(token, secret)

  if (!payload) {
    deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' })
    return next()
  }

  const user = await c.env.DB
    .prepare(
      'SELECT id, github_id, github_login, nome, avatar_url, papel, criado_em FROM usuarios WHERE id = ?'
    )
    .bind(payload.userId)
    .first<Usuario>()

  if (!user) {
    deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' })
    return next()
  }

  c.set('user', user)
  return next()
})

/**
 * Exige que o usuário esteja autenticado.
 * Rotas /api retornam 401 JSON; páginas HTML redirecionam para /.
 */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.get('user')
  if (!user) {
    if (c.req.path.startsWith('/api')) {
      return c.json({ erro: 'Autenticação necessária. Faça login pelo GitHub.' }, 401)
    }
    return c.redirect('/')
  }
  return next()
})

/**
 * Exige que o usuário autenticado possua papel de administrador.
 * Rotas /api retornam 403 JSON; páginas HTML redirecionam para /aluno.
 */
export const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.get('user')
  if (!user) {
    if (c.req.path.startsWith('/api')) {
      return c.json({ erro: 'Autenticação necessária. Faça login pelo GitHub.' }, 401)
    }
    return c.redirect('/')
  }

  if (user.papel !== 'admin') {
    if (c.req.path.startsWith('/api')) {
      return c.json({ erro: 'Acesso restrito a administradores.' }, 403)
    }
    return c.redirect('/aluno')
  }

  return next()
})
