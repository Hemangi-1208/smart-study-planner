# Smart Study Planner – Backend

FastAPI + PostgreSQL (SQLAlchemy 2, Alembic migrations, JWT auth).

## Project layout

```
app/
  main.py            FastAPI app, CORS, routers
  config.py          Settings loaded from .env
  database.py        SQLAlchemy engine, session, Base
  models/            Database tables (users, subjects, topics, tasks, study_sessions, commitments, notifications)
  schemas/           Pydantic request/response models
  services/          Progress calculations, timetable generator, notifications
  core/security.py   Password hashing (Argon2) + JWT tokens
  api/deps.py        Shared dependencies (DB session, current user)
  api/routes/        Endpoints
alembic/             Database migrations
tests/               Pytest tests (use the *_test database)
```

## 1. PostgreSQL

Either install it system-wide:

```bash
sudo apt install postgresql
sudo -u postgres psql -c "CREATE ROLE ssp_user LOGIN PASSWORD 'ssp_password';"
sudo -u postgres psql -c "CREATE DATABASE smart_study_planner OWNER ssp_user;"
sudo -u postgres psql -c "CREATE DATABASE smart_study_planner_test OWNER ssp_user;"
```

…or use the conda-based instance already set up on this machine (data in `~/.local/share/ssp-pgdata`):

```bash
~/miniconda3/envs/ssp-postgres/bin/pg_ctl -D ~/.local/share/ssp-pgdata -l ~/.local/share/ssp-pgdata/server.log -o "-p 5432 -k /tmp" start
# stop:  ~/miniconda3/envs/ssp-postgres/bin/pg_ctl -D ~/.local/share/ssp-pgdata stop
```

## 2. Python environment

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env        # then set SECRET_KEY (and DATABASE_URL if different)
.venv/bin/alembic upgrade head
```

## 3. Run

```bash
python run.py
```

(`run.py` starts uvicorn with auto-reload and switches to `.venv` by itself. Same as
`.venv/bin/uvicorn app.main:app --reload --port 8000`.)

- API docs: http://localhost:8000/docs
- The frontend dev server (`npm run dev`) proxies `/api` to port 8000.

## Dummy data

```bash
python seed.py
```

Creates a demo student (`demo@student.com` / `demo123`) with 4 subjects, 22 topics, 10 tasks,
weekly commitments, last week's study history and a generated timetable. Dates are relative to
today. Running it again replaces only the demo student; other accounts are not touched.

To add the same sample data to an account you signed up with:

```bash
python seed.py --email you@example.com
```

Existing data is kept; subjects and commitments you already have aren't added twice.

## Tests

```bash
.venv/bin/python -m pytest
```

## API

All endpoints except register/login need `Authorization: Bearer <token>`. Every user only sees their own data.
Study data uses camelCase JSON with string ids, matching the frontend types in `src/data/types.ts`.

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/register | `{full_name, email, password}` → token + user |
| POST | /api/auth/login | `{email, password}` → token + user |
| GET | /api/auth/me | Current user |
| PATCH | /api/auth/me | Update `{full_name?, email?, new_password?, current_password?}`. Email/password changes need `current_password` |
| DELETE | /api/auth/me | Delete account and all its data. Body `{password}` |
| GET / PUT | /api/profile | Name, email, study preferences, weekly availability |
| GET / POST | /api/subjects | List (with calculated `completionPercentage`) / create |
| PUT / DELETE | /api/subjects/{id} | Update / delete (also deletes its topics, tasks, sessions) |
| GET / POST, PUT / DELETE | /api/topics, /api/topics/{id} | Topics |
| GET / POST, PUT / DELETE | /api/tasks, /api/tasks/{id} | Tasks / assignments |
| GET / POST, PUT / DELETE | /api/commitments, /api/commitments/{id} | Weekly fixed commitments (classes, meals, sleep...) |
| GET | /api/sessions | All study sessions |
| POST | /api/sessions/generate | Regenerate the next 14 days of the timetable |
| PATCH / DELETE | /api/sessions/{id} | Change status/lock/time/topic of a session / delete it |
| GET | /api/exams | Upcoming exams (one per subject) with progress |
| GET | /api/notifications | Notifications (new ones are created from your data on each call) |
| POST | /api/notifications/{id}/read, /api/notifications/read-all | Mark read |
| DELETE | /api/notifications/{id} | Delete (hide) a notification |

## How things are calculated

- **Subject completion**: topic completion weighted by each topic's estimated hours.
- **Exams**: each subject's exam date. Revision/practice progress = share of that subject's
  Revision/Practice sessions marked completed.
- **Timetable** (`app/services/scheduler.py`): covers each topic's remaining hours before its exam,
  adds revision in the 3 days before each exam, schedules unfinished tasks before their due date and
  catch-up sessions for recently missed/postponed ones. It only uses free hours inside your weekly
  availability (minus commitments), fills each day up to your preferred study hours, and puts harder
  work in your high-energy period. Completed, missed, postponed and **locked** sessions are kept when
  regenerating.
- **Notifications** (`app/services/notifications.py`): today's plan, sessions starting within the hour,
  missed sessions, tasks due today/tomorrow, exams within 7 days, weekly review.

## Adding a new table

1. Add a model in `app/models/` and import it in `app/models/__init__.py`.
2. `.venv/bin/alembic revision --autogenerate -m "describe change"`
3. Review the generated file in `alembic/versions/`, then `.venv/bin/alembic upgrade head`.
