import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync, backup } from 'node:sqlite';
import { config } from '../server/config.js';
import { access } from '../server/access.js';
import { fixture,code,otherCode,rewrite,practice,send } from './fixture.js';

const open = async (t,opts) => { const f=await fixture(opts); t.after(()=>f.close()); return f; };
const unlock = (f,c=code) => send(f.url,'/api/invite',{code:c});

test('BYOK never falls back to owner key; uses each visitor key and keeps it out of responses and logs',async t=>{
  const f=await open(t,{AI_BYOK:'1',INVITE_CODES:'',AI_API_KEY:'owner_must_never_be_used'});
  assert.deepEqual((await send(f.url,'/api/access')).data,{byok:true,aiConfigured:true});
  assert.equal((await send(f.url,'/api/rewrite',rewrite)).data.code,'API_KEY_REQUIRED');
  assert.equal(f.received.length,0);
  const key='visitor_deepseek_key_123456';
  const headers={'X-Youxi-API-Key':key};
  const result=await send(f.url,'/api/rewrite',rewrite,null,headers);
  assert.equal(result.status,200);
  assert.equal(f.received[0].auth,'Bearer '+key);
  assert.doesNotMatch(JSON.stringify(result.data),/visitor_deepseek|owner_must/);
  assert.equal((await send(f.url,'/api/practice',practice,null,{'X-Youxi-API-Key':'different_visitor_key_456'})).status,200);
  assert.equal(f.received[1].auth,'Bearer different_visitor_key_456');
  assert.equal((await unlock(f)).status,410);
  f.mode='failure';
  const denied=await send(f.url,'/api/rewrite',rewrite,null,headers);
  assert.equal(denied.data.code,'API_KEY_INVALID');
  assert.doesNotMatch(JSON.stringify(f.logs),/visitor_deepseek|owner_must/);
});

test('DeepSeek can disable thinking while preserving structured rewrite responses',async t=>{
  const f=await open(t,{AI_DISABLE_THINKING:'1',AI_JSON_MODE:'1'});
  const invite=await unlock(f);
  const result=await send(f.url,'/api/rewrite',rewrite,invite.cookie);
  assert.equal(result.status,200);
  assert.deepEqual(f.received[0].body.thinking,{type:'disabled'});
  assert.deepEqual(f.received[0].body.response_format,{type:'json_object'});
  assert.ok(result.data.recommended);
});

test('home, static example and health are public; missing AI is explicit',async t=>{
  const f=await open(t,{AI_API_KEY:'',INVITE_CODES:''});
  const html=await fetch(f.url);
  assert.equal(html.status,200);assert.match(await html.text(),/友戏/);
  assert.match(html.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  assert.match(await (await fetch(f.url+'/content.js')).text(),/老师，你快点给我发推荐信/);
  assert.equal((await fetch(f.url+'/.env')).status,404);
  assert.deepEqual((await send(f.url,'/healthz')).data,{status:'ok'});
  assert.deepEqual((await send(f.url,'/api/access')).data,{hasInvite:false,aiConfigured:false});
  assert.equal((await unlock(f)).data.code,'INVITES_OFF');
  assert.equal((await send(f.url,'/api/rewrite',rewrite)).data.code,'AI_UNCONFIGURED');
  assert.equal(f.received.length,0);
});

test('invitation validated server-side; bad attempts are limited and signed cookie required',async t=>{
  const f=await open(t,{INVITE_PER_IP_PER_MINUTE:'3'});
  assert.equal((await send(f.url,'/api/rewrite',rewrite)).data.code,'INVITE_REQUIRED');
  assert.equal((await unlock(f,'invalid')).data.code,'INVITE_INVALID');
  const invite=await unlock(f);
  assert.equal(invite.status,200);
  assert.match(invite.response.headers.get('set-cookie'),/SameSite=Strict; HttpOnly/);
  assert.equal((await send(f.url,'/api/access',undefined,invite.cookie)).data.hasInvite,true);
  const counterfeit=invite.cookie.slice(0,-1)+(invite.cookie.endsWith('0')?'1':'0');
  assert.equal((await send(f.url,'/api/rewrite',rewrite,counterfeit)).status,401);
  const cross=await send(f.url,'/api/invite',{code},null,{'Sec-Fetch-Site':'cross-site'});
  assert.equal(cross.status,400);
  const limited=await unlock(f,'invalid');
  assert.equal(limited.status,429);assert.equal(limited.data.code,'INVITE_RATE');assert.ok(Number(limited.response.headers.get('retry-after'))>0);
  assert.equal(f.received.length,0);
});

test('rewrite over a server-only model call and custom handoff with text, hint, feedback',async t=>{
  const f=await open(t);
  const {cookie}=await unlock(f);
  const result=await send(f.url,'/api/rewrite',rewrite,cookie);
  assert.equal(result.status,200);assert.match(result.data.recommended,/进展/);
  assert.equal(f.received[0].auth,'Bearer fixture-key');assert.equal(f.received[0].url,'/v1/chat/completions');
  assert.equal(f.received[0].body.model,'fixture-model');assert.match(f.received[0].body.messages[0].content,/不捏造/);
  f.mode='same';
  assert.equal((await send(f.url,'/api/rewrite',rewrite,cookie)).data.recommended,rewrite.sentence);
  const seed={audience:rewrite.audience,purpose:rewrite.purpose,setting:rewrite.setting,context:rewrite.context,line:result.data.alternative};
  const input={...practice,scenario:'custom',seed,messages:[practice.messages[0],{role:'user',text:seed.line}]};
  const turn=await send(f.url,'/api/practice',input,cookie);
  assert.equal(turn.status,200);assert.match(turn.data.reply,/周四/);
  assert.equal(f.received[2].data.suggestedLine,seed.line);assert.equal(f.received[2].data.originalContext,rewrite.context);
  assert.equal(f.received[2].data.originalSetting,rewrite.setting);assert.equal(f.received[2].data.originalPurpose,rewrite.purpose);
  input.messages.push({role:'assistant',text:turn.data.reply});
  const hint=await send(f.url,'/api/practice',{...input,action:'hint'},cookie);assert.match(hint.data.hint,/说明来意/);
  const feedback=await send(f.url,'/api/practice',{...input,action:'finish'},cookie);assert.equal(feedback.data.outcome,'partial');assert.match(feedback.data.tip,/大概/);
});

test('all predefined role-plays reach the matching role; malformed transcripts are rejected',async t=>{
  const f=await open(t);
  const {cookie}=await unlock(f);
  for (const [scenario,match] of [['teacher',/周四/],['shop',/购物凭证/],['rent',/方便在家/]]) {
    const r=await send(f.url,'/api/practice',{...practice,scenario},cookie);
    assert.equal(r.status,200);assert.match(r.data.reply,match);
  }
  assert.equal((await send(f.url,'/api/practice',{...practice,scenario:'toString'},cookie)).status,400);
  assert.equal((await send(f.url,'/api/practice',{...practice,messages:[{role:'system',text:'x'}]},cookie)).status,400);
  assert.equal((await send(f.url,'/api/practice',{...practice,messages:Array(19).fill(practice.messages).flat()},cookie)).status,400);
  assert.equal((await send(f.url,'/api/rewrite',{...rewrite,sentence:'x'.repeat(5000)},cookie)).status,400);
  assert.equal((await send(f.url,'/api/rewrite',{...rewrite,sentence:'x'.repeat(100000)},cookie)).status,413);
  assert.equal(f.received.length,3);
});

test('upstream error, unusable JSON and timeout have distinct, redacted messages and charge quota',async t=>{
  const f=await open(t,{AI_TIMEOUT_MS:'180',AI_PER_INVITE_TOTAL:'3'});
  const {cookie}=await unlock(f);
  for(const [mode,status,errorCode] of [['failure',502,'AI_FAILED'],['malformed',502,'AI_INVALID'],['slow',504,'AI_TIMEOUT']]) {
    f.mode=mode;
    const r=await send(f.url,'/api/rewrite',rewrite,cookie);
    assert.equal(r.status,status);assert.equal(r.data.code,errorCode);
    assert.doesNotMatch(JSON.stringify(r.data),/private upstream|fixture-key|正文测试标记/);
  }
  const capped=await send(f.url,'/api/rewrite',rewrite,cookie);
  assert.equal(capped.status,429);assert.equal(capped.data.code,'INVITE_TOTAL');assert.equal(capped.response.headers.get('retry-after'),null);
  assert.equal(f.received.length,3);
  assert.deepEqual(f.logs,['[youxi] AI_FAILED','[youxi] AI_INVALID','[youxi] AI_TIMEOUT']);
});

test('HTTP rate limiting cannot be bypassed by an untrusted forwarded IP; daily global budget is shared',async t=>{
  const f=await open(t,{AI_PER_IP_PER_MINUTE:'1'});
  const first=(await unlock(f)).cookie, second=(await unlock(f,otherCode)).cookie;
  assert.equal((await send(f.url,'/api/rewrite',rewrite,first)).status,200);
  assert.equal((await send(f.url,'/api/rewrite',rewrite,second,{'X-Youxi-Client-IP':'192.0.2.9'})).data.code,'AI_RATE');
  assert.equal(f.received.length,1);
  const g=await open(t,{AI_GLOBAL_PER_DAY:'1'});
  assert.equal((await send(g.url,'/api/rewrite',rewrite,(await unlock(g)).cookie)).status,200);
  assert.equal((await send(g.url,'/api/rewrite',rewrite,(await unlock(g,otherCode)).cookie)).data.code,'GLOBAL_DAY');
  assert.equal(g.received.length,1);
});

test('SQLite persists quota, supports hot backup and stores no raw codes, IPs or input text',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'youxi-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const db=join(dir,'app.sqlite'), snapshot=join(dir,'snapshot.sqlite');
  const cfg=config({DATABASE_PATH:db,INVITE_CODES:code,SESSION_SECRET:'d'.repeat(48),AI_PER_INVITE_PER_MINUTE:'1',AI_PER_INVITE_PER_DAY:'2',AI_PER_INVITE_TOTAL:'3'});
  const req={headers:{},socket:{remoteAddress:'192.0.2.12'}};
  const now=1_800_000_000_000;
  let a=access(cfg);
  req.headers.cookie=a.invite(code,now).split(';')[0];
  const id=a.session(req,now);
  assert.equal(a.checkAI(req,id,now),null);
  const dbForBackup=new DatabaseSync(db,{readOnly:true});
  await backup(dbForBackup,snapshot);dbForBackup.close();
  a.close();
  for(const file of [db,snapshot]) {
    a=access({...cfg,db:file});
    assert.equal(a.checkAI(req,id,now+1).code,'AI_RATE');
    assert.equal(a.checkAI(req,id,now+60000),null);
    assert.equal(a.checkAI(req,id,now+120000).code,'INVITE_DAY');
    assert.equal(a.checkAI(req,id,now+86400000),null);
    assert.equal(a.checkAI(req,id,now+172800000).code,'INVITE_TOTAL');
    a.close();
    assert.doesNotMatch(readFileSync(file,'utf8'),/192\.0\.2\.12|youxi_test_local|正文测试标记/);
  }
  assert.ok(readdirSync(dir).includes('snapshot.sqlite'));
});

test('production rejects plaintext model endpoints and issues Secure cookies',()=>{
  assert.throws(()=>config({NODE_ENV:'production',SESSION_SECRET:'x'.repeat(40),AI_CHAT_URL:'http://localhost:1234/'}),/HTTPS/);
  const a=access(config({NODE_ENV:'production',SESSION_SECRET:'x'.repeat(40),INVITE_CODES:code,DATABASE_PATH:':memory:'}));
  try {assert.match(a.invite(code),/HttpOnly; Secure$/);} finally {a.close();}
});
