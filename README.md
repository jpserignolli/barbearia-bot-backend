# barbearia-bot-backend

Backend em NestJS com Prisma, PostgreSQL e Redis para automação de atendimento e agendamento de serviços de barbearia, com integração de IA (Gemini) para fluxo conversacional.

## Stack
- NestJS 11 (TypeScript)
- Prisma ORM
- PostgreSQL
- Redis (ioredis)
- Zod, Luxon

## Pré-requisitos
- Node.js 18+ e npm
- Docker (recomendado) ou PostgreSQL e Redis instalados localmente

## Configuração de ambiente (.env)
Crie o arquivo `.env` na pasta `barbearia-bot-backend` com os valores abaixo (ajuste conforme seu ambiente):

```
PORT=3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/barbearia_bot?schema=public
REDIS_URL=redis://localhost:6379

GEMINI_API_KEY=SUA_CHAVE_GEMINI
GEMINI_MODEL=gemini-2.5-flash

TIMEZONE=America/Sao_Paulo
BUSINESS_HOURS=Mon-Fri 09:00-18:00;Sat 09:00-13:00
DEFAULT_SLOT_MINUTES=30
```

- `GEMINI_MODEL` é opcional; o padrão é `gemini-2.5-flash`.
- `TIMEZONE` controla o fuso para cálculo de disponibilidade e formatação.

## Subindo dependências com Docker (recomendado)

PostgreSQL:
```bash
sudo docker start barbearia-postgres || sudo docker run --name barbearia-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_USER=postgres -e POSTGRES_DB=barbearia_bot -p 5432:5432 -v barbearia_pgdata:/var/lib/postgresql/data -d postgres:16
```

Redis:
```bash
sudo docker start barbearia-redis || sudo docker run --name barbearia-redis -p 6379:6379 -d redis:7
```

## Instalação e migrações
```bash
npm install
npx prisma generate
npx prisma migrate dev --name init --skip-seed
```

## Executando o projeto

Desenvolvimento (watch mode):
```bash
npm run start:dev
```

Desenvolvimento (sem watch):
```bash
npm run start
```

Produção:
```bash
npm run build
npm run start:prod
```

A API fica disponível em `http://localhost:${PORT}` (padrão `3000`).

- Rota raiz (saúde do servidor):
```bash
curl -i http://localhost:3000/
```
Resposta esperada: `Hello World!`

## Endpoints principais

### Gemini (conversas e agendamentos assistidos por IA)
- Enviar mensagem do usuário e receber resposta do modelo:
```bash
curl -s -X POST http://localhost:3000/gemini/message \
  -H "Content-Type: application/json" \
  -d '{"userId":"USER_123","text":"Quero cortar o cabelo sábado de manhã"}'
```
Resposta:
```json
{ "reply": "..." }
```

- Consultar histórico de conversa por `userId`:
```bash
curl -s http://localhost:3000/gemini/history/USER_123
```
Resposta:
```json
{ "history": [ ... ] }
```

- Resetar histórico de conversa por `userId`:
```bash
curl -s -X DELETE http://localhost:3000/gemini/history/USER_123
```
Resposta:
```json
{ "ok": true }
```

Observações:
- O modelo pode invocar ferramentas internas para:
  - `check_availability` (consultar horários por data e serviço).
  - `book_appointment` (efetivar agendamento).
- A orquestração usa `@google/generative-ai` com `systemInstruction` e function-calling.

## Como a disponibilidade e os agendamentos funcionam (resumo)

- Disponibilidade (`AvailabilityService`):
  - Calculada por dia com base em `TIMEZONE`, `BUSINESS_HOURS` e `DEFAULT_SLOT_MINUTES`.
  - Geração de slots ao longo do dia (cursor inicia em 08:00) e filtragem pelos horários de funcionamento definidos em `BUSINESS_HOURS`.
  - Slots ocupados são removidos com base nos agendamentos existentes no dia.

- Agendamento (`AppointmentsService`):
  - Cria/atualiza cliente por `phone` e agenda com duração padrão `DEFAULT_SLOT_MINUTES`.
  - Constraint de unicidade: não permite dois agendamentos com o mesmo `datetime + service`.
  - Em caso de conflito, retorna `{ ok: false, error: "Já existe um agendamento neste horário." }`.

- Modelos (Prisma):
  - `Appointment` e `Customer` com enum `ServiceType` (`HAIRCUT`, `BEARD`, `COMBO`).
  - Índice por `datetime` e `@@unique([datetime, service])` para evitar colisão por serviço/horário.

## Configurações globais
- `ValidationPipe` habilitado com `whitelist` e `transform` (valida DTOs e remove campos extras).
- CORS habilitado.

## Scripts úteis
- `npm run start:dev`: desenvolvimento com reload
- `npm run start`: desenvolvimento sem reload
- `npm run start:prod`: após build, executa `dist/main.js`
- `npm run build`: compila TypeScript
- `npm run lint`: lint com ESLint
- `npm run test`: testes unitários
- `npm run test:e2e`: testes end-to-end
- `npm run test:cov`: cobertura

## Dicas e troubleshooting
- Conflito de porta 5432/6379: altere a porta no `docker run` e ajuste `DATABASE_URL`/`REDIS_URL`.
- Erro P1000 (Prisma credenciais): valide `DATABASE_URL`, se o container está ativo e as credenciais do Postgres.
- Reset do banco em desenvolvimento:
```bash
npx prisma migrate reset
```
- Conferir que o Postgres está no ar:
```bash
sudo docker ps --filter name=barbearia-postgres
```
- Acessar o banco:
```bash
sudo docker exec -it barbearia-postgres psql -U postgres -d barbearia_bot
```

## Estrutura (alto nível)
- `src/app.module.ts`: módulo raiz (`ConfigModule`, `PrismaModule`, `RedisModule`, `SchedulingModule`, `GeminiModule`)
- `src/main.ts`: bootstrap (ValidationPipe + CORS)
- `src/common`: `RedisModule` e `RedisService`
- `src/prisma`: `PrismaModule` e `PrismaService`
- `src/scheduling`: `AvailabilityService` e `AppointmentsService`
- `src/gemini`: `GeminiController`, `GeminiService`, `GeminiModule`
- `prisma/schema.prisma`: modelos e datasource (PostgreSQL)

## Licença
MIT
