-- Dados iniciais de exemplo para facilitar testes e apresentação

INSERT OR IGNORE INTO cursos (id, nome, descricao, carga_horaria) VALUES
  (1, 'Desenvolvimento Web Moderno', 'APIs REST, TypeScript, bancos relacionais e boas práticas de arquitetura web.', 80),
  (2, 'Banco de Dados Relacionais', 'Modelagem relacional, SQL avançado, índices, transações e normalização.', 60),
  (3, 'Engenharia de Software', 'Requisitos, arquitetura limpa, testes automatizados e metodologias ágeis.', 64);

INSERT OR IGNORE INTO turmas (id, curso_id, codigo, nome, professor, periodo, vagas) VALUES
  (1, 1, 'WEB-2026-1A', 'Turma A - Noturno', 'Prof. Ana Clara Souza', '2026.1', 30),
  (2, 1, 'WEB-2026-1B', 'Turma B - Vespertino', 'Prof. Carlos Eduardo Lima', '2026.1', 25),
  (3, 2, 'BD-2026-1A', 'Turma Única - Noturno', 'Prof. Fernanda Rocha', '2026.1', 20),
  (4, 3, 'ENG-2026-1A', 'Turma A - Matutino', 'Prof. Marcos Vinícius', '2026.1', 35);

INSERT OR IGNORE INTO alunos (id, nome, email, matricula, github_login) VALUES
  (1, 'Lucas Pereira', 'lucas.pereira@faculdade.edu.br', '2026001', NULL),
  (2, 'Mariana Oliveira', 'mariana.oliveira@faculdade.edu.br', '2026002', NULL),
  (3, 'Rafael Santos', 'rafael.santos@faculdade.edu.br', '2026003', NULL);

INSERT OR IGNORE INTO matriculas (aluno_id, turma_id, status) VALUES
  (1, 1, 'ativa'),
  (1, 3, 'ativa'),
  (2, 1, 'ativa'),
  (3, 4, 'ativa');
