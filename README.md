# Gestão de Cursos — API REST + Front-end React (Vite + TypeScript)

Projeto acadêmico dividido de forma clara em duas aplicações independentes:

- **Backend / API REST (`src/`):** TypeScript, Hono, Cloudflare Workers, Cloudflare D1 (SQLite) e autenticação GitHub OAuth 2.0, rodando em `http://127.0.0.1:8787`.
- **Front-end (`frontend/`):** React 19, Vite, TypeScript, React Router e Lucide Icons consumindo a API via `fetch` com CORS e cookie de sessão, rodando em `http://127.0.0.1:3000`.

---

## Estrutura do projeto

```text
migrations/
  0001_schema.sql          # Tabelas relacionais (usuarios, cursos, turmas, alunos, matriculas)
  0002_seed.sql            # Dados iniciais de exemplo

src/                       # SOMENTE API REST (Cloudflare Worker)
  index.ts                 # Ponto de entrada do Worker
  app.ts                   # CORS, middlewares e registro das rotas JSON
  types.ts                 # Tipos das entidades e bindings
  lib/
    session.ts             # Cookie de sessão assinado com HMAC-SHA256
    validation.ts          # Validação de IDs, campos e JSON
  middleware/
    auth.ts                # loadSession, requireAuth (401) e requireAdmin (403)
  routes/
    auth.ts                # GitHub OAuth 2.0, logout e redirect para o front-end
    cursos.ts              # CRUD REST /api/cursos
    turmas.ts              # CRUD REST /api/turmas
    alunos.ts              # CRUD REST /api/alunos
    matriculas.ts          # Gestão de matrículas /api/matriculas
    me.ts                  # Autoatendimento do aluno (/api/me) e resumo (/api/dashboard)

frontend/                  # SOMENTE FRONT-END (React + Vite + TypeScript)
  index.html
  package.json
  tsconfig.json
  vite.config.ts
  src/
    main.tsx
    App.tsx                # Rotas (/, /admin, /aluno) e sistema de Toast
    types.ts               # Interfaces TypeScript do front-end
    services/
      api.ts               # Cliente HTTP fetch tipado com credentials: 'include'
    components/
      Layout.tsx           # Barra superior com avatar, perfil e navegação
      StatCard.tsx         # Cards de métricas do painel administrativo
      Toast.tsx            # Notificações visuais de sucesso e erro
    pages/
      HomePage.tsx         # Página inicial e login com GitHub
      AdminPage.tsx        # Painel do Administrador (Cursos, Turmas, Alunos, Matrículas, Rotas API)
      AlunoPage.tsx        # Portal do Aluno (Meus Dados, Minhas Matrículas, Turmas Disponíveis)
    styles/
      global.css           # Estilos responsivos
```

---

## Como executar localmente

### 1. Instalar dependências e aplicar o banco D1

```bash
npm install
npm --prefix frontend install
npm run db:migrate
```

### 2. Configurar `.dev.vars`

```ini
GITHUB_CLIENT_ID="seu_client_id"
GITHUB_CLIENT_SECRET="seu_client_secret"
GITHUB_CALLBACK_URL="http://127.0.0.1:8787/auth/github/callback"

# Opcionais:
# SESSION_SECRET="chave-aleatoria-para-assinar-sessoes"
# ADMIN_GITHUB_LOGINS="seu-usuario-github"
# FRONTEND_URL="http://127.0.0.1:3000"
```

> Se `ADMIN_GITHUB_LOGINS` não for informado, o primeiro usuário que fizer login via GitHub recebe o perfil `admin` automaticamente.

### 3. Subir a API e o Front-end (em dois terminais)

Terminal 1 — **API REST** (`http://127.0.0.1:8787`):
```bash
npm run dev
```

Terminal 2 — **Front-end React + Vite** (`http://127.0.0.1:3000`):
```bash
npm run front
```

Acesse **`http://127.0.0.1:3000`** no navegador e clique em **Entrar com GitHub**.

---

## Endpoints da API REST

| Método | Endpoint | Permissão | Descrição |
|---|---|---|---|
| GET | `/auth/github` | Público | Inicia o fluxo GitHub OAuth 2.0 |
| GET | `/auth/github/callback` | Público | Valida `state`, cria sessão e redireciona para o front-end |
| GET / POST | `/auth/logout` | Autenticado | Encerra a sessão |
| GET | `/api` | Público | Índice de endpoints |
| GET | `/api/dashboard` | Admin | Contadores gerais do painel |
| GET | `/api/cursos` | Autenticado | Lista cursos com quantidade de turmas |
| GET | `/api/cursos/:id` | Autenticado | Detalhes de um curso e suas turmas |
| POST | `/api/cursos` | Admin | Cria um curso (`201`) |
| PUT | `/api/cursos/:id` | Admin | Atualiza um curso |
| DELETE | `/api/cursos/:id` | Admin | Remove um curso |
| GET | `/api/turmas` | Autenticado | Lista turmas (aceita `?curso_id=`) |
| GET | `/api/turmas/:id` | Autenticado | Detalhes de uma turma |
| POST | `/api/turmas` | Admin | Cria uma turma (`201`) |
| PUT | `/api/turmas/:id` | Admin | Atualiza turma |
| DELETE | `/api/turmas/:id` | Admin | Remove uma turma |
| GET | `/api/alunos` | Admin | Lista alunos (aceita `?q=`) |
| GET | `/api/alunos/:id` | Admin | Detalhes do aluno e matrículas |
| POST | `/api/alunos` | Admin | Cadastra aluno (`201`) |
| PUT | `/api/alunos/:id` | Admin | Atualiza aluno |
| DELETE | `/api/alunos/:id` | Admin | Remove aluno |
| GET | `/api/matriculas` | Admin | Lista matrículas (aceita `?turma_id=` e `?aluno_id=`) |
| POST | `/api/matriculas` | Admin | Matricula aluno em turma validando vagas (`201`) |
| PATCH | `/api/matriculas/:id` | Admin | Altera status (`ativa`, `concluida`, `cancelada`) |
| DELETE | `/api/matriculas/:id` | Admin | Remove uma matrícula |
| GET | `/api/me` | Autenticado | Dados e matrículas do usuário logado |
| PUT | `/api/me` | Autenticado | Atualiza nome e e-mail do aluno logado |
| GET | `/api/me/turmas-disponiveis` | Autenticado | Lista turmas disponíveis para matrícula |
| POST | `/api/me/matriculas` | Autenticado | Matrícula do próprio aluno (`201`) |
| DELETE | `/api/me/matriculas/:id` | Autenticado | Cancela uma matrícula do próprio aluno |

---

## Padrões de Projeto aplicados

- **Repository Pattern (`src/repositories/`):** isola as consultas SQL (Cloudflare D1) das rotas HTTP, separando a camada de controle (`src/routes/`) da camada de acesso a dados (`CursoRepository`, `TurmaRepository`, `AlunoRepository`, `MatriculaRepository`).
- **Chain of Responsibility (`src/middleware/auth.ts`):** cadeia de middlewares (`loadSession` → `requireAuth` → `requireAdmin`) que valida a sessão e permissões antes de repassar a requisição ao handler da rota.
- **Facade / Service Pattern (`frontend/src/services/api.ts`):** `apiService` encapsula toda a comunicação HTTP via `fetch`, tratamento de erros (`ApiError`) e envio de credenciais em uma interface única para os componentes React.
