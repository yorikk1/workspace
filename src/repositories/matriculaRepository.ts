import type { MatriculaDetalhada, StatusMatricula } from '../types'

/**
 * Repository Pattern: centraliza o acesso a dados da tabela `matriculas`.
 */
export class MatriculaRepository {
  constructor(private readonly db: D1Database) {}

  async findAll(filters: { turmaId?: number; alunoId?: number }): Promise<MatriculaDetalhada[]> {
    const clauses: string[] = []
    const params: number[] = []

    if (filters.turmaId) {
      clauses.push('m.turma_id = ?')
      params.push(filters.turmaId)
    }
    if (filters.alunoId) {
      clauses.push('m.aluno_id = ?')
      params.push(filters.alunoId)
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''

    const { results } = await this.db
      .prepare(
        `SELECT m.id, m.aluno_id, m.turma_id, m.status, m.matriculado_em,
                a.nome AS aluno_nome, a.email AS aluno_email, a.matricula AS aluno_matricula,
                t.codigo AS turma_codigo, t.nome AS turma_nome, t.professor AS turma_professor,
                t.periodo AS turma_periodo, c.id AS curso_id, c.nome AS curso_nome,
                c.carga_horaria AS curso_carga_horaria
         FROM matriculas m
         INNER JOIN alunos a ON a.id = m.aluno_id
         INNER JOIN turmas t ON t.id = m.turma_id
         INNER JOIN cursos c ON c.id = t.curso_id
         ${where}
         ORDER BY m.matriculado_em DESC`
      )
      .bind(...params)
      .all<MatriculaDetalhada>()

    return results
  }

  async findById(id: number): Promise<{ id: number; turma_id: number; status: StatusMatricula } | null> {
    return this.db
      .prepare('SELECT id, turma_id, status FROM matriculas WHERE id = ?')
      .bind(id)
      .first<{ id: number; turma_id: number; status: StatusMatricula }>()
  }

  async findTurmaOccupancy(turmaId: number): Promise<{ id: number; vagas: number; ocupadas: number } | null> {
    return this.db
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
  }

  async create(alunoId: number, turmaId: number, status: StatusMatricula = 'ativa') {
    return this.db
      .prepare(
        `INSERT INTO matriculas (aluno_id, turma_id, status)
         VALUES (?, ?, ?)
         RETURNING id, aluno_id, turma_id, status, matriculado_em`
      )
      .bind(alunoId, turmaId, status)
      .first()
  }

  async updateStatus(id: number, status: StatusMatricula) {
    return this.db
      .prepare(
        `UPDATE matriculas SET status = ? WHERE id = ?
         RETURNING id, aluno_id, turma_id, status, matriculado_em`
      )
      .bind(status, id)
      .first()
  }

  async remove(id: number): Promise<boolean> {
    const row = await this.db
      .prepare('DELETE FROM matriculas WHERE id = ? RETURNING id')
      .bind(id)
      .first<{ id: number }>()
    return Boolean(row)
  }

  async removeByAluno(id: number, alunoId: number): Promise<boolean> {
    const row = await this.db
      .prepare('DELETE FROM matriculas WHERE id = ? AND aluno_id = ? RETURNING id')
      .bind(id, alunoId)
      .first<{ id: number }>()
    return Boolean(row)
  }

  async countActive(): Promise<number> {
    const row = await this.db
      .prepare("SELECT COUNT(*) AS total FROM matriculas WHERE status = 'ativa'")
      .first<{ total: number }>()
    return row?.total ?? 0
  }
}
