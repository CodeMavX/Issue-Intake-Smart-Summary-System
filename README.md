# Issue Intake and Smart Summary System

Laravel REST API plus a React (Vite + TypeScript) UI for submitting issues, filtering the queue, and storing LLM or rule-based summaries with escalation hints.

## Prerequisites

- PHP 8.3+ with extensions: `openssl`, `mbstring`, `pdo_sqlite`, `curl`, `fileinfo`
- [Composer](https://getcomposer.org/) (or use the included workflow with `composer.phar`)
- Node.js 20+ (see `frontend/package.json` engines via Vite)

## Backend setup

```bash
cd backend
cp .env.example .env
php artisan key:generate
touch database/database.sqlite   # Linux/macOS; on Windows create an empty database/database.sqlite file
php artisan migrate --seed
php artisan serve
```

The API listens on `http://127.0.0.1:8000`. JSON routes are under `/api/issues`.

Optional: set `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`, `OPENAI_BASE_URL`) in `backend/.env` for OpenAI summaries. If the key is missing or the request fails, the app uses deterministic rule-based summaries and next actions.

## Frontend setup

Development uses a Vite dev server and proxies `/api` to the Laravel app.

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open the URL Vite prints (usually `http://127.0.0.1:5173`). Run the backend on port 8000 at the same time.

For a production build where the API lives on another origin, set `VITE_API_BASE_URL` in `frontend/.env` to the API root (e.g. `https://api.example.com`).

```bash
npm run build
```

Static files are emitted to `frontend/dist`.

## API overview

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/issues` | Paginated list (10 per page); query: `status`, `category`, `priority`, `page` |
| POST | `/api/issues` | Create (body: title, description, priority, category, status) |
| GET | `/api/issues/{id}` | Single issue |
| PATCH | `/api/issues/{id}` | Partial update |
| DELETE | `/api/issues/{id}` | Delete issue |

Validation errors return HTTP 422 with Laravel’s standard JSON error format.

## Architecture and decisions

- **SQLite** for local development: zero setup, sufficient for the assessment; PostgreSQL or MySQL fit production relational filtering and reporting.
- **Laravel** handles routing, validation (`FormRequest`), Eloquent, and a thin `IssueController` delegating to `IssueSummaryService` and `EscalationEvaluator`.
- **Summaries**: `IssueSummaryService` tries the OpenAI Chat Completions API when configured; otherwise it fills summary and next action from priority/category/title/description rules.
- **Escalation**: Issues are marked `is_escalated` when they are not closed or resolved and any of: priority is critical; or priority is high and the ticket is older than 48 hours; or the ticket is older than seven days.

## Sample data

`php artisan migrate --seed` loads a few representative issues (run from `backend/`).

## What I would improve with more time

- Authentication (e.g. Laravel Sanctum) and user-owned issues.
- Queue jobs for LLM calls with retries and rate limiting.
- PHPUnit/Pest API tests and basic frontend tests.
- Optimistic updates on save and optional `per_page` query cap on the API.
