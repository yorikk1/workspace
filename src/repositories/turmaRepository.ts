import type { Turma } from '../types'

/**
 * Repository Pattern: centraliza o acesso a dados da tabela `turmas`.
 */
export class TurmaRepository {
  constructor(private readonly db: D1Database) {}

  async findAll(cursoId?: number): Promise<Turma[]> {
    if (cursoId) {
      const { results } = await this.db
        .prepare(
          `SELECT t.id, t.curso_id, c.nome AS curso_nome, t.codigo, t.nome,
                  t.professor, t.periodo, t.vagas, t.criado_em,
                  COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS alunos_matriculados
           FROM turmas t
           INNER JOIN cursos c ON c.id = t.curso_id
           LEFT JOIN matriculas m ON m.turma_id = t.id
           WHERE t.curso_id = ?
           GROUP BY t.id
           ORDER BY t.codigo ASC`
        )
        .bind(cursoId)
        .all<Turma>()

      return results
    }

    const { results } = await this.db
      .prepare(
        `SELECT t.id, t.curso_id, c.nome AS curso_nome, t.codigo, t.nome,
                t.professor, t.periodo, t.vagas, t.criado_em,
                COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS alunos_matriculados
         FROM turmas t
         INNER JOIN cursos c ON c.id = t.curso_id
         LEFT JOIN matriculas m ON m.turma_id = t.id
         GROUP BY t.id
         ORDER BY c.nome ASC, t.codigo ASC`
      )
      .all<Turma>()

    return results
  }

  async findById(id: number): Promise<Turma | null> {
    return this.db
      .prepare(
        `SELECT t.id, t.curso_id, c.nome AS curso_nome, t.codigo, t.nome,
                t.professor, t.periodo, t.vagas, t.criado_em,
                COUNT(CASE WHEN m.status = 'ativa' THEN 1 END) AS alunos_matriculados
         FROM turmas t
         INNER JOIN cursos c ON c.id = t.curso_id
         LEFT JOIN matriculas m ON m.turma_id = t.id
         WHERE t.id = ?
         GROUP BY t.id`
      )
      .bind(id)
      .first<Turma>()
  }

  async findEnrolledStudents(turmaId: number) {
    const { results } = await this.db
      .prepare(
        `SELECT m.id AS matricula_id, m.status, m.matriculado_em,
                a.id AS aluno_id, a.nome, a.email, a.matricula
         FROM matriculas m
         INNER JOIN alunos a ON a.id = m.aluno_id
         WHERE m.turma_id = ?
         ORDER BY a.nome ASC`
      )
      .bind(turmaId)
      .all()

    return results
  }

  async findDisponiveisParaAluno(alunoId: number) {
    const { results } = await this.db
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
      .bind(alunoId)
      .all()

    return results
  }

  async countActiveEnrollments(turmaId: number): Promise<number> {
    const row = await this.db
      .prepare("SELECT COUNT(*) AS total FROM matriculas WHERE turma_id = ? AND status = 'ativa'")
      .bind(turmaId)
      .first<{ total: number }>()
    return row?.total ?? 0
  }

  async create(data: {
    curso_id: number
    codigo: string
    nome: string
    professor: string
    periodo: string
    vagas: number
  }): Promise<Turma | null> {
    return this.db
      .prepare(
        `INSERT INTO turmas (curso_id, codigo, nome, professor, periodo, vagas)
         VALUES (?, ?, ?, ?, ?, ?)
         RETURNING id, curso_id, codigo, nome, professor, periodo, vagas, criado_em`
      )
      .bind(
        data.curso_id,
        data.codigo.toUpperCase(),
        data.nome,
        data.professor,
        data.periodo,
        data.vagas
      )
      .first<Turma>()
  }

  async update(
    id: number,
    data: {
      curso_id: number
      codigo: string
      nome: string
      professor: string
      periodo: string
      vagas: number
    }
  ): Promise<Turma | null> {
    return this.db
      .prepare(
        `UPDATE turmas
         SET curso_id = ?, codigo = ?, nome = ?, professor = ?, periodo = ?, vagas = ?
         WHERE id = ?
         RETURNING id, curso_id, codigo, nome, professor, periodo, vagas, criado_em`
      )
      .bind(
        data.curso_id,
        data.codigo.toUpperCase(),
        data.nome,
        data.professor,
        data.periodo,
        data.vagas,
        id
      )
      .first<Turma>()
  }

  async remove(id: number): Promise<boolean> {
    const row = await this.db
      .prepare('DELETE FROM turmas WHERE id = ? RETURNING id')
      .bind(id)
      .first<{ id: number }>()
    return Boolean(row)
  }

  async count(): Promise<number> {
    const row = await this.db.prepare('SELECT COUNT(*) AS total FROM turmas').first<{ total: number }>()
    return row?.total ?? 0
  }
}
