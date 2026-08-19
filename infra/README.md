# Infra

## One-time: create the two user accounts

After the first `cdk deploy`, create the two accounts (this project has no
self-signup — accounts are provisioned manually, once):

```bash
aws cognito-idp admin-create-user \
  --user-pool-id <UserPoolId output> \
  --username jakub@example.com \
  --user-attributes Name=email,Value=jakub@example.com Name=email_verified,Value=true \
  --message-action SUPPRESS

aws cognito-idp admin-set-user-password \
  --user-pool-id <UserPoolId output> \
  --username jakub@example.com \
  --password '<a strong password>' \
  --permanent
```

Repeat for the second account. `UserPoolId` is printed as a CDK output
after `cdk deploy`.

## Wiring the frontend build

After each deploy, copy `UserPoolId` and `UserPoolClientId` from the CDK
output into `frontend/.env.production` as `VITE_COGNITO_USER_POOL_ID` and
`VITE_COGNITO_CLIENT_ID` (alongside the existing `VITE_API_BASE_URL`), set
`VITE_COGNITO_REGION` to the AWS region the stack was deployed to (e.g.
`eu-central-1` — whatever region/profile `cdk deploy` used; this project
does not pin a region in `infra/bin/app.ts`, so it follows your AWS
CLI/environment default), and set `VITE_AUTH_MODE=cognito`. Then rebuild
the frontend before deploying `SiteStack`.
