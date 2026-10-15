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

Open `https://<SITE_ADDRESS>` (e.g. `https://192.168.0.54`) from any device on your network; port 80 redirects to HTTPS. A Caddy proxy terminates TLS and forwards to the app container, which serves the API and the minified frontend (gzip, immutable asset caching) on the same origin. Data lives in the `db-data` volume. Open ports 80 and 443 on the host firewall.

### Trusting the certificate

Caddy signs the certificate with its own local CA (`tls internal`), so devices show a warning until they trust that CA. Export it once:

```sh
npm run prod:root-cert    # writes ./caddy-root.crt
```

Install `caddy-root.crt` as a trusted root on each device (iOS: open the file, install the profile, then enable it under Settings > General > About > Certificate Trust Settings; Android: Settings > Security > Install a certificate > CA certificate; macOS: Keychain Access > System > set "Always Trust"). After that the PWA service worker registers and the app is installable. The CA lives in the `./caddy-data` folder (a bind mount, so `docker compose down -v` does not delete it); keep and back up that folder, and never commit it, to avoid re-trusting every device.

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
