import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture,send } from './fixture.js';

const open=async t=>{const app=await fixture({INVITE_CODES:''});t.after(()=>app.close());return app;};
async function member(url) {
  const result=await send(url,'/api/social/session');
  return result.cookie;
}
const attest=(url,cookie)=>send(url,'/api/social/attest',{accepted:true},cookie);

test('community requires adult confirmation and supports public posts, comments and reports',async t=>{
  const app=await open(t), alice=await member(app.url), bob=await member(app.url), carol=await member(app.url);
  const denied=await send(app.url,'/api/social/posts',{kind:'question',author:'小林',body:'怎么礼貌地问进度？'},alice);
  assert.equal(denied.status,403);
  await Promise.all([attest(app.url,alice),attest(app.url,bob),attest(app.url,carol)]);
  const created=await send(app.url,'/api/social/posts',{kind:'question',author:'小林',body:'怎么礼貌地问进度？'},alice);
  assert.equal(created.status,201);
  assert.equal(created.data.post.own,true);
  const comment=await send(app.url,`/api/social/posts/${created.data.post.id}/comments`,{author:'小周',body:'可以先说明想确认的时间。'},bob);
  assert.equal(comment.data.post.comments.length,1);
  await send(app.url,`/api/social/posts/${created.data.post.id}/reports`,{reason:'重复测试举报'},bob);
  await send(app.url,`/api/social/posts/${created.data.post.id}/reports`,{reason:'重复测试举报'},carol);
  await send(app.url,`/api/social/posts/${created.data.post.id}/reports`,{reason:'重复测试举报'},alice);
  const publicFeed=await send(app.url,'/api/social/posts');
  assert.equal(publicFeed.data.posts.length,0);
  const deleted=await fetch(`${app.url}/api/social/posts/${created.data.post.id}`,{method:'DELETE',headers:{Cookie:alice}});
  assert.equal(deleted.status,200);
});

test('story rooms support invitations, live messages and random matching',async t=>{
  const app=await open(t), host=await member(app.url), guest=await member(app.url), randomOne=await member(app.url), randomTwo=await member(app.url);
  await Promise.all([host,guest,randomOne,randomTwo].map(cookie=>attest(app.url,cookie)));
  const created=await send(app.url,'/api/social/rooms',{author:'阿青',role:'书店店主',title:'雨夜书店',setting:'都市奇遇',opening:'打烊前，门口响起一阵急促的敲门声。',capacity:2},host);
  assert.equal(created.status,201);
  const joined=await send(app.url,`/api/social/rooms/${created.data.room.code}/join`,{author:'小叶',role:'迟到的访客'},guest);
  assert.equal(joined.data.room.players.length,2);
  await send(app.url,`/api/social/rooms/${created.data.room.code}/messages`,{body:'我带来了一本没有署名的旧书。'},guest);
  const state=await send(app.url,`/api/social/rooms/${created.data.room.code}`,undefined,host);
  assert.equal(state.data.room.messages.at(-1).body,'我带来了一本没有署名的旧书。');
  const first=await send(app.url,'/api/social/match',{author:'玩家甲'},randomOne);
  const second=await send(app.url,'/api/social/match',{author:'玩家乙'},randomTwo);
  assert.equal(first.data.room.code,second.data.room.code);
  assert.equal(second.data.room.players.length,2);
});
