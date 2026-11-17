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
import type { AnimalRepository } from './animalRepository';
import {
  ConflictError,
  ForbiddenError,
  normalizeEmail,
  validateAnimalPayload,
  type AnimalView,
  type Identity,
} from './animals';
import { createAuthMiddleware } from './auth/middleware';
import type { VerifyToken } from './auth/tokenVerifier';

function parseTzOffsetMinutes(value: unknown): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && Math.abs(parsed) <= 1440 ? parsed : 0;
}

type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<void>;

const handle =
  (fn: AsyncHandler) =>
  (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };

export interface CreateAppOptions {
  repo: EntryRepository;
  animals: AnimalRepository;
  /** Verifies a Keycloak access token and returns its claims; rejects when it is not valid. */
  verifyToken: VerifyToken;
  /** Directory with the built frontend; when set it is served at / with an SPA fallback. */
  staticDir?: string;
  now?: () => Date;
  idGenerator?: () => string;
}

export function createApp({
  repo,
  animals,
  verifyToken,
  staticDir,
  now = () => new Date(),
  idGenerator = uuidv4,
}: CreateAppOptions): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(compression());

  const api = Router();
  api.use(express.json());
  api.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  api.use(createAuthMiddleware(verifyToken));

  api.use(
    handle(async (_req, res, next) => {
      const { sub, email } = res.locals.claims as { sub: string; email?: string };
      res.locals.identity = { sub, email: email?.toLowerCase() } satisfies Partial<Identity>;
      if (email) await animals.linkUser({ sub, email });
      next();
    })
  );

  const identityOf = (res: Response): { sub: string; email?: string } => res.locals.identity;
  const animalId = (req: Request): string => req.params.animalId as string;

  async function viewFor(res: Response, id: string): Promise<AnimalView> {
    const view = (await animals.listForUser(identityOf(res).sub)).find((a) => a.id === id);
    if (!view) throw new NotFoundError(`No animal with id ${id}`);
    return view;
  }

  /** Active members only; everybody else gets a 404 so that animal ids cannot be probed. */
  const requireMember = handle(async (req, res, next) => {
    const membership = await animals.membership(animalId(req), identityOf(res).sub);
    if (membership?.status !== 'active') throw new NotFoundError(`No animal with id ${animalId(req)}`);
    res.locals.role = membership.role;
    next();
  });

  const requireOwner = (_req: Request, res: Response, next: NextFunction): void => {
    if (res.locals.role !== 'owner') {
      next(new ForbiddenError('only the owner of the animal can do this'));
      return;
    }
    next();
  };

  api.get(
    '/animals',
    handle(async (_req, res) => {
      res.json(await animals.listForUser(identityOf(res).sub));
    })
  );

  api.post(
    '/animals',
    handle(async (req, res) => {
      const { sub, email } = identityOf(res);
      if (!email) throw new ValidationError('your account has no email address, which is needed to own an animal');
      const payload = validateAnimalPayload(req.body);
      const created = await animals.create(idGenerator(), payload, { sub, email });
      res.status(201).json(await viewFor(res, created.id));
    })
  );

  api.post(
    '/animals/:animalId/accept',
    handle(async (req, res) => {
      if (!(await animals.accept(animalId(req), identityOf(res).sub))) {
        throw new NotFoundError('No pending invitation for this animal');
      }
      res.json(await viewFor(res, animalId(req)));
    })
  );

  api.post(
    '/animals/:animalId/decline',
    handle(async (req, res) => {
      const { sub, email } = identityOf(res);
      const membership = await animals.membership(animalId(req), sub);
      if (membership?.status !== 'pending' || !email) throw new NotFoundError('No pending invitation for this animal');
      await animals.removeMember(animalId(req), email);
      res.status(204).end();
    })
  );

  const scoped = Router({ mergeParams: true });
  scoped.use(requireMember);

  scoped.get(
    '/',
    handle(async (req, res) => {
      res.json(await viewFor(res, animalId(req)));
    })
  );

  scoped.patch(
    '/',
    handle(async (req, res) => {
      const current = await viewFor(res, animalId(req));
      const payload = validateAnimalPayload(req.body, current);
      // Everybody who logs entries may tune the calorie factors; the identity of the animal is the owner's.
      if (res.locals.role !== 'owner' && (payload.name !== current.name || payload.species !== current.species)) {
        throw new ForbiddenError('only the owner of the animal can change its name or species');
      }
      await animals.update(animalId(req), payload);
      res.json(await viewFor(res, animalId(req)));
    })
  );

  scoped.delete(
    '/',
    requireOwner,
    handle(async (req, res) => {
      await animals.delete(animalId(req));
      res.status(204).end();
    })
  );

  scoped.post(
    '/members',
    requireOwner,
    handle(async (req, res) => {
      const email = normalizeEmail(req.body?.email);
      if (!(await animals.invite(animalId(req), email, identityOf(res).email ?? identityOf(res).sub))) {
        throw new ConflictError('this person already has access or a pending invitation');
      }
      res.status(201).json(await viewFor(res, animalId(req)));
    })
  );

  scoped.delete(
    '/members/:email',
    handle(async (req, res) => {
      const email = normalizeEmail(req.params.email);
      const view = await viewFor(res, animalId(req));
      const target = view.members.find((m) => m.email === email);
      if (!target) throw new NotFoundError('No such person on this animal');
      if (target.role === 'owner') throw new ForbiddenError('the owner cannot be removed — delete the animal instead');
      if (res.locals.role !== 'owner' && email !== identityOf(res).email) {
        throw new ForbiddenError('only the owner can remove other people');
      }
      await animals.removeMember(animalId(req), email);
      res.status(204).end();
    })
  );

  scoped.get(
    '/entries',
    handle(async (req, res) => {
      const tzOffsetMinutes = parseTzOffsetMinutes(req.query.tzOffsetMinutes);
      const date = (req.query.date as string | undefined) ?? toLocalDateString(now().toISOString(), tzOffsetMinutes);
      if (!isValidDayString(date)) {
        throw new ValidationError('date must be a YYYY-MM-DD date string');
      }
      res.json(await repo.forDate(animalId(req), date, tzOffsetMinutes));
    })
  );

  scoped.get(
    '/summary',
    handle(async (req, res) => {
      const tzOffsetMinutes = parseTzOffsetMinutes(req.query.tzOffsetMinutes);
      res.json(buildSummary(await repo.consumptionTotals(animalId(req), tzOffsetMinutes)));
    })
  );

  scoped.get(
    '/labels',
    handle(async (req, res) => {
      const type = req.query.type;
      if (!isValidType(type)) {
        throw new ValidationError('type query param must be FOOD or DRINK');
      }
      res.json(await repo.recentLabels(animalId(req), type, recentLabelCutoff(now())));
    })
  );

  scoped.post(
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
      const cleaned = await validateEntryPayload(role, req.body, repo, { animalId: animalId(req), now: now(), entryTimestamp: timestamp });
      const entry: Entry = { id: idGenerator(), timestamp, ...(day !== undefined && { day }), ...cleaned };
      res.status(201).json(await repo.insert(animalId(req), role, entry));
    })
  );

  scoped.patch(
    '/entries/:role/:id',
    handle(async (req, res) => {
      const { role, id } = req.params;
      if (!isValidRole(role)) {
        throw new ValidationError(`Unknown role: ${role}`);
      }
      const existing = await repo.findById(animalId(req), role, id);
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
        animalId: animalId(req),
        existing,
        now: now(),
        entryTimestamp: timestampOverride ?? existing.timestamp,
      });
      const updated = await repo.update(animalId(req), role, id, cleaned, timestampOverride);
      if (!updated) {
        throw new NotFoundError(`No ${role} entry with id ${id}`);
      }
      res.status(200).json(updated);
    })
  );

  scoped.delete(
    '/entries/:role/:id',
    handle(async (req, res) => {
      const { role, id } = req.params;
      if (!isValidRole(role)) {
        throw new ValidationError(`Unknown role: ${role}`);
      }
      if (!(await repo.delete(animalId(req), role, id))) {
        throw new NotFoundError(`No ${role} entry with id ${id}`);
      }
      res.status(204).end();
    })
  );

  /**
   * Frontends installed before animals existed (service-worker cached) still call /entries, /summary and
   * /labels. Answer them with the caller's first animal so that they keep working until they update.
   */
  api.use(
    handle(async (req, res, next) => {
      if (/^\/(entries|summary|labels)(\/|\?|$)/.test(req.url)) {
        const first = (await animals.listForUser(identityOf(res).sub)).find((a) => a.status === 'active');
        if (!first) throw new NotFoundError('No animal to log entries for');
        req.url = `/animals/${first.id}${req.url}`;
      }
      next();
    })
  );

  api.use('/animals/:animalId', scoped);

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
    } else if (error instanceof ForbiddenError) {
      res.status(403).json({ error: error.message });
    } else if (error instanceof ConflictError) {
      res.status(409).json({ error: error.message });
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
