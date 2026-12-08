import type { Aluno, MatriculaDetalhada, Usuario } from '../types'

/**
 * Repository Pattern: centraliza o acesso a dados da tabela `alunos`.
 */
export class AlunoRepository {
  constructor(private readonly db: D1Database) {}

  async findAll(query?: string): Promise<Aluno[]> {
    if (query) {
      const pattern = `%${query}%`
      const { results } = await this.db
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

      return results
    }

    const { results } = await this.db
      .prepare(
        `SELECT a.id, a.nome, a.email, a.matricula, a.usuario_id, a.github_login, a.criado_em,
                COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS total_matriculas
         FROM alunos a
         LEFT JOIN matriculas m ON m.aluno_id = a.id
         GROUP BY a.id
         ORDER BY a.nome ASC`
      )
      .all<Aluno>()

    return results
  }

  async findById(id: number): Promise<Aluno | null> {
    return this.db
      .prepare(
        'SELECT id, nome, email, matricula, usuario_id, github_login, criado_em FROM alunos WHERE id = ?'
      )
      .bind(id)
      .first<Aluno>()
  }

  async findOrCreateByUsuario(user: Usuario): Promise<Aluno> {
    const existing = await this.db
      .prepare(
        'SELECT id, nome, email, matricula, usuario_id, github_login, criado_em FROM alunos WHERE usuario_id = ?'
      )
      .bind(user.id)
      .first<Aluno>()

    if (existing) return existing

    const created = await this.db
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

  async exists(id: number): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT id FROM alunos WHERE id = ?')
      .bind(id)
      .first<{ id: number }>()
    return Boolean(row)
  }

  async findEnrollments(alunoId: number): Promise<Partial<MatriculaDetalhada>[]> {
    const { results } = await this.db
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
      .bind(alunoId)
      .all<Partial<MatriculaDetalhada>>()

    return results
  }

  async create(data: {
    nome: string
    email: string
    matricula: string
    github_login: string | null
  }): Promise<Aluno | null> {
    return this.db
      .prepare(
        `INSERT INTO alunos (nome, email, matricula, github_login)
         VALUES (?, ?, ?, ?)
         RETURNING id, nome, email, matricula, usuario_id, github_login, criado_em`
      )
      .bind(data.nome, data.email, data.matricula, data.github_login)
      .first<Aluno>()
  }

  async update(
    id: number,
    data: { nome: string; email: string; matricula: string; github_login: string | null }
  ): Promise<Aluno | null> {
    return this.db
      .prepare(
        `UPDATE alunos
         SET nome = ?, email = ?, matricula = ?, github_login = ?
         WHERE id = ?
         RETURNING id, nome, email, matricula, usuario_id, github_login, criado_em`
      )
      .bind(data.nome, data.email, data.matricula, data.github_login, id)
      .first<Aluno>()
  }

  async updateContact(id: number, data: { nome: string; email: string }): Promise<Aluno | null> {
    return this.db
      .prepare(
        `UPDATE alunos SET nome = ?, email = ? WHERE id = ?
         RETURNING id, nome, email, matricula, usuario_id, github_login, criado_em`
      )
      .bind(data.nome, data.email, id)
      .first<Aluno>()
  }

  async remove(id: number): Promise<boolean> {
    const row = await this.db
      .prepare('DELETE FROM alunos WHERE id = ? RETURNING id')
      .bind(id)
      .first<{ id: number }>()
    return Boolean(row)
  }

  async count(): Promise<number> {
    const row = await this.db.prepare('SELECT COUNT(*) AS total FROM alunos').first<{ total: number }>()
    return row?.total ?? 0
  }
}
