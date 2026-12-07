import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { config, aiConfigured } from './config.js';
import { access } from './access.js';
import { Fault, badInput, rateFault } from './errors.js';
import { inviteInput, rewriteInput, practiceInput } from './inputs.js';
import { callModel } from './model.js';
import { social as createSocial } from './social.js';

const type = {html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',svg:'image/svg+xml'};
const files = {'/':'index.html','/app.js':'app.js','/style.css':'style.css','/content.js':'content.js','/logo.svg':'logo.svg','/hero.svg':'hero.svg'};
const MAX_BODY=96*1024;
function readInput(req) {
  if (req.headers['content-type']?.split(';')[0]?.trim()!=='application/json' || req.headers['sec-fetch-site']==='cross-site') throw badInput();
  return new Promise((resolve,reject)=>{
    const tooLarge=()=>new Fault(413,'BODY_TOO_LARGE','输入太长，请缩短内容后重试。');
    if (Number(req.headers['content-length'])>MAX_BODY) { req.resume(); reject(tooLarge()); return; }
    let size=0, exceeded=false;
    const chunks=[];
    req.on('data',chunk=>{
      if (exceeded) return;
      size+=chunk.length;
      if (size>MAX_BODY) { exceeded=true; chunks.length=0; reject(tooLarge()); }
      else chunks.push(chunk);
    });
    req.on('error',()=>reject(badInput()));
    req.on('end',()=>{ if (exceeded) return; try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(badInput()); } });
  });
}
function json(res,status,data,headers={}) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});
  res.end(JSON.stringify(data));
}
function security(res) {
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
}
export function createApp(cfg=config(), { log = console, now = Date.now, assets: suppliedAssets } = {}) {
  const assets=suppliedAssets || Object.fromEntries(Object.entries(files).map(([k,v])=>[k,{data:readFileSync(join(cfg.assets,v)),type:type[v.split('.').at(-1)]}]));
  const gate=access(cfg);
  const community=createSocial(cfg,{now});
  const readyAI=cfg.byok ? Boolean(cfg.ai.url && cfg.ai.model) : aiConfigured(cfg.ai);
  let running=0;
  const server=createServer(cfg.database ? {} : {requestTimeout:15000,headersTimeout:10000,keepAliveTimeout:4000,maxHeaderSize:8192},async (req,res)=>{
    security(res);
    const url=req.url.split('?')[0];
    const method=req.method;
    const flags=(hasInvite)=>cfg.byok ? {byok:true,aiConfigured:readyAI} : {hasInvite,aiConfigured:readyAI};
    try {
      if ((method==='GET'||method==='HEAD') && Object.hasOwn(assets,url)) {
        const asset=assets[url];
        res.writeHead(200,{'Content-Type':asset.type,'Content-Length':asset.data.length,'Cache-Control':'no-cache'});
        res.end(method==='HEAD'?undefined:asset.data); return;
      }
      if (url==='/healthz' && method==='GET') { json(res,200,{status:'ok'}); return; }
      if (url==='/api/access' && method==='GET') { json(res,200,flags(!!gate.session(req,now()))); return; }
      if (url==='/api/social/session' && method==='GET') {
        const current=community.session(req);
        if (current.id) { json(res,200,{adult:current.adult}); return; }
        const issued=community.issue(now()); json(res,200,{adult:false},{'Set-Cookie':issued.cookie}); return;
      }
      if (url==='/api/social/posts' && method==='GET') { json(res,200,{posts:community.posts(req)}); return; }
      if (url==='/api/social/rooms' && method==='GET') { json(res,200,{rooms:community.rooms()}); return; }
      if (url==='/api/social/attest' && method==='POST') { json(res,200,community.attest(req,await readInput(req))); return; }
      if (url==='/api/social/posts' && method==='POST') { json(res,201,{post:community.createPost(req,await readInput(req))}); return; }
      if (url==='/api/social/match' && method==='POST') { json(res,200,{room:community.match(req,await readInput(req))}); return; }
      const commentPath=url.match(/^\/api\/social\/posts\/(\d+)\/comments$/);
      if (commentPath && method==='POST') { json(res,201,{post:community.comment(req,Number(commentPath[1]),await readInput(req))}); return; }
      const reportPath=url.match(/^\/api\/social\/posts\/(\d+)\/reports$/);
      if (reportPath && method==='POST') { json(res,201,community.report(req,Number(reportPath[1]),await readInput(req))); return; }
      const postPath=url.match(/^\/api\/social\/posts\/(\d+)$/);
      if (postPath && method==='DELETE') { json(res,200,community.deletePost(req,Number(postPath[1]))); return; }
      const roomPath=url.match(/^\/api\/social\/rooms\/([A-Fa-f0-9]{8})(?:\/(join|messages))?$/);
      if (roomPath && method==='GET' && !roomPath[2]) { json(res,200,{room:community.getRoom(req,roomPath[1])}); return; }
      if (url==='/api/social/rooms' && method==='POST') { json(res,201,{room:community.createRoom(req,await readInput(req))}); return; }
      if (roomPath && method==='POST' && roomPath[2]==='join') { json(res,200,{room:community.joinRoom(req,roomPath[1],await readInput(req))}); return; }
      if (roomPath && method==='POST' && roomPath[2]==='messages') { json(res,201,{room:community.sendMessage(req,roomPath[1],await readInput(req))}); return; }
      if (url==='/api/invite' && method==='POST') {
        if (cfg.byok) throw new Fault(410,'BYOK_REQUIRED','请连接自己的 DeepSeek API Key。');
        const rate=gate.checkInvite(req,now()); if (rate) throw rateFault(rate);
        if (!gate.invitesAvailable) throw new Fault(503,'INVITES_OFF','当前没有开放邀请码试用，可以先体验固定示例。');
        const code=inviteInput(await readInput(req));
        const cookie=gate.invite(code,now());
        if (!cookie) throw new Fault(401,'INVITE_INVALID','邀请码不正确，请检查后重试。');
        json(res,200,flags(true),{'Set-Cookie':cookie}); return;
      }
      if ((url==='/api/rewrite'||url==='/api/practice') && method==='POST') {
        if (!readyAI) throw new Fault(503,'AI_UNCONFIGURED','当前站点尚未配置 AI 服务。你可以先体验固定示例。');
        let userKey;
        if (cfg.byok) {
          userKey=req.headers['x-youxi-api-key'];
          if (typeof userKey!=='string' || !/^[A-Za-z0-9_-]{16,256}$/.test(userKey)) throw new Fault(401,'API_KEY_REQUIRED','请连接自己的 DeepSeek API Key，费用由你的 DeepSeek 账户承担。');
        }
        const id=cfg.byok ? gate.keyId(userKey) : gate.session(req,now());
        if (!id) throw new Fault(401,'INVITE_REQUIRED','请验证邀请码后再使用 AI 试用。');
        if (running>=cfg.inFlight) throw new Fault(503,'AI_BUSY','正在试用 AI 的人有点多，请稍等几秒再试。',5);
        const route=url.slice(5);
        const input=(route==='rewrite'?rewriteInput:practiceInput)(await readInput(req));
        if (running>=cfg.inFlight) throw new Fault(503,'AI_BUSY','正在试用 AI 的人有点多，请稍等几秒再试。',5);
        const rate=gate.checkAI(req,id,now());
        if (rate) throw rateFault(rate);
        running++;
        try { json(res,200,await callModel(cfg.byok ? {...cfg.ai,key:userKey,byok:true} : cfg.ai,route,input)); }
        finally { running--; }
        return;
      }
      const supported=Object.hasOwn(assets,url) || ['/healthz','/api/access','/api/invite','/api/rewrite','/api/practice','/api/social/session','/api/social/posts','/api/social/rooms','/api/social/attest','/api/social/match'].includes(url) || url.startsWith('/api/social/');
      if (supported) { json(res,405,{code:'METHOD_NOT_ALLOWED',message:'此请求方式不可用。'},{Allow:Object.hasOwn(assets,url)?'GET, HEAD':url==='/healthz'||url==='/api/access'?'GET':'POST'}); return; }
      json(res,404,{code:'NOT_FOUND',message:'没有找到这个页面。'});
    } catch (e) {
      const known=e instanceof Fault;
      if (!known || e.status>=500) log.warn(`[youxi] ${known ? e.code : 'INTERNAL_ERROR'}`);
      if (res.headersSent || res.destroyed) return;
      json(res,known?e.status:500,{code:known?e.code:'INTERNAL_ERROR',message:known?e.message:'友戏遇到了一点问题，请稍后再试。'},known&&e.retry?{'Retry-After':String(e.retry)}:{});
    }
  });
  server.on('close',()=>{gate.close();community.close();});
  return server;
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const cfg=config();
    const server=createApp(cfg);
    server.on('error', e=>{ console.error(`[youxi] LISTEN_ERROR ${e.code || ''}`); process.exit(1); });
    server.listen(cfg.port,cfg.host,()=>console.log(`[youxi] listening on ${cfg.host}:${server.address().port}; AI ${aiConfigured(cfg.ai)?'configured':'not configured'}; invites ${cfg.invites.length?'enabled':'disabled'}`));
    for (const sig of ['SIGINT','SIGTERM']) process.on(sig,()=>server.close());
  } catch (e) { console.error(`[youxi] STARTUP_ERROR: ${e.message}`); process.exitCode=1; }
}
