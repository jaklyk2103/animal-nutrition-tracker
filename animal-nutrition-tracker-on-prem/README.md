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

People create their own accounts with the "Register" link on the login page (username, email, name, password). There is no email verification, because no mail server is configured, so an invitation sent to an address without an account can be seen and accepted by whoever registers that address first. Once a membership is linked to an account, it stays with that account.

The realm file is imported on the first start only, and it has no users. You can also create one from the command line (the bootstrap admin comes from `.env`):

```sh
docker compose exec keycloak sh -c '
  K=/opt/keycloak/bin/kcadm.sh
  $K config credentials --server http://localhost:8080 --realm master --user "$KC_BOOTSTRAP_ADMIN_USERNAME" --password "$KC_BOOTSTRAP_ADMIN_PASSWORD"
  $K create users -r animal-nutrition-tracker -s username=<name> -s enabled=true
  $K set-password -r animal-nutrition-tracker --username <name> --new-password <password>'
```

The `keycloak` database is created by `postgres/init/`, which only runs when the Postgres volume is first created. On an installation that already had data, create it once: `docker compose exec db psql -U nutrition -c 'CREATE DATABASE keycloak'`. To change the public URLs of an existing installation, also update the client's redirect URIs and web origins in the Keycloak admin console, because the realm is not imported again.

### Login page theme

The login and register pages use the `animal-nutritracker` Keycloak theme in `auth/theme/animal-nutritracker/login`: CSS on top of the built-in `keycloak.v2`, in English and Polish, light only like the app. The realm file turns it on for new installations. On an existing one, run this once inside the `keycloak` container after the `config credentials` line above:

```sh
$K update realms/animal-nutrition-tracker -s 'displayName=Animal NutriTracker' -s loginTheme=animal-nutritracker \
  -s internationalizationEnabled=true -s 'supportedLocales=["en","pl"]' -s defaultLocale=en \
  -s registrationAllowed=true
```

After editing the CSS, raise its `?v=` number in `theme.properties` (browsers and Cloudflare cache it for 30 days) and run `docker compose up -d --force-recreate keycloak`. A plain restart keeps Keycloak's gzipped copy of the old CSS.

## API

All under `/api`, bearer-token protected (a Keycloak access token) except `/api/health`: `GET /entries`, `GET /summary`, `GET /labels`, `POST /entries/:role`, `PATCH|DELETE /entries/:role/:id`.

## Data model

`entries` (id, role `prepared|consumed`, type `FOOD|DRINK|SNACK`, description, netto/gross weight, piece count, `logged_at timestamptz`, optional `day date`) The schema is created idempotently on startup (`backend/src/db.ts`).

Prepared food is logged by type, so the API receives the label from the form instead of from typing: `dry`, `wet`, or `mix <wet>/<water>/<dry>` in whole grams (for example `mix 50/40/30`). The frontend reads the type and the ratio from that label for totals and calories (`frontend/src/foodTypes.ts`). Labels typed before this existed keep working and are shown unchanged. The total weight with the bowl is stored as `gross_weight_grams`, and a food-only entry as `netto_weight_grams`.

## Tests

```sh
npm install && npm test
```

## Backups

The `backup` container copies both databases to a private, versioned S3 bucket that is defined as code in `infra/` (AWS CDK, stack `AnimalNutritionTrackerBackupStack`, `eu-west-1`).

- **When:** every `BACKUP_INTERVAL_MINUTES` (default 10) it dumps the `nutrition` database and uploads the dump only if the data changed since the last upload, so a new entry is in S3 within minutes and quiet days produce no uploads. The `keycloak` database changes on every login, so it is uploaded once a day.
- **Where:** `s3://<bucket>/postgres/nutrition/<timestamp>.sql.gz` and `.../postgres/keycloak/...`. Objects expire after 180 days (old versions after 30), see `infra/lib/backup-stack.ts`.
- **Safety:** the job runs as an IAM user that can only put objects under `postgres/`, so a leaked key cannot read, overwrite or delete backups. The container turns `unhealthy` in `docker compose ps` if no check succeeded for three intervals.

### Set up (once)

1. `aws login`, then `npm run infra:deploy` creates the bucket and the writer user (the account must be CDK-bootstrapped, which it already is if the AWS version was deployed there).
2. `sh scripts/create-backup-access-key.sh` creates an access key for the writer user and stores it in `.env` as `BACKUP_*` (the secret is never printed).
3. `docker compose up -d --build backup`.

`npm run backup-now` takes both dumps immediately. Rotate the key by running the script again and deleting the old key in the IAM console.

### Restore

With an `aws login` session that can read the bucket (the writer user cannot):

```sh
aws s3 ls s3://<bucket>/postgres/nutrition/ | tail
aws s3 cp s3://<bucket>/postgres/nutrition/<timestamp>.sql.gz - | gunzip \
  | docker compose exec -T db psql -v ON_ERROR_STOP=1 -U nutrition nutrition
```

The dump drops and recreates the tables, so it replaces the current contents. Restore `keycloak` the same way (stop the `keycloak` container first). The bucket name is in `.env` (`BACKUP_BUCKET`) and in the stack output `BackupBucketName`.
