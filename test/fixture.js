import { createServer } from 'node:http';
import { config } from '../server/config.js';
import { createApp } from '../server/index.js';
import { exampleInput } from '../public/content.js';

export const code='youxi_test_local_12345';
export const otherCode='youxi_test_local_54321';
export const rewrite = {...exampleInput, sentence:'老师，能告诉我推荐信的进度吗？', context:'正文测试标记_测试夹具'};
export const practice = {action:'turn',scenario:'teacher',seed:null,messages:[{role:'assistant',text:'你好，有什么事吗？'},{role:'user',text:'想问一下推荐信的进度。'}]};
export function listen(server) {
  return new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>resolve(`http://127.0.0.1:${server.address().port}`));});
}
export function shutdown(server) {
  return new Promise((resolve,reject)=>{server.close(e=>e?reject(e):resolve());server.closeAllConnections();});
}
export async function fixture(overrides={}) {
  const received=[];
  const logs=[];
  let mode='ok';
  const stub=createServer(async (req,res)=>{
    const chunks=[]; for await (const bytes of req) chunks.push(bytes);
    const body=JSON.parse(Buffer.concat(chunks).toString());
    const data=JSON.parse(body.messages[1].content);
    received.push({url:req.url,auth:req.headers.authorization,body,data});
    if (mode==='slow') { setTimeout(()=>res.end('{}'),750).unref(); return; }
    if (mode==='failure') { res.writeHead(401);res.end('service error: private upstream content');return; }
    if (mode==='malformed') {res.end(JSON.stringify({choices:[{message:{content:'not JSON'}}]}));return;}
    let answer;
    if (data.sentence) answer={recommended:'老师您好，请问推荐信目前进展如何，大概什么时候能收到？谢谢老师。',listening:'在这个场合，「能告诉我」可能听起来有点直接。',changes:'先问候，再询问进度和时间。',alternative:'老师您好，方便说一下推荐信的进度吗？',condition:'不着急确认时间时可以这样说。',alreadySuitable:mode==='same'};
    else if (body.messages[0].content.includes('仅根据练习记录')) answer={outcome:'partial',summary:'你已经提出诉求，不过还没有确认下一步。',tip:'可以再问一句：「您方便说一下大概的时间吗？」'};
    else if (body.messages[0].content.includes('短提示')) answer={hint:'先说明来意，再问大概的时间。'};
    else answer={reply:data.aiRole==='店员'?'请出示一下购物凭证。':data.aiRole==='房东'?'了解了，你什么时候方便在家？':'我还在整理，预计周四下午可以发。'};
    res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(answer)},finish_reason:'stop'}]}));
  });
  const stubURL=await listen(stub);
  try {
    const cfg=config({INVITE_CODES:`${code},${otherCode}`,SESSION_SECRET:'a'.repeat(48),DATABASE_PATH:':memory:',AI_CHAT_URL:stubURL+'/v1/chat/completions',AI_MODEL:'fixture-model',AI_API_KEY:'fixture-key',AI_TIMEOUT_MS:'500',...overrides});
    const started=Date.now();
    const server=createApp(cfg,{log:{warn:msg=>logs.push(msg)},now:()=>started});
    const url=await listen(server);
    return {server,url,received,logs,set mode(value){mode=value;},close:async()=>{await shutdown(server);await shutdown(stub);}};
  } catch(e) { await shutdown(stub);throw e; }
}
export async function send(url,path,body,cookie,headers) {
  const response=await fetch(url+path,{method:body===undefined?'GET':'POST',headers:{...(cookie?{Cookie:cookie}:{}),...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await response.json();
  return {response,data,cookie:response.headers.get('set-cookie')?.split(';')[0],status:response.status};
}
