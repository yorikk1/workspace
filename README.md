# Gestão de Cursos — API REST com GitHub OAuth 2.0

API REST para gerenciamento acadêmico de **cursos**, **turmas**, **alunos** e **matrículas**, desenvolvida com **TypeScript**, **Hono**, **Cloudflare Workers** e **Cloudflare D1 (SQLite)**, com autenticação via **GitHub OAuth 2.0**.

## Tecnologias utilizadas

- **TypeScript:** tipagem estática em toda a aplicação.
- **Hono:** roteamento da API REST e middlewares de autenticação/autorização.
- **Cloudflare Workers:** ambiente de execução serverless.
- **Cloudflare D1 (SQLite):** banco de dados relacional com migrações SQL.
- **GitHub OAuth 2.0 + Web Crypto API:** login OAuth e sessão por cookie assinado (HMAC-SHA256).

## Estrutura atual do projeto

```text
migrations/
  0001_schema.sql        # Criação das tabelas relacionais e índices
  0002_seed.sql          # Dados iniciais de exemplo

src/
  index.ts               # Ponto de entrada do Worker
  app.ts                 # Registro das rotas e tratamento global de erros
  types.ts               # Tipos das entidades e do ambiente
  lib/
    session.ts           # Assinatura e verificação do cookie de sessão (HMAC-SHA256)
    validation.ts        # Validação de IDs, campos e payloads JSON
  middleware/
    auth.ts              # loadSession, requireAuth e requireAdmin (RBAC)
  routes/
    auth.ts              # Fluxo GitHub OAuth 2.0 e logout
    cursos.ts            # CRUD REST /api/cursos
    turmas.ts            # CRUD REST /api/turmas
```

## Modelagem do banco de dados (D1 / SQLite)

- **`usuarios`**: contas autenticadas via GitHub OAuth (`papel`: `admin` ou `aluno`).
- **`cursos`**: catálogo de cursos (`nome`, `descricao`, `carga_horaria`).
- **`turmas`**: turmas vinculadas a um curso (`curso_id`, `codigo`, `nome`, `professor`, `periodo`, `vagas`).
- **`alunos`**: cadastro de alunos (`nome`, `email`, `matricula`, `usuario_id`, `github_login`).
- **`matriculas`**: relacionamento **N:N** entre `alunos` e `turmas` com controle de unicidade e `status` (`ativa`, `concluida`, `cancelada`).

## Como executar localmente

### 1. Instalar dependências

```bash
npm install
```

### 2. Configurar variáveis de ambiente

Crie o arquivo `.dev.vars` na raiz do projeto:

```ini
GITHUB_CLIENT_ID="seu_client_id"
GITHUB_CLIENT_SECRET="seu_client_secret"
GITHUB_CALLBACK_URL="http://127.0.0.1:8787/auth/github/callback"

# Opcionais:
# SESSION_SECRET="chave-aleatoria-para-assinar-sessoes"
# ADMIN_GITHUB_LOGINS="seu-usuario-github"
```

> Caso `ADMIN_GITHUB_LOGINS` não seja informado, o primeiro usuário a realizar login pelo GitHub recebe o perfil `admin` automaticamente.

### 3. Aplicar migrações do banco D1 local

```bash
npm run db:migrate
```

### 4. Iniciar a aplicação

```bash
npm run dev
```

Acesse `http://127.0.0.1:8787` para autenticar com o GitHub.

## Endpoints implementados

| Método | Endpoint | Permissão | Descrição |
|---|---|---|---|
| GET | `/` | Público | Página inicial com login e resumo da sessão |
| GET | `/auth/github` | Público | Inicia o fluxo OAuth 2.0 com o GitHub |
| GET | `/auth/github/callback` | Público | Valida `state`, cria/atualiza usuário e inicia a sessão |
| GET / POST | `/auth/logout` | Autenticado | Encerra a sessão |
| GET | `/api` | Público | Índice de endpoints disponíveis |
| GET | `/api/cursos` | Autenticado | Lista cursos com quantidade de turmas |
| GET | `/api/cursos/:id` | Autenticado | Detalhes de um curso e suas turmas |
| POST | `/api/cursos` | Admin | Cria um novo curso (`201`) |
| PUT | `/api/cursos/:id` | Admin | Atualiza um curso |
| DELETE | `/api/cursos/:id` | Admin | Remove um curso |
| GET | `/api/turmas` | Autenticado | Lista turmas (aceita `?curso_id=`) |
| GET | `/api/turmas/:id` | Autenticado | Detalhes de uma turma |
| POST | `/api/turmas` | Admin | Cria uma turma vinculada a um curso (`201`) |
| PUT | `/api/turmas/:id` | Admin | Atualiza turma (impede vagas menores que ocupação ativa) |
| DELETE | `/api/turmas/:id` | Admin | Remove uma turma |

## Próximas etapas

- [ ] Implementar endpoints REST de alunos (`/api/alunos`) e matrículas (`/api/matriculas`).
- [ ] Adicionar interfaces web de Administrador e Aluno consumindo a API REST (extra).
