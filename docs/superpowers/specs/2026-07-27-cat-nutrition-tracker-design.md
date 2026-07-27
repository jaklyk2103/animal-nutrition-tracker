# Cat Nutrition Tracker — Design

## Purpose

A simple, single-user web app for logging what food and fluids are prepared/poured
for one cat, and how much the cat actually ate/drank. Runs entirely on AWS free
tier, with infrastructure defined in CDK for quick iteration.

## Scope and constraints

- Single user (the owner), no authentication, no concurrent-write handling.
- Single cat — no multi-animal/pet selector.
- Must work well on both mobile and desktop.
- Must stay within AWS's perpetually-free tiers (not the 12-month new-account
  tiers) so the running cost stays $0 indefinitely.
- No custom domain purchase.

## Architecture

```
Browser (mobile/desktop)
   │
   ▼
CloudFront (HTTPS, *.cloudfront.net — free, no domain needed)
   │
   ▼
S3 bucket "site" (static Vue build) — private, accessed only via CloudFront (OAC)

Browser
   │  fetch('/entries', ...), fetch('/summary')
   ▼
API Gateway (HTTP API, ANY /{proxy+})
   │
   ▼
Lambda (Node.js) — handler = serverless-http(expressApp)
   │
   ▼
Express app (routing, body parsing, error handling)
   │
   ▼
S3 bucket "data" (private) — single data.json file, read-modify-write
```

Two separate S3 buckets:
- **site bucket** — compiled Vue static assets, fronted by CloudFront (Origin
  Access Control, no public bucket access).
- **data bucket** — holds a single `data.json` file. Only the Lambda's IAM role
  can read/write it.

### Why these choices

- **S3 JSON store instead of DynamoDB/RDS**: DynamoDB's free-tier table is
  already committed elsewhere; RDS free tier expires after 12 months. A single
  JSON file in S3, mutated via Lambda read-modify-write, is sufficient at
  single-user scale and stays free forever.
- **CloudFront + S3 instead of a plain S3 website endpoint**: CloudFront's
  1 TB/month + 10M requests/month free tier is part of AWS's permanent Always
  Free tier (not a 12-month trial), and it provides a free HTTPS
  `*.cloudfront.net` URL with no domain purchase required.
- **API Gateway HTTP API + single Lambda running Express** (via `serverless-http`):
  keeps all routing/validation logic in one place using familiar Express
  middleware, with a single proxy integration in API Gateway rather than a
  route-per-Lambda-mapping setup.

## Data model

Stored as one JSON document in the data bucket (`data.json`), with four
independent entry streams:

```json
{
  "foodPrepared": [
    { "id": "uuid", "timestamp": "ISO8601", "description": "string", "amountGrams": 50 }
  ],
  "foodEaten": [
    { "id": "uuid", "timestamp": "ISO8601", "amountGrams": 30 }
  ],
  "fluidPoured": [
    { "id": "uuid", "timestamp": "ISO8601", "description": "string", "amountGrams": 100 }
  ],
  "fluidDrunk": [
    { "id": "uuid", "timestamp": "ISO8601", "amountGrams": 60 }
  ]
}
```

Notes:
- `foodEaten` and `fluidDrunk` entries do not reference a specific
  `foodPrepared`/`fluidPoured` entry — each pair is an independent stream. The
  UI shows the most recent prepared/poured description as context when logging
  eaten/drunk amounts, but this is a display convenience, not a stored link.
- Every entry has a server-generated `id` (UUID) and `timestamp` (set at
  creation, editable via PATCH).

## API

Single Express app behind one Lambda (API Gateway HTTP API, `ANY /{proxy+}`
integration):

| Method | Path                          | Purpose                                              |
|--------|-------------------------------|-------------------------------------------------------|
| GET    | `/entries?date=YYYY-MM-DD`    | All entries (all 4 streams) for a given day; defaults to today |
| GET    | `/summary`                    | Per-day totals: `{ date, foodEatenGrams, fluidDrunkGrams }[]`, for the History table |
| POST   | `/entries/:stream`            | Create an entry. `stream` ∈ `food-prepared \| food-eaten \| fluid-poured \| fluid-drunk` |
| PATCH  | `/entries/:stream/:id`        | Edit an entry                                         |
| DELETE | `/entries/:stream/:id`        | Delete an entry                                       |

The Lambda performs a full read-modify-write of `data.json` on every mutation.
No locking — acceptable given single-user, low-frequency usage. `/summary`
computes day totals on the fly from `data.json`; no pre-aggregation needed at
this data volume.

## Frontend (Vue)

Mobile-first responsive layout, two pages via `vue-router`:

### Main page

- **Today's totals**, shown prominently at the top: "Food eaten today: Xg",
  "Fluids drunk today: Yg".
- **Four forms**:
  - Food prepared — description (text) + amount (grams)
  - Food eaten — amount (grams); shows the most recent `foodPrepared`
    description as context
  - Fluid poured — description (text) + amount (grams)
  - Fluid drunk — amount (grams); shows the most recent `fluidPoured`
    description as context
- **Today's entries list** — all 4 streams merged and sorted by timestamp,
  each row with edit/delete controls.

### History page

- **Table** of all days with entries: columns Date, Food eaten (g), Fluids
  drunk (g), sourced from `GET /summary`.
- Clicking a day row navigates to a **day-detail view** listing every entry
  (all 4 streams) for that day, with the same edit/delete list component used
  on the main page.

No authentication, no user management, no routing guards needed.

## Infrastructure as code (CDK)

A CDK app defining:
- Data bucket (private, versioning optional)
- Site bucket (private) + CloudFront distribution with Origin Access Control
- API Gateway HTTP API with a single `ANY /{proxy+}` route
- Lambda function (Node.js, Express + `serverless-http`), IAM role scoped to
  read/write only the data bucket's `data.json` object
- Deployment mechanism to build the Vue app and sync the output to the site
  bucket, plus CloudFront cache invalidation on deploy

Stack split (single stack vs. `SiteStack`/`ApiStack`) is an implementation
detail to be decided during planning.

## Testing

- Unit tests for the Express route handlers / business logic (parsing,
  validation, read-modify-write against a mocked S3 client).
- Component tests for the Vue forms and list/table rendering.
- No end-to-end infra tests — not warranted for a single-user, low-stakes app.

## Out of scope

- Authentication / multi-user support.
- Concurrent-write handling / locking.
- Multiple animals/pets.
- Custom domain.
- Pre-aggregated/cached summaries (computed on the fly instead).
