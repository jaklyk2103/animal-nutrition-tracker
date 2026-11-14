# Animal Nutrition Tracker — on-prem

Self-hosted version of the app: Express API + PostgreSQL, with the Vue frontend served by the same Express server. Everything runs in Docker.

## Development (hot reload)

```sh
docker compose -f docker-compose.dev.yml up      # or: npm run dev
```

- Frontend (Vite + HMR): http://localhost:5173 (proxies `/api` to the backend)
- API (`tsx watch`): http://localhost:3001/api
- Postgres: `localhost:5432` (user/db `nutrition`, password `dev`)
- Keycloak (login): http://localhost:8180, admin console login `admin` / `admin`. The imported realm has the user `jakub` / `devpass`.

Sources are bind-mounted; dependencies live in named volumes, so the first start installs them and later starts are fast.

## Production

```sh
cp .env.example .env      # set POSTGRES_PASSWORD, the Keycloak admin and the two public URLs
docker compose up --build -d
```

The app container serves the API and the minified frontend (gzip, immutable asset caching) on the same origin and exposes port 3000 only on the shared `smart-home-services` Docker network under the alias `nutrition-tracker-app`. HTTPS is terminated by the shared reverse proxy in `smart-home/reverse-proxy`, which publishes the app at `https://animal-nutritracker.<domain>` through a Cloudflare Tunnel. Start that proxy first so the network exists. Data lives in the `db-data` volume.

## Users and login

Login is handled by a Keycloak instance (realm `animal-nutrition-tracker`, public client `animal-nutrition-tracker-frontend`, authorization code flow with PKCE) that stores its data in a `keycloak` database in the same Postgres. The `keycloak` container joins the shared network under the alias `nutrition-tracker-keycloak` and is published at `AUTH_PUBLIC_URL` (`https://animal-nutritracker-auth.<domain>`); the app is `APP_PUBLIC_URL` (`https://animal-nutritracker.<domain>`). `AUTH_PUBLIC_URL` is baked into the frontend at build time, so rebuild after changing it. The realm has brute-force protection on.

Calorie and water totals use `KCAL_PER_100G_DRY`, `KCAL_PER_100G_WET`, `WATER_PERCENT_DRY` and `WATER_PERCENT_WET` from `.env`. They are baked into the frontend at build time, so rebuild after changing them.

The backend accepts only Keycloak access tokens: it checks the signature against the realm's keys, the issuer and that the token was issued to the frontend client.

The realm file is imported on the first start only, and it has no users. Create one (the bootstrap admin comes from `.env`):

```sh
docker compose exec keycloak sh -c '
  K=/opt/keycloak/bin/kcadm.sh
  $K config credentials --server http://localhost:8080 --realm master --user "$KC_BOOTSTRAP_ADMIN_USERNAME" --password "$KC_BOOTSTRAP_ADMIN_PASSWORD"
  $K create users -r animal-nutrition-tracker -s username=<name> -s enabled=true
  $K set-password -r animal-nutrition-tracker --username <name> --new-password <password>'
```

The `keycloak` database is created by `postgres/init/`, which only runs when the Postgres volume is first created. On an installation that already had data, create it once: `docker compose exec db psql -U nutrition -c 'CREATE DATABASE keycloak'`. To change the public URLs of an existing installation, also update the client's redirect URIs and web origins in the Keycloak admin console, because the realm is not imported again.

## API

All under `/api`, bearer-token protected (a Keycloak access token) except `/api/health`: `GET /entries`, `GET /summary`, `GET /labels`, `POST /entries/:role`, `PATCH|DELETE /entries/:role/:id`.

## Data model

`entries` (id, role `prepared|consumed`, type `FOOD|DRINK|SNACK`, description, netto/gross weight, piece count, `logged_at timestamptz`, optional `day date`) The schema is created idempotently on startup (`backend/src/db.ts`).

## Tests

```sh
npm install && npm test
```

## Syncing data from the AWS version

`npm run sync-from-aws` copies entries logged in the AWS version into this database. It needs an active `aws login` session (read-only access to the CloudFormation stack and the data bucket in `eu-west-1`; override with `AWS_REGION` and `AWS_STACK`). Each run writes a database backup to `backups/` first, then adds only the entries that are missing here. Entries edited or deleted on AWS are not carried across, and re-running is safe.
