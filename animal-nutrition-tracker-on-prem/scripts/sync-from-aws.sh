#!/bin/sh
# Copies entries logged in the AWS version into the on-prem database.
# Read-only on the AWS side (needs an active `aws login` session). Adds entries that are
# missing here and never changes or deletes existing ones, so it is safe to re-run.
# Usage (from this directory, with the on-prem stack running): npm run sync-from-aws
set -eu
cd "$(dirname "$0")/.."

export AWS_REGION="${AWS_REGION:-eu-west-1}"
STACK="${AWS_STACK:-AnimalNutritionTrackerApiStack}"
COMPOSE="docker compose"

aws sts get-caller-identity >/dev/null 2>&1 || {
  echo "No AWS credentials. Run 'aws login' first." >&2
  exit 1
}

bucket=$(aws cloudformation describe-stack-resources --stack-name "$STACK" \
  --query 'StackResources[?ResourceType==`AWS::S3::Bucket`].PhysicalResourceId | [0]' --output text)
[ -n "$bucket" ] && [ "$bucket" != "None" ] || {
  echo "No data bucket found in stack $STACK ($AWS_REGION)." >&2
  exit 1
}

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

aws s3 cp "s3://$bucket/data.json" "$work/data.json" --only-show-errors
$COMPOSE exec -T db psql -U nutrition nutrition -tAc 'select count(*) from entries' >"$work/before"

mkdir -p backups
backup="backups/nutrition-$(date +%Y%m%d-%H%M%S).sql"
$COMPOSE exec -T db pg_dump -U nutrition nutrition >"$backup"
echo "Backup written to $backup"

node scripts/s3-export-to-sql.mjs "$work/data.json" |
  $COMPOSE exec -T db psql -q -v ON_ERROR_STOP=1 -U nutrition nutrition

after=$($COMPOSE exec -T db psql -U nutrition nutrition -tAc 'select count(*) from entries')
echo "Entries: $(cat "$work/before") -> $after (added $((after - $(cat "$work/before"))))"
