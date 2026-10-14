import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { emptyData, type Data } from './entries';

export interface Store {
  readData(): Promise<Data>;
  writeData(data: Data): Promise<void>;
}

export function createStore({
  s3Client,
  bucket,
  key = 'data.json',
}: {
  s3Client: S3Client;
  bucket: string;
  key?: string;
}): Store {
  async function readData(): Promise<Data> {
    try {
      const response = await s3Client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const body = await response.Body!.transformToString();
      return JSON.parse(body) as Data;
    } catch (error) {
      if ((error as { name?: string }).name === 'NoSuchKey') {
        return emptyData();
      }
      throw error;
    }
  }

  async function writeData(data: Data): Promise<void> {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: JSON.stringify(data),
        ContentType: 'application/json',
      })
    );
  }

  return { readData, writeData };
}
