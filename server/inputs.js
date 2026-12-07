import { audiences,purposes,settings,scenarios } from '../public/content.js';
import { badInput } from './errors.js';

const object = v => v && typeof v==='object' && !Array.isArray(v);
const str = (v,max,blank=false) => {
  if (typeof v!=='string' || v.length>max || (!blank&&!v.trim())) throw badInput();
  return v.trim();
};
function details(v) {
  if (!object(v) || !audiences.includes(v.audience) || !purposes.includes(v.purpose) || !settings.includes(v.setting)) throw badInput();
  return {audience:v.audience,purpose:v.purpose,setting:v.setting,context:str(v.context??'',700,true)};
}
export const rewriteInput = v => ({...details(v),sentence:str(v.sentence,500)});
export function practiceInput(v) {
  if (!object(v) || !['turn','hint','finish'].includes(v.action) || typeof v.scenario!=='string' || !Object.hasOwn(scenarios,v.scenario)) throw badInput();
  if ((v.scenario==='custom') !== Boolean(v.seed)) throw badInput();
  const seed = v.seed ? {...details(v.seed),line:str(v.seed.line,500)} : null;
  if (!Array.isArray(v.messages) || !v.messages.length || v.messages.length>17) throw badInput();
  const messages=v.messages.map((m,i)=>{
    const role=i%2===0?'assistant':'user';
    if (!object(m) || m.role!==role) throw badInput();
    return {role,text:str(m.text,500)};
  });
  const last=messages.at(-1).role;
  if ((v.action==='turn'&&(last!=='user'||messages.length>16)) || (v.action!=='turn'&&last!=='assistant') || (v.action==='finish'&&messages.length<3)) throw badInput();
  const s=scenarios[v.scenario];
  const opening=seed?.setting==='邮件'?'你好，你想在邮件里和我沟通什么？':s.opening;
  messages[0]={role:'assistant',text:opening};
  return {action:v.action,scenario:v.scenario,seed,messages};
}
export const inviteInput = v => {
  if (!object(v) || typeof v.code!=='string' || v.code.length>96) throw badInput();
  return v.code.trim();
};
