import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';

export function config(env = process.env) {
  const prod = env.NODE_ENV === 'production';
  function integer(key, fallback, min, max) {
    if (!env[key]) return fallback;
    const n = Number(env[key]);
    if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error(`${key}: expected ${min}–${max}`);
    return n;
  }
  const invites = [...new Set((env.INVITE_CODES ?? '').split(',').map(s=>s.trim()).filter(Boolean))];
  if (invites.some(s=>!/^[A-Za-z0-9_-]{16,96}$/.test(s)) || invites.length>100) throw new Error('INVITE_CODES: use 16–96 URL-safe characters per code, max 100 codes');
  if ((prod || invites.length) && (env.SESSION_SECRET?.length || 0) < 32) throw new Error('SESSION_SECRET: at least 32 random characters required');
  let modelURL = null;
  if (env.AI_CHAT_URL) {
    try { modelURL = new URL(env.AI_CHAT_URL); } catch { throw new Error('AI_CHAT_URL: invalid URL'); }
    const local = !prod && modelURL.protocol==='http:' && ['127.0.0.1','[::1]','localhost'].includes(modelURL.hostname);
    if ((!local && modelURL.protocol !== 'https:') || modelURL.username || modelURL.password || modelURL.hash || modelURL.search) throw new Error('AI_CHAT_URL: HTTPS chat completions URL without credentials, query or fragment required');
  }
  return {
    prod, invites, byok:env.AI_BYOK==='1', secret: env.SESSION_SECRET || randomBytes(32).toString('hex'),
    port: integer('PORT',3000,0,65535), host: env.HOST || '127.0.0.1',
    db: env.DATABASE_PATH === ':memory:' ? ':memory:' : resolve(env.DATABASE_PATH || 'data/youxi.sqlite'),
    assets: resolve(env.PUBLIC_DIR || 'public'), trustProxy: env.TRUST_CADDY === '1',
    ai: { url:modelURL, model:env.AI_MODEL?.trim(), key:env.AI_API_KEY?.trim(), timeout:integer('AI_TIMEOUT_MS',18000,100,60000), jsonMode:env.AI_JSON_MODE==='1', disableThinking:env.AI_DISABLE_THINKING==='1' },
    invitePerMinute: integer('INVITE_PER_IP_PER_MINUTE',6,1,1000), inviteGlobalPerMinute: integer('INVITE_GLOBAL_PER_MINUTE',120,1,10000),
    ipPerMinute: integer('AI_PER_IP_PER_MINUTE',8,1,1000), codePerMinute: integer('AI_PER_INVITE_PER_MINUTE',10,1,1000),
    codePerDay: integer('AI_PER_INVITE_PER_DAY',30,1,100000), globalPerDay: integer('AI_GLOBAL_PER_DAY',100,1,100000),
    codeLifetime: integer('AI_PER_INVITE_TOTAL',300,1,1000000), inFlight: integer('AI_MAX_CONCURRENT',4,1,64)
  };
}
export const aiConfigured = ai => Boolean(ai.url && ai.model && ai.key);
