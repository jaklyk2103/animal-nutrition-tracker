import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import {
  isValidStream,
  ValidationError,
  NotFoundError,
  validateEntryPayload,
  addEntry,
  updateEntry,
  deleteEntry,
  entriesForDate,
  computeSummary,
  type Stream,
} from './entries';
import type { Store } from './store';

export interface CreateAppOptions {
  store: Store;
  now?: () => Date;
  idGenerator?: () => string;
}

const STREAM_TO_KEY: Record<Stream, 'foodPrepared' | 'foodEaten' | 'fluidPoured' | 'fluidDrunk'> = {
  'food-prepared': 'foodPrepared',
  'food-eaten': 'foodEaten',
  'fluid-poured': 'fluidPoured',
  'fluid-drunk': 'fluidDrunk',
};

export function createApp({ store, now = () => new Date(), idGenerator = uuidv4 }: CreateAppOptions): Express {
  const app = express();
  app.use(express.json());

  app.get('/entries', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const date = (req.query.date as string | undefined) ?? now().toISOString().slice(0, 10);
      const data = await store.readData();
      res.json(entriesForDate(data, date));
    } catch (error) {
      next(error);
    }
  });

  app.get('/summary', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await store.readData();
      res.json(computeSummary(data));
    } catch (error) {
      next(error);
    }
  });

  app.post('/entries/:stream', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { stream } = req.params;
      if (!isValidStream(stream)) {
        throw new ValidationError(`Unknown stream: ${stream}`);
      }
      const cleaned = validateEntryPayload(stream, req.body);
      const data = await store.readData();
      const { data: nextData, entry } = addEntry(data, stream, cleaned, {
        id: idGenerator(),
        timestamp: now().toISOString(),
      });
      await store.writeData(nextData);
      res.status(201).json(entry);
    } catch (error) {
      next(error);
    }
  });

  app.patch('/entries/:stream/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { stream, id } = req.params;
      if (!isValidStream(stream)) {
        throw new ValidationError(`Unknown stream: ${stream}`);
      }
      const cleaned = validateEntryPayload(stream, req.body);
      const data = await store.readData();
      const nextData = updateEntry(data, stream, id, cleaned);
      await store.writeData(nextData);
      const key = STREAM_TO_KEY[stream];
      res.status(200).json(nextData[key].find((e) => e.id === id));
    } catch (error) {
      next(error);
    }
  });

  app.delete('/entries/:stream/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { stream, id } = req.params;
      if (!isValidStream(stream)) {
        throw new ValidationError(`Unknown stream: ${stream}`);
      }
      const data = await store.readData();
      const nextData = deleteEntry(data, stream, id);
      await store.writeData(nextData);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ValidationError) {
      res.status(400).json({ error: error.message });
    } else if (error instanceof NotFoundError) {
      res.status(404).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return app;
}
