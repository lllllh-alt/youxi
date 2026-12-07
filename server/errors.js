export class Fault extends Error {
  constructor(status, code, message, retry) { super(message); Object.assign(this,{status,code,retry}); }
}
export const badInput = () => new Fault(400,'INVALID_INPUT','请检查输入内容、场景和文字长度后再试。');
export const rateFault = (rate) => new Fault(429,rate.code, ({
  INVITE_RATE:'邀请码尝试太频繁，请稍等一分钟再试。', AI_RATE:'AI 请求太频繁，请稍等一分钟再试。',
  INVITE_DAY:'这个邀请码今天的用量已用完，请等每日配额重置后再试。',
  GLOBAL_DAY:'全站今天的 AI 用量已用完，请等每日配额重置后再试。',
  INVITE_TOTAL:'这个邀请码的试用额度已用完，请联系维护者。'
})[rate.code],rate.retry);
