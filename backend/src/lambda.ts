import serverlessHttp from 'serverless-http';
import { S3Client } from '@aws-sdk/client-s3';
import { createStore } from './store';
import { createApp } from './app';
import { createCognitoTokenVerifier } from './auth/cognitoTokenVerifier';

const s3Client = new S3Client({});
const store = createStore({ s3Client, bucket: process.env.DATA_BUCKET_NAME as string });
const tokenVerifier = createCognitoTokenVerifier({
  userPoolId: process.env.COGNITO_USER_POOL_ID as string,
  clientId: process.env.COGNITO_CLIENT_ID as string,
});
const app = createApp({ store, tokenVerifier });

export const handler = serverlessHttp(app);
