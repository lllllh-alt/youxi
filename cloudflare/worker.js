import { DurableObject } from 'cloudflare:workers';
import { httpServerHandler } from 'cloudflare:node';
import { config } from '../server/config.js';
import { createApp } from '../server/index.js';
import { durableDatabase } from './database.js';

export class YouxiState extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    const cfg=config({...env,NODE_ENV:'production',DATABASE_PATH:':memory:',TRUST_CADDY:'0'});
    cfg.database=durableDatabase(ctx.storage);
    this.app=createApp(cfg,{assets:{}});
    this.handler=httpServerHandler(this.app);
  }
  fetch(request) { return this.handler.fetch(request); }
}

export default {
  async fetch(request,env) {
    const path=new URL(request.url).pathname;
    let response;
    try {
      if (path.startsWith('/api/') || path==='/healthz') {
        // Overwrite any visitor-supplied address before forwarding to Node's bridge.
        const headers=new Headers(request.headers);
        headers.delete('x-youxi-client-ip');
        headers.delete('x-forwarded-for');
        const ip=request.headers.get('cf-connecting-ip');
        if (ip) headers.set('cf-connecting-ip',ip);
        response=await env.YOUXI_STATE.get(env.YOUXI_STATE.idFromName('youxi-v1')).fetch(new Request(request,{headers}));
      } else {
        response=await env.ASSETS.fetch(request);
      }
    } catch (error) {
      console.warn('[youxi] CLOUD_UNAVAILABLE',error.message);
      response=Response.json({code:'CLOUD_UNAVAILABLE',message:'友戏云端暂时不可用，请稍后重试。'},{status:503});
    }
    const secured=new Response(response.body,response);
    secured.headers.set('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
    secured.headers.set('X-Content-Type-Options','nosniff');
    secured.headers.set('Referrer-Policy','no-referrer');
    secured.headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    return secured;
  }
};
