import { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';

/** Token from `Authorization: Bearer <t>` first, then from the named HTTP-only cookie. */
export function extractToken(req: Request, cookieName?: string): string | null {
  const header = req.headers['authorization'];
  if (header) {
    const [type, token] = String(header).split(' ');
    if (type?.toLowerCase() === 'bearer' && token) return token;
  }
  if (cookieName && (req as any).cookies?.[cookieName]) {
    return (req as any).cookies[cookieName];
  }
  return null;
}

export function setAuthCookie(
  res: Response,
  config: ConfigService,
  name: string,
  value: string,
  maxAgeMs: number,
) {
  const isProd = config.get<string>('NODE_ENV') === 'production';
  const sameSite = (config.get<string>('COOKIE_SAMESITE') as 'lax' | 'strict' | 'none') || 'lax';
  res.cookie(name, value, {
    httpOnly: true,
    secure: isProd || sameSite === 'none',
    sameSite,
    maxAge: maxAgeMs,
    path: '/',
  });
}

export function clearAuthCookie(res: Response, config: ConfigService, name: string) {
  const isProd = config.get<string>('NODE_ENV') === 'production';
  const sameSite = (config.get<string>('COOKIE_SAMESITE') as 'lax' | 'strict' | 'none') || 'lax';
  res.clearCookie(name, {
    httpOnly: true,
    secure: isProd || sameSite === 'none',
    sameSite,
    path: '/',
  });
}
