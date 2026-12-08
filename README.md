# Household Financial Safety Net Agent — RASSA

> Hackathon 2026 — Yes Sir AI Agency · Coworky

RASSA is an AI-powered household financial planning assistant designed to help
individuals understand their financial situation, anticipate cash-flow problems,
and make safer financial decisions.

Instead of simply tracking expenses, RASSA analyzes income, expenses, savings,
debts, and upcoming financial obligations to identify potential risks and
provide actionable recommendations.

**Stack:** Angular (frontend) · Node.js + Express (backend) · SQLite
(persistence) · OpenRouter (LLM access).

---

## Architecture

```
Browser (Angular, http://localhost:4200)
        │  POST /api/chat  +  Authorization: Bearer <JWT>
        ▼
nginx (port 80, published on 4200)  ──/api, /health──▶  Node.js / Express (internal, :3000)
                                                          │
                                                          ├── /api/auth        → register / login (JWT)
                                                          ├── ChatOrchestrator → intent detection + pipeline
                                                          │      └── FinancialAssistantAgent
                                                          │            ├── OnboardingService  → conversational profile building
                                                          │            ├── Financial Engine   → deterministic calculations
                                                          │            ├── EvaluationService  → risk / health rules
                                                          │            └── OpenRouter LLM     → free-form conversation only
                                                          └── SQLite           → users, profiles, plan, conversations
```

**Key rule:** the LLM never calculates financial results. It only explains the
deterministic results produced by the Financial Engine.

---

## Run the project

### Docker — one command

```bash
docker compose up -d
```

Then open **http://localhost:4200**.

Compose builds and starts both services automatically:

| Service | Role | Access |
|---|---|---|
| `frontend` | Angular production build served by nginx | <http://localhost:4200> |
| `backend` | Node.js / Express API + SQLite | internal (`backend:3000`), proxied at `/api` |

nginx forwards `/api` and `/health` to the backend, so the browser only talks to
port **4200** (no CORS and no hardcoded host). The database lives in the
`rassa-data` Docker volume, so it survives `docker compose down`.

```bash
docker compose logs -f          # follow logs
docker compose down             # stop
docker compose down -v          # stop and delete the database volume
docker compose up -d --build    # rebuild after changing source code
```

### Environment (`/.env`)

Every runtime setting — port, database path, LLM model, JWT secret, salt rounds
— lives in the project-root `.env`. It is passed to the backend container as a
whole through `env_file`; nothing is hard-coded in `docker-compose.yml`, in the
Dockerfiles or in the source code.

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `production` | `production` disables the dev database reset |
| `PORT` | `3000` | HTTP port inside the container |
| `DATABASE_PATH` / `DATABASE_URL` | `/app/data/rassa.sqlite` | SQLite file (volume) |
| `JWT_SECRET` | — | JWT signing secret |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `BCRYPT_SALT_ROUNDS` | `10` | Password hashing |
| `OPENROUTER_API_KEY` | — | LLM access (chat only) |
| `OPENROUTER_BASE_URL` | `https://openrouter.ai/api/v1` | LLM endpoint |
| `LLM_MODEL` / `OPENROUTER_MODEL` | `qwen/qwen4-35b-a3b` | LLM model |
| `CURRENCY` | `TND` | Display / engine currency |
| `HORIZON_DAYS` | `90` | Planning horizon |
| `BASE_UNIT` | `millimes` | Smallest money unit |

If you start from a fresh clone, `.env` is already committed. To recreate it:

```bash
cp .env.example .env   # then fill in OPENROUTER_API_KEY and JWT_SECRET
```

### Local development (without Docker)

Backend:

```powershell
cd Backend
npm install
# Backend/.env already contains the local defaults; see Backend/.env.example
npm run dev          # http://localhost:3000
```

Optional demo account (fresh database):

```powershell
cd Backend
npx ts-node seed.ts
# demo@rassa.tn / demo1234
```

Frontend:

```powershell
cd Frontend
npm install
npx ng serve         # http://localhost:4200
```

The dev server proxies `/api` to `http://localhost:3000` through
`proxy.conf.json`, so the same relative API paths work locally and in Docker.

---

## User journey

1. **Welcome screen** — "Your financial clarity starts here." with three personas:
   - Young Single Employee
   - Couple with Two Kids
   - Retired Father
2. **Sign up / Log in** — JWT token stored in `localStorage`.
3. **Conversational onboarding** — RASSA asks, one at a time:
   - profile type → monthly salary → salary payment day → rent → loans → savings
   - Every answer is sent to the backend and saved in SQLite.
4. **Dashboard** — current balance, monthly income, monthly expenses, net
   cash-flow, health status, lowest balance ("Point Bas"), first red day,
   survival weeks, emergency-fund target, alerts, and a **90-day cash-flow
   calendar**.
5. **Chat** — ask naturally:
   - "Can I buy a phone for 1500 TND?" → **YES / NO / YES IF** decision with condition.
   - "I spent 80 TND on groceries." → expense saved, plan recalculated.
   - "I received 300 TND bonus." → income saved, forecast updated.
6. **Return later** — profile, plan, and chat history remain available (per user).

---

## API

All endpoints except `/api/auth/*` require `Authorization: Bearer <accessToken>`.

### `POST /api/auth/register` / `POST /api/auth/login`

```json
{ "email": "user@rassa.tn", "password": "..." }
```

→ `{ "success": true, "user": { ... }, "accessToken": "..." }`

### `POST /api/chat`

```json
{
  "message": "Can I buy a phone for 1500 TND?",
  "intent": "AFFORDABILITY",
  "locale": "en"
}
```

The `userId` is taken from the JWT, never from the body. If `intent` is omitted
or `CHAT`, the backend detects it from the message.

Supported intents: `CHAT`, `ONBOARDING`, `GET_DASHBOARD`, `AFFORDABILITY` /
`AFFORDABILITY_CHECK`, `SAFETY_CUSHION`, `STRESS_TEST`, `LOG_EXPENSE`,
`LOG_INCOME`.

### Verify in DevTools (F12 → Network)

| Property | Expected value |
|---|---|
| Request method | `POST` |
| Request URL | `http://localhost:4200/api/chat` (same origin) |
| Authorization | `Bearer <JWT>` |
| Status | `200 OK` |
| Response | Structured JSON (`response`, `data`, `evaluation`) |

Common errors: `401` (missing/invalid JWT), `404` (bad route), `500` (backend
error), `429` (LLM rate limit).

---

## Model

RASSA uses an LLM accessed through **OpenRouter** as its natural-language
intelligence layer.

The model is responsible for understanding user messages, extracting financial
information, identifying user intentions, and generating clear financial
explanations and recommendations.

The system is designed around two specialized AI agents:

- **Financial Assistant Agent:** Handles conversations, extracts financial
  information, identifies user intents, requests missing information, and
  formulates personalized recommendations.
- **Financial Evaluation Agent:** Reviews financial situations and evaluates
  whether proposed recommendations are consistent with the system's financial
  rules and calculated results.

The model does not independently calculate financial indicators. All critical
financial calculations are performed by deterministic backend services to ensure
consistency and reduce the risk of fabricated financial results.

## Agent design

RASSA follows a multi-agent architecture coordinated by a central **Chat
Orchestrator**.

### 1. User interaction and data collection

The user interacts with RASSA through a conversational interface.

During onboarding, the assistant progressively collects relevant household
financial information, including:

- Employment and professional status.
- Monthly income and payment dates.
- Current bank balance and available savings.
- Fixed and variable expenses.
- Debt and loan repayments.
- Upcoming expenses and financial obligations.
- Personal financial goals.

Information is extracted from natural-language messages and stored in the SQLite
database. When information is incomplete or ambiguous, the assistant asks
targeted clarification questions rather than inventing missing values.

### 2. Chat Orchestrator

The `ChatOrchestrator` coordinates the complete processing workflow:

1. Receives the user's message.
2. Loads the user's financial profile and conversation context.
3. Calls the Financial Assistant Agent to understand the message and extract
   relevant information.
4. Validates extracted information and processes authorized tool calls.
5. Saves new information and resolves pending clarifications.
6. Retrieves the updated financial profile.
7. Executes deterministic financial calculations.
8. Uses the Financial Evaluation Agent to review the calculated results.
9. Generates a contextual response and recommendations.
10. Persists the conversation and relevant financial results.

### 3. Deterministic Financial Engine

The financial engine transforms the collected information into measurable
financial indicators.

Its responsibilities include:

- **Cash-flow analysis:** Evaluates projected income, expenses, and available
  balance over time.
- **Financial safety cushion:** Estimates how long the household can cover
  essential expenses using available savings.
- **Purchase affordability:** Evaluates whether a planned purchase is
  affordable.
- **Debt analysis:** Calculates debt-related financial ratios.
- **Stress testing:** Simulates potential financial difficulties and evaluates
  their impact.

Key planning indicators include:

- **Jour Rouge:** The first projected date when available funds may become
  insufficient to cover essential obligations due before the next confirmed
  income.
- **Point Bas:** The lowest projected balance within the forecast period.
- **Survival Weeks:** The estimated number of weeks available savings can cover
  essential weekly expenses.
- **Emergency Fund Target:** A suggested emergency reserve based on essential
  monthly expenses.

The default planning horizon is 90 days.

### 4. AI evaluation and recommendations

After the deterministic calculations, the evaluation agent reviews the financial
situation and helps identify potential risks.

The assistant then communicates the results in understandable language and
suggests practical actions, such as:

- Reducing or postponing non-essential expenses.
- Preparing for upcoming financial obligations.
- Adjusting spending before a potential cash shortage.
- Building an emergency fund.
- Evaluating purchases before committing to them.

### 5. Data persistence

RASSA uses SQLite to store financial and conversational information.

The database maintains information such as:

- User profiles and financial settings.
- Income sources and recurring expenses.
- Debts, savings, and financial goals.
- Upcoming financial events and transactions.
- Financial plans and evaluations.
- Conversation sessions and messages.
- Assumptions and pending clarifications.

This allows RASSA to maintain context between conversations and progressively
improve its understanding of the user's financial situation.

---

## Testing

```bash
cd Backend
npx jest            # 33 regression tests around the deterministic engine
npx tsc --noEmit    # type check
```

Manual checklist:

- [ ] Open RASSA → welcome screen appears
- [ ] Select a profile → correct profile is selected
- [ ] Complete conversational onboarding → info collected and persisted
- [ ] Refresh browser → saved information remains
- [ ] Open Dashboard → indicators and 90-day calendar appear
- [ ] Add an expense → cash flow recalculated
- [ ] Add income → forecast updated
- [ ] Ask about a purchase → YES / NO / YES IF decision appears
- [ ] Log in as another user → data is isolated

---

## Assumptions

RASSA relies on the following assumptions to provide financial projections:

1. **User-provided information:** Financial calculations depend on the accuracy
   and completeness of the information supplied by the user.
2. **Currency:** The MVP uses TND (Tunisian Dinar) as its primary currency.
3. **Forecast horizon:** The default financial planning horizon is 90 days.
4. **Income reliability:** Only confirmed or explicitly identified income should
   be treated as guaranteed. Estimated income must be clearly distinguished.
5. **Recurring transactions:** Monthly income and expenses are projected
   according to their recorded frequency and payment dates.
6. **Available balance:** The current available balance represents the funds
   accessible to the user. Savings must not be counted twice if they are already
   included in this balance.
7. **Missing information:** If an amount, date, frequency, or other essential
   detail is unknown, the system should request clarification or clearly label
   the resulting projection as estimated.
8. **Financial goals:** Goals without a target amount or deadline remain
   incomplete until the user provides the missing information.
9. **Financial projections:** Forecasts are simulations based on recorded
   information, not guarantees of future financial outcomes.
10. **Household profiles:** The system is designed to support different household
    situations, including a single employee, a couple with children, and a
    retired individual.

## Limits

RASSA is a financial planning and decision-support assistant, not a bank,
investment advisor, or professional financial institution.

Its current limitations include:

- **Data dependency:** Inaccurate, incomplete, or outdated user information can
  affect financial projections.
- **Uncertain future events:** Unexpected expenses, delayed salaries,
  emergencies, and changes in income cannot be predicted with certainty. The
  salary-delay scenario is not supported yet.
- **Limited integrations:** The MVP primarily relies on information entered
  through the application rather than automatic synchronization with bank
  accounts.
- **Currency limitations:** Multi-currency financial management is not currently
  part of the MVP.
- **Forecast uncertainty:** Long-term projections become less reliable when
  based on estimated income or expenses.
- **LLM limitations:** The AI model may misunderstand ambiguous messages or
  extract incorrect information. Validation and deterministic calculations are
  used to reduce this risk.
- **Expense logging:** Logging an expense updates the projection but does not
  decrement the stored current balance.
- **Financial goals:** Goals cannot yet be edited (target amount / deadline).
- **No financial transactions:** RASSA does not directly transfer money,
  execute payments, or access users' bank accounts.
- **Security considerations:** Production deployment requires robust
  authentication, authorization, secure secret management, database protection,
  and strict isolation of each user's financial data.

RASSA should be used to support financial awareness and planning. Its
recommendations should always be reviewed by the user before making financial
decisions.

---

## Demo video
https://drive.google.com/file/d/1UjwfaZjA6F-q95FPZnPBb_ymIzau-L42/view?usp=sharing
<!-- Link (unlisted YouTube or Google Drive), 3 minutes maximum. -->
