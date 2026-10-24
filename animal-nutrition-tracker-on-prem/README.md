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

## Production

```sh
cp .env.example .env      # set POSTGRES_PASSWORD, AUTH_SECRET, AUTH_USERS
docker compose up --build -d
```

The app container serves the API and the minified frontend (gzip, immutable asset caching) on the same origin and exposes port 3000 only on the shared `smart-home-services` Docker network under the alias `nutrition-tracker-app`. HTTPS is terminated by the shared reverse proxy in `smart-home/reverse-proxy`, which publishes the app at `https://<machine>.<tailnet>.ts.net:8445` using a Tailscale certificate. Start that proxy first so the network exists. Data lives in the `db-data` volume.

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
