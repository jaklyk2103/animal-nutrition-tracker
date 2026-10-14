import { S3Client, CreateBucketCommand } from '@aws-sdk/client-s3';
import { createStore } from './store';
import { createLocalApp } from './localServer';
import { createCognitoTokenVerifier } from './auth/cognitoTokenVerifier';
import { createLocalTokenVerifier } from './auth/localTokenVerifier';
import { createLocalAuthRouter, parseLocalUsers } from './auth/localAuthRoutes';
import type { TokenVerifier } from './auth/tokenVerifier';

const bucket = process.env.DATA_BUCKET_NAME ?? 'animal-nutrition-tracker';
const port = Number(process.env.PORT ?? 3001);
const authMode = process.env.AUTH_MODE ?? 'local';

const s3Client = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: true,
});

async function ensureBucketExists(): Promise<void> {
  try {
    await s3Client.send(new CreateBucketCommand({ Bucket: bucket }));
  } catch (error) {
    const name = (error as { name?: string }).name;
    if (name !== 'BucketAlreadyOwnedByYou' && name !== 'BucketAlreadyExists') {
      throw error;
    }
  }
}

function buildTokenVerifier(): TokenVerifier {
  if (authMode === 'cognito') {
    return createCognitoTokenVerifier({
      userPoolId: process.env.COGNITO_USER_POOL_ID as string,
      clientId: process.env.COGNITO_CLIENT_ID as string,
    });
  }
  return createLocalTokenVerifier(process.env.AUTH_LOCAL_SECRET as string);
}

await ensureBucketExists();

const tokenVerifier = buildTokenVerifier();
const localAuthRouter =
  authMode === 'local'
    ? createLocalAuthRouter({
        users: parseLocalUsers(process.env.AUTH_LOCAL_USERS ?? ''),
        secret: process.env.AUTH_LOCAL_SECRET as string,
      })
    : undefined;

const app = createLocalApp(createStore({ s3Client, bucket }), tokenVerifier, localAuthRouter);
app.listen(port, () => {
  console.log(`Local API listening on http://localhost:${port} (bucket: ${bucket}, authMode: ${authMode})`);
});
