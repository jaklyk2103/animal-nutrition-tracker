# Infra

AWS CDK app for the backup bucket (`lib/backup-stack.ts`). Everything the on-premises version needs from AWS is defined here.

```sh
aws login
npm run infra:deploy      # from the project root; installs dependencies, then cdk deploy
npm run synth --prefix infra
```

`infra` is not an npm workspace on purpose: the Docker image build only installs the backend and frontend.

After the first deploy run `scripts/create-backup-access-key.sh` (see the root README, "Backups"). The bucket and its contents are retained if the stack is destroyed.
