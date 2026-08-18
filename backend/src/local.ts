import { S3Client, CreateBucketCommand } from '@aws-sdk/client-s3';
import { createStore } from './store';
import { createLocalApp } from './localServer';
import { createLocalTokenVerifier } from './auth/localTokenVerifier';

const bucket = process.env.DATA_BUCKET_NAME ?? 'animal-nutrition-tracker';
const port = Number(process.env.PORT ?? 3001);
const tokenVerifier = createLocalTokenVerifier(process.env.AUTH_LOCAL_SECRET as string);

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

await ensureBucketExists();

const app = createLocalApp(createStore({ s3Client, bucket }), tokenVerifier);
app.listen(port, () => {
  console.log(`Local API listening on http://localhost:${port} (bucket: ${bucket})`);
});
