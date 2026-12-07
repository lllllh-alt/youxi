import { DatabaseSync } from 'node:sqlite';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { isIP } from 'node:net';

export const COOKIE = 'youxi_trial';
const WEEK = 7 * 86400;
const MINUTE = 60_000, DAY = 86_400_000;
export function access(cfg) {
  if (!cfg.database && cfg.db!==':memory:') mkdirSync(dirname(cfg.db),{recursive:true});
  const db=cfg.database || new DatabaseSync(cfg.db);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS usage (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS usage_expiry ON usage(expires) WHERE expires IS NOT NULL;`);
  const get=db.prepare('SELECT count FROM usage WHERE bucket=?');
  const bump=db.prepare('INSERT INTO usage VALUES (?,?,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1');
  const clean=db.prepare('DELETE FROM usage WHERE expires<=?');
  const mac=(kind, data) => createHmac('sha256',cfg.secret).update(`${kind}:${data}`).digest('hex');
  const ids=new Set(cfg.invites.map(code=>mac('invite',code)));
  let lastClean=-Infinity;
  function claim(rules, now) {
    if (db.transactionSync) return db.transactionSync(()=>claimBody(rules,now));
    db.exec('BEGIN IMMEDIATE');
    try {
      const denied=rules.find(({key,limit})=>(get.get(key)?.count ?? 0)>=limit);
      if (!denied) for (const {key,expires} of rules) bump.run(key,1,expires);
      if (now-lastClean>=MINUTE) { clean.run(now); lastClean=now; }
      db.exec('COMMIT');
      return denied ? {code:denied.code, retry:denied.expires===null?null:Math.max(1,Math.ceil((denied.expires-now)/1000))} : null;
    } catch(e) { db.exec('ROLLBACK'); throw e; }
  }
  function claimBody(rules,now) {
    const denied=rules.find(({key,limit})=>(get.get(key)?.count ?? 0)>=limit);
    if (!denied) for (const {key,expires} of rules) bump.run(key,1,expires);
    if (now-lastClean>=MINUTE) { clean.run(now); lastClean=now; }
    return denied ? {code:denied.code,retry:denied.expires===null?null:Math.max(1,Math.ceil((denied.expires-now)/1000))} : null;
  }
  const windowRule = (name, span, limit, code, now) => {
    const bucket=Math.floor(now/span);
    return {key:`${name}:${bucket}`,expires:(bucket+1)*span,limit,code};
  };
  function visitor(req) {
    const forwarded=cfg.trustProxy?req.headers['x-youxi-client-ip']:'';
    const raw=typeof forwarded==='string'&&isIP(forwarded)?forwarded:req.socket.remoteAddress || 'unknown';
    return mac('ip',raw);
  }
  function session(req, now=Date.now()) {
    const header=req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(`${COOKIE}=`));
    const match=header?.slice(COOKIE.length+1).match(/^([a-f0-9]{64})\.(\d{9,12})\.([a-f0-9]{64})$/);
    if (!match) return null;
    const [,id,expiry,sig]=match;
    const expected=mac('session',`${id}.${expiry}`);
    if (!timingSafeEqual(Buffer.from(sig,'hex'),Buffer.from(expected,'hex')) || Number(expiry)<=Math.floor(now/1000) || !ids.has(id)) return null;
    return id;
  }
  function invite(code, now=Date.now()) {
    const id=mac('invite',code);
    if (!ids.has(id)) return null;
    const data=`${id}.${Math.floor(now/1000)+WEEK}`;
    return `${COOKIE}=${data}.${mac('session',data)}; Path=/; Max-Age=${WEEK}; SameSite=Strict; HttpOnly${cfg.prod?'; Secure':''}`;
  }
  return {
    close:()=>db.close(), session, invite, keyId:key=>mac('byok',key), invitesAvailable:ids.size>0,
    checkInvite(req, now=Date.now()) {
      return claim([
        windowRule(`invite:ip:${visitor(req)}`, MINUTE, cfg.invitePerMinute,'INVITE_RATE',now),
        windowRule('invite:global', MINUTE, cfg.inviteGlobalPerMinute,'INVITE_RATE',now)
      ],now);
    },
    checkAI(req,id,now=Date.now()) {
      return claim([
        {key:`ai:total:${id}`,expires:null,limit:cfg.codeLifetime,code:'INVITE_TOTAL'},
        windowRule('ai:global',DAY,cfg.globalPerDay,'GLOBAL_DAY',now),
        windowRule(`ai:invite:day:${id}`,DAY,cfg.codePerDay,'INVITE_DAY',now),
        windowRule(`ai:invite:minute:${id}`,MINUTE,cfg.codePerMinute,'AI_RATE',now),
        windowRule(`ai:ip:${visitor(req)}`,MINUTE,cfg.ipPerMinute,'AI_RATE',now)
      ],now);
    }
  };
}
