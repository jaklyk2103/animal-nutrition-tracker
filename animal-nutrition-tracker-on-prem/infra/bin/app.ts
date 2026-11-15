import { App } from 'aws-cdk-lib';
import { BackupStack } from '../lib/backup-stack';

const app = new App();
new BackupStack(app, 'AnimalNutritionTrackerBackupStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? 'eu-west-1',
  },
});
