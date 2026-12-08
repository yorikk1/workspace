import type { Curso, Turma } from '../types'

/**
 * Repository Pattern: centraliza o acesso a dados da tabela `cursos`.
 */
export class CursoRepository {
  constructor(private readonly db: D1Database) {}

  async findAll(): Promise<Curso[]> {
    const { results } = await this.db
      .prepare(
        `SELECT c.id, c.nome, c.descricao, c.carga_horaria, c.criado_em,
                COUNT(t.id) AS total_turmas
         FROM cursos c
         LEFT JOIN turmas t ON t.curso_id = c.id
         GROUP BY c.id
         ORDER BY c.nome ASC`
      )
      .all<Curso>()

    return results
  }

  async findById(id: number): Promise<Curso | null> {
    return this.db
      .prepare('SELECT id, nome, descricao, carga_horaria, criado_em FROM cursos WHERE id = ?')
      .bind(id)
      .first<Curso>()
  }

  async findTurmasByCursoId(cursoId: number): Promise<Turma[]> {
    const { results } = await this.db
      .prepare(
        `SELECT t.id, t.curso_id, t.codigo, t.nome, t.professor, t.periodo, t.vagas, t.criado_em,
                COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS alunos_matriculados
         FROM turmas t
         LEFT JOIN matriculas m ON m.turma_id = t.id
         WHERE t.curso_id = ?
         GROUP BY t.id
         ORDER BY t.codigo ASC`
      )
      .bind(cursoId)
      .all<Turma>()

    return results
  }

  async exists(id: number): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT id FROM cursos WHERE id = ?')
      .bind(id)
      .first<{ id: number }>()
    return Boolean(row)
  }

  async create(data: { nome: string; descricao: string; carga_horaria: number }): Promise<Curso | null> {
    return this.db
      .prepare(
        `INSERT INTO cursos (nome, descricao, carga_horaria)
         VALUES (?, ?, ?)
         RETURNING id, nome, descricao, carga_horaria, criado_em`
      )
      .bind(data.nome, data.descricao, data.carga_horaria)
      .first<Curso>()
  }

  async update(
    id: number,
    data: { nome: string; descricao: string; carga_horaria: number }
  ): Promise<Curso | null> {
    return this.db
      .prepare(
        `UPDATE cursos
         SET nome = ?, descricao = ?, carga_horaria = ?
         WHERE id = ?
         RETURNING id, nome, descricao, carga_horaria, criado_em`
      )
      .bind(data.nome, data.descricao, data.carga_horaria, id)
      .first<Curso>()
  }

  async remove(id: number): Promise<boolean> {
    const row = await this.db
      .prepare('DELETE FROM cursos WHERE id = ? RETURNING id')
      .bind(id)
      .first<{ id: number }>()
    return Boolean(row)
  }

  async count(): Promise<number> {
    const row = await this.db.prepare('SELECT COUNT(*) AS total FROM cursos').first<{ total: number }>()
    return row?.total ?? 0
  }
}
