# Animal Nutrition Tracker — on-prem

Self-hosted version of the app: Express API + PostgreSQL, with the Vue frontend served by the same Express server. Everything runs in Docker.

## Development (hot reload)

```sh
docker compose -f docker-compose.dev.yml up      # or: npm run dev
```

- Frontend (Vite + HMR): http://localhost:5173 (proxies `/api` to the backend)
- API (`tsx watch`): http://localhost:3001/api
- Postgres: `localhost:5432` (user/db `nutrition`, password `dev`)
- Login: `jakub` / `devpass`

Sources are bind-mounted; dependencies live in named volumes, so the first start installs them and later starts are fast.

## Production (LAN)

```sh
cp .env.example .env      # set POSTGRES_PASSWORD, AUTH_SECRET, AUTH_USERS
docker compose up --build -d
```

Open `http://<host-ip>:8080` from any device on your network. A multi-stage build produces one small image: the minified frontend (with gzip compression and immutable asset caching) is served by the API server on the same origin. Data lives in the `db-data` volume.

Note: the PWA service worker only registers over HTTPS or `localhost`, so on plain-HTTP LAN access the app works but isn't installable.

## Users

Users are stored in Postgres (scrypt-hashed). `AUTH_USERS` (`email:password,...`) is upserted on every start; change a password by editing it and restarting.

## API

All under `/api`, bearer-token protected except `/api/auth/*` and `/api/health`: `POST /auth/login`, `POST /auth/refresh`, `GET /entries`, `GET /summary`, `GET /labels`, `POST /entries/:role`, `PATCH|DELETE /entries/:role/:id`.

## Data model

`entries` (id, role `prepared|consumed`, type `FOOD|DRINK|SNACK`, description, netto/gross weight, piece count, `logged_at timestamptz`, optional `day date`) and `users`. The schema is created idempotently on startup (`backend/src/db.ts`).

## Tests

```sh
npm install && npm test
```
