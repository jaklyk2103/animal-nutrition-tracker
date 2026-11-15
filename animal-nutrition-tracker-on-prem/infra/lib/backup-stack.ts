import { Stack, StackProps, CfnOutput, RemovalPolicy, Duration } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as iam from 'aws-cdk-lib/aws-iam';

// Backups are written under this prefix; the writer user may only put objects there.
export const BACKUP_PREFIX = 'postgres/';
const BACKUP_RETENTION_DAYS = 180;
const OLD_VERSION_RETENTION_DAYS = 30;

export class BackupStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const backupBucket = new s3.Bucket(this, 'BackupBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: true,
      removalPolicy: RemovalPolicy.RETAIN,
      lifecycleRules: [
        {
          prefix: BACKUP_PREFIX,
          expiration: Duration.days(BACKUP_RETENTION_DAYS),
          noncurrentVersionExpiration: Duration.days(OLD_VERSION_RETENTION_DAYS),
          abortIncompleteMultipartUploadAfter: Duration.days(7),
        },
      ],
    });

    // Write-only identity for the on-premises backup job: a leaked key can add backups
    // but cannot read, overwrite or delete them. Its access key is created outside the
    // template (scripts/create-backup-access-key.sh) so the secret never enters CloudFormation.
    const backupWriter = new iam.User(this, 'BackupWriter');
    backupWriter.addToPolicy(
      new iam.PolicyStatement({
        actions: ['s3:PutObject'],
        resources: [backupBucket.arnForObjects(`${BACKUP_PREFIX}*`)],
      })
    );

    new CfnOutput(this, 'BackupBucketName', { value: backupBucket.bucketName });
    new CfnOutput(this, 'BackupWriterUserName', { value: backupWriter.userName });
  }
}
