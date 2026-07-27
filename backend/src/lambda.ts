import serverlessHttp from 'serverless-http';
import { S3Client } from '@aws-sdk/client-s3';
import { createStore } from './store';
import { createApp } from './app';

const s3Client = new S3Client({});
const store = createStore({ s3Client, bucket: process.env.DATA_BUCKET_NAME as string });
const app = createApp({ store });

export const handler = serverlessHttp(app);
