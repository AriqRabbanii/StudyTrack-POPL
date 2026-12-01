import type { NextFunction, Request, Response } from 'express';
import {
  ensureMembership,
  findUserById,
  verifyAccessToken,
  type PublicUser,
} from '../services/authService.js';
import type { Membership, Workspace } from '../types.js';

export interface AuthedRequest extends Request {
  auth?: {
    user: PublicUser;
    workspace: Workspace;
    membership: Membership;
  };
}

function readToken(req: Request): string | null {
  const header = req.header('authorization');
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = readToken(req);
  if (!token) {
    res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Silakan masuk terlebih dahulu.' },
    });
    return;
  }

  const userId = verifyAccessToken(token);
  const user = userId ? findUserById(userId) : null;
  if (!user) {
    res.status(401).json({
      error: { code: 'INVALID_TOKEN', message: 'Sesi telah berakhir. Silakan masuk kembali.' },
    });
    return;
  }

  const { membership, workspace } = ensureMembership(user.id);
  (req as AuthedRequest).auth = {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    },
    workspace,
    membership,
  };
  next();
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = readToken(req);
  if (token) {
    const userId = verifyAccessToken(token);
    const user = userId ? findUserById(userId) : null;
    if (user) {
      const { membership, workspace } = ensureMembership(user.id);
      (req as AuthedRequest).auth = {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
        workspace,
        membership,
      };
    }
  }
  next();
}
