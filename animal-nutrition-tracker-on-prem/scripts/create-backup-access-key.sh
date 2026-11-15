#!/bin/sh
# Creates an access key for the backup writer user defined in infra/ (run after
# `npm run infra:deploy`, with an `aws login` session that may manage IAM) and stores it in
# .env as BACKUP_*. The secret is written straight to .env and never printed.
# A user can hold two keys: to rotate, delete the old one in the IAM console afterwards.
set -eu
cd "$(dirname "$0")/.."

export AWS_REGION="${AWS_REGION:-eu-west-1}"
STACK="${AWS_BACKUP_STACK:-AnimalNutritionTrackerBackupStack}"

output() {
  aws cloudformation describe-stacks --stack-name "$STACK" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue | [0]" --output text
}

bucket=$(output BackupBucketName)
user=$(output BackupWriterUserName)
[ -n "$bucket" ] && [ "$bucket" != "None" ] && [ -n "$user" ] && [ "$user" != "None" ] || {
  echo "Stack $STACK has no backup outputs. Run 'npm run infra:deploy' first." >&2
  exit 1
}

[ -f .env ] || cp .env.example .env

set_env() { # <name> <value>
  if grep -q "^$1=" .env; then
    sed -i "s|^$1=.*|$1=$2|" .env
  else
    echo "$1=$2" >>.env
  fi
}

key=$(aws iam create-access-key --user-name "$user" \
  --query 'AccessKey.[AccessKeyId,SecretAccessKey]' --output text)
set_env BACKUP_BUCKET "$bucket"
set_env BACKUP_AWS_REGION "$AWS_REGION"
set_env BACKUP_AWS_ACCESS_KEY_ID "$(echo "$key" | cut -f1)"
set_env BACKUP_AWS_SECRET_ACCESS_KEY "$(echo "$key" | cut -f2)"
echo "Backup access key for $user written to .env (bucket $bucket)."
echo "Apply it with: docker compose up -d backup"
