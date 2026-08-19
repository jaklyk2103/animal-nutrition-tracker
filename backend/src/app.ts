import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import {
  isValidRole,
  isValidType,
  isValidTimestamp,
  isValidDayString,
  ValidationError,
  NotFoundError,
  validateEntryPayload,
  addEntry,
  updateEntry,
  deleteEntry,
  entriesForDate,
  computeSummary,
  recentLabels,
  toLocalDateString,
} from './entries';
import type { Store } from './store';
import { createAuthMiddleware } from './auth/middleware';
import type { TokenVerifier } from './auth/tokenVerifier';

function parseTzOffsetMinutes(value: unknown): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && Math.abs(parsed) <= 1440 ? parsed : 0;
}

export interface CreateAppOptions {
  store: Store;
  tokenVerifier: TokenVerifier;
  now?: () => Date;
  idGenerator?: () => string;
}

export function createApp({
  store,
  tokenVerifier,
  now = () => new Date(),
  idGenerator = uuidv4,
}: CreateAppOptions): Express {
  const app = express();
  app.use(express.json());
  app.use(createAuthMiddleware(tokenVerifier));

  app.get('/entries', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tzOffsetMinutes = parseTzOffsetMinutes(req.query.tzOffsetMinutes);
      const date = (req.query.date as string | undefined) ?? toLocalDateString(now().toISOString(), tzOffsetMinutes);
      const data = await store.readData();
      res.json(entriesForDate(data, date, tzOffsetMinutes));
    } catch (error) {
      next(error);
    }
  });

  app.get('/summary', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tzOffsetMinutes = parseTzOffsetMinutes(req.query.tzOffsetMinutes);
      const data = await store.readData();
      res.json(computeSummary(data, tzOffsetMinutes));
    } catch (error) {
      next(error);
    }
  });

  app.get('/labels', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const type = req.query.type;
      if (!isValidType(type)) {
        throw new ValidationError('type query param must be FOOD or DRINK');
      }
      const data = await store.readData();
      res.json(recentLabels(data, type, now()));
    } catch (error) {
      next(error);
    }
  });

  app.post('/entries/:role', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { role } = req.params;
      if (!isValidRole(role)) {
        throw new ValidationError(`Unknown role: ${role}`);
      }
      const data = await store.readData();
      let timestamp = now().toISOString();
      if (req.body?.timestamp !== undefined) {
        if (!isValidTimestamp(req.body.timestamp)) {
          throw new ValidationError('timestamp must be a valid ISO date string');
        }
        timestamp = req.body.timestamp;
      }
      let day: string | undefined;
      if (req.body?.day !== undefined) {
        if (!isValidDayString(req.body.day)) {
          throw new ValidationError('day must be a YYYY-MM-DD date string');
        }
        day = req.body.day;
      }
      const cleaned = validateEntryPayload(role, req.body, data, { now: now(), entryTimestamp: timestamp });
      const { data: nextData, entry } = addEntry(data, role, cleaned, {
        id: idGenerator(),
        timestamp,
        day,
      });
      await store.writeData(nextData);
      res.status(201).json(entry);
    } catch (error) {
      next(error);
    }
  });

  app.patch('/entries/:role/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { role, id } = req.params;
      if (!isValidRole(role)) {
        throw new ValidationError(`Unknown role: ${role}`);
      }
      const data = await store.readData();
      const existingEntry = data[role].find((e) => e.id === id);
      if (!existingEntry) {
        throw new NotFoundError(`No ${role} entry with id ${id}`);
      }
      let timestampOverride: string | undefined;
      if (req.body?.timestamp !== undefined) {
        if (!isValidTimestamp(req.body.timestamp)) {
          throw new ValidationError('timestamp must be a valid ISO date string');
        }
        timestampOverride = req.body.timestamp;
      }
      const cleaned = validateEntryPayload(role, req.body, data, {
        excludeId: id,
        now: now(),
        entryTimestamp: timestampOverride ?? existingEntry.timestamp,
      });
      const nextData = updateEntry(data, role, id, cleaned, { timestamp: timestampOverride });
      await store.writeData(nextData);
      res.status(200).json(nextData[role].find((e) => e.id === id));
    } catch (error) {
      next(error);
    }
  });

  app.delete('/entries/:role/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { role, id } = req.params;
      if (!isValidRole(role)) {
        throw new ValidationError(`Unknown role: ${role}`);
      }
      const data = await store.readData();
      const nextData = deleteEntry(data, role, id);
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
