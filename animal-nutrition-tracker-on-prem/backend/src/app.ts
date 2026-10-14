import path from 'node:path';
import express, { Router, type Express, type NextFunction, type Request, type Response } from 'express';
import compression from 'compression';
import { v4 as uuidv4 } from 'uuid';
import {
  isValidRole,
  isValidType,
  isValidTimestamp,
  isValidDayString,
  ValidationError,
  NotFoundError,
  validateEntryPayload,
  buildSummary,
  recentLabelCutoff,
  toLocalDateString,
  type Entry,
} from './entries';
import type { EntryRepository } from './repository';
import { createAuthMiddleware } from './auth/middleware';
import { createAuthRouter } from './auth/routes';
import type { UserStore } from './auth/users';

function parseTzOffsetMinutes(value: unknown): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && Math.abs(parsed) <= 1440 ? parsed : 0;
}

type AsyncHandler = (req: Request, res: Response) => Promise<void>;

const handle =
  (fn: AsyncHandler) =>
  (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res).catch(next);
  };

export interface CreateAppOptions {
  repo: EntryRepository;
  users: UserStore;
  authSecret: string;
  /** Directory with the built frontend; when set it is served at / with an SPA fallback. */
  staticDir?: string;
  now?: () => Date;
  idGenerator?: () => string;
}

export function createApp({
  repo,
  users,
  authSecret,
  staticDir,
  now = () => new Date(),
  idGenerator = uuidv4,
}: CreateAppOptions): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(compression());

  const api = Router();
  api.use(express.json());
  api.use(createAuthRouter({ users, secret: authSecret }));
  api.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  api.use(createAuthMiddleware(authSecret));

  api.get(
    '/entries',
    handle(async (req, res) => {
      const tzOffsetMinutes = parseTzOffsetMinutes(req.query.tzOffsetMinutes);
      const date = (req.query.date as string | undefined) ?? toLocalDateString(now().toISOString(), tzOffsetMinutes);
      if (!isValidDayString(date)) {
        throw new ValidationError('date must be a YYYY-MM-DD date string');
      }
      res.json(await repo.forDate(date, tzOffsetMinutes));
    })
  );

  api.get(
    '/summary',
    handle(async (req, res) => {
      const tzOffsetMinutes = parseTzOffsetMinutes(req.query.tzOffsetMinutes);
      res.json(buildSummary(await repo.consumptionTotals(tzOffsetMinutes)));
    })
  );

  api.get(
    '/labels',
    handle(async (req, res) => {
      const type = req.query.type;
      if (!isValidType(type)) {
        throw new ValidationError('type query param must be FOOD or DRINK');
      }
      res.json(await repo.recentLabels(type, recentLabelCutoff(now())));
    })
  );

  api.post(
    '/entries/:role',
    handle(async (req, res) => {
      const { role } = req.params;
      if (!isValidRole(role)) {
        throw new ValidationError(`Unknown role: ${role}`);
      }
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
      const cleaned = await validateEntryPayload(role, req.body, repo, { now: now(), entryTimestamp: timestamp });
      const entry: Entry = { id: idGenerator(), timestamp, ...(day !== undefined && { day }), ...cleaned };
      res.status(201).json(await repo.insert(role, entry));
    })
  );

  api.patch(
    '/entries/:role/:id',
    handle(async (req, res) => {
      const { role, id } = req.params;
      if (!isValidRole(role)) {
        throw new ValidationError(`Unknown role: ${role}`);
      }
      const existing = await repo.findById(role, id);
      if (!existing) {
        throw new NotFoundError(`No ${role} entry with id ${id}`);
      }
      let timestampOverride: string | undefined;
      if (req.body?.timestamp !== undefined) {
        if (!isValidTimestamp(req.body.timestamp)) {
          throw new ValidationError('timestamp must be a valid ISO date string');
        }
        timestampOverride = req.body.timestamp;
      }
      const cleaned = await validateEntryPayload(role, req.body, repo, {
        existing,
        now: now(),
        entryTimestamp: timestampOverride ?? existing.timestamp,
      });
      const updated = await repo.update(role, id, cleaned, timestampOverride);
      if (!updated) {
        throw new NotFoundError(`No ${role} entry with id ${id}`);
      }
      res.status(200).json(updated);
    })
  );

  api.delete(
    '/entries/:role/:id',
    handle(async (req, res) => {
      const { role, id } = req.params;
      if (!isValidRole(role)) {
        throw new ValidationError(`Unknown role: ${role}`);
      }
      if (!(await repo.delete(role, id))) {
        throw new NotFoundError(`No ${role} entry with id ${id}`);
      }
      res.status(204).end();
    })
  );

  api.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use('/api', api);

  if (staticDir) {
    const indexHtml = path.resolve(staticDir, 'index.html');
    app.use(
      express.static(staticDir, {
        index: false,
        setHeaders(res, filePath) {
          // Hashed build assets can be cached forever; everything else (index.html, service worker, manifest) must revalidate.
          res.setHeader(
            'Cache-Control',
            filePath.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache'
          );
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }

  app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ValidationError) {
      res.status(400).json({ error: error.message });
    } else if (error instanceof NotFoundError) {
      res.status(404).json({ error: error.message });
    } else if ((error as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON body' });
    } else {
      console.error(error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return app;
}
