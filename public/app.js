import { audiences, purposes, settings, exampleInput, exampleResult, scenarios, demoPractice } from './content.js';

const paths = {
  arrow:'M4 12h15m-6-6 6 6-6 6', up:'M7 17 17 7M7 7h10v10',
  pen:'m13 6 5 5M4 20l5-1L20 8a2.1 2.1 0 0 0-4-4L5 15l-1 5Z',
  chat:'M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.5-3A7.5 7.5 0 1 1 20 11.5Z M9 12h.01m3.5 0h.01m3.5 0h.01',
  ticket:'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7Zm12 0v2m0 2v2m0 2v2',
  spark:'M12 2c1 6 3 8 9 10-6 1-8 3-9 9-2-6-4-8-10-9 6-2 8-4 10-10Z',
  school:'m2 9 10-5 10 5-10 5-10-5Zm4 2v6c4 3 8 3 12 0v-6m4-2v6',
  bag:'M5 8h14l2 12H3L5 8Zm4 1V6a3 3 0 0 1 6 0v3',
  house:'m3 11 9-7 9 7m-16-1v10h14V10M10 20v-6h4v6',
  copy:'M8 8h12v12H8zM4 16V4h12', check:'m5 12 4 4L19 6',
  info:'M12 11v5m0-8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  lock:'M6 11h12v9H6zM8 11V8a4 4 0 1 1 8 0v3',
  bolt:'m13 2-9 12h7l-1 8 10-12h-7l1-8Z', close:'m6 6 12 12M18 6 6 18',
  send:'m3 4 18 8-18 8 3-8-3-8Zm3 8h15'
  ,users:'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm10 10v-2a4 4 0 0 0-3-3.87m-1-12a4 4 0 0 1 0 7.75'
  ,book:'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z'
  ,compass:'m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12ZM22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z'
};
const icon = (name, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels = { achieved: '目标达成', partial: '部分达成', not_yet: '还没达成' };
const state = {
  apiKey: '', access: null, inviteError: '', inviteBusy: false,
  input: { sentence: '', audience: '老师', purpose: '请求', setting: '微信消息', context: '' },
  example: false, result: null, resultSource: null, resultInput: null, selected: 'recommended', rewriteBusy: false, rewriteError: '',
  chat: null, practiceError: '', copied: '', live: ''
  ,social:{adult:false,nickname:'',posts:[],rooms:[],room:null,roomDraft:'',roomCopied:false,filter:'all',error:'',busy:false,matchBusy:false}
};
const root = document.getElementById('app');
const route = () => ['rewrite', 'practice', 'stories', 'community'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
let view = route();

const nav = () => `<div class="app-shell"><aside class="sidebar">
  <a class="brand" href="#home" aria-label="友戏首页"><img src="/logo.svg" width="40" height="40" alt=""><span><b>友戏</b><small>YOUXI</small></span></a>
  <p class="sidebar-label">学习与表达</p><nav class="side-nav" aria-label="学习与表达">${[['home','compass','总览'],['rewrite','pen','改一句'],['practice','chat','单人练习']].map(([r,i,t])=>`<a href="#${r}" ${view===r?'aria-current="page"':''}>${icon(i,19)}<span>${t}</span></a>`).join('')}</nav>
  <p class="sidebar-label community-label">互动与社区</p><nav class="side-nav" aria-label="互动与社区"><a href="#stories" ${view==='stories'?'aria-current="page"':''}>${icon('book',19)}<span>多人剧情</span><small>开放</small></a><a href="#community" ${view==='community'?'aria-current="page"':''}>${icon('users',19)}<span>社区论坛</span><small>开放</small></a></nav>
  <div class="sidebar-note"><span>${icon('lock',16)}</span><p><b>隐私说明</b><br>练习正文默认不保存。AI 内容会经友戏转发给 DeepSeek，费用由你的账户承担。</p></div>
</aside><div class="workspace"><header class="topbar"><div><span class="topbar-kicker">YOUXI · 中文社交练习</span><span class="topbar-caption">在真实语境里，练习更自然的表达</span></div><button class="invite-button" data-action="invite" type="button">${icon('ticket',17)}<span>${state.apiKey?'已连接自己的 AI':'连接自己的 AI'}</span></button></header>`;
const footer = () => `<footer class="site-footer"><div class="footer-inner"><a class="footer-brand" href="#home">友戏 <span>YOUXI</span></a><p>面向成年人的中文表达与社交空间</p><span class="footer-note">${icon('lock',15)} 练习正文默认不保存</span></div></footer></div></div>`;
const privacy = () => `<p class="privacy">${icon('lock',16)}<span>请用化名，隐去真实姓名、联系方式等个人信息。<br>练习正文不会写入友戏的数据库或日志；AI 内容会经友戏转发给 DeepSeek，费用由你的账户承担。</span></p>`;
const stepArt = (kind) => ({
  line: '<svg class="step-art step-art-line" viewBox="0 0 250 112" role="img" aria-label="输入一句中文"><rect x="10" y="16" width="230" height="70" rx="16" fill="#dce7ff"/><path d="M26 37h112M26 53h76M26 69h134" stroke="#3152e8" stroke-width="6" stroke-linecap="round"/><circle cx="205" cy="52" r="19" fill="#ffcc4d"/><path d="m197 52 6 6 11-13" stroke="#263fd5" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M45 4v10m-5-5h10M177 94v12m-6-6h12" stroke="#ff6684" stroke-width="3" stroke-linecap="round"/></svg>',
  listen: '<svg class="step-art step-art-listen" viewBox="0 0 250 112" role="img" aria-label="理解不同语气"><path d="M28 81c0-31 21-55 48-55h79c27 0 48 24 48 55H28Z" fill="#ffcf4e"/><path d="M48 65c7-22 25-34 47-34h50c22 0 40 12 47 34" fill="#fff8e7" stroke="#263fd5" stroke-width="4" stroke-linecap="round"/><path d="M76 62h.1m40 0h.1m40 0h.1" stroke="#263fd5" stroke-width="7" stroke-linecap="round"/><path d="M97 76c8 8 17 8 25 0" stroke="#ff5e7a" stroke-width="4" stroke-linecap="round"/><path d="M38 25c-5-8-5-14 0-20m-12 28c-8-8-8-16-1-23m177 18c6-8 6-15 1-22m12 31c8-8 8-16 1-23" stroke="#2bc9a3" stroke-width="4" stroke-linecap="round"/></svg>',
  practice: '<svg class="step-art step-art-practice" viewBox="0 0 250 112" role="img" aria-label="在对话中练习"><rect x="22" y="18" width="116" height="69" rx="15" fill="#d7f3e7"/><rect x="112" y="26" width="116" height="69" rx="15" fill="#ffddd0"/><path d="M42 42h67M42 58h46M132 49h72M132 65h50" stroke="#263fd5" stroke-width="6" stroke-linecap="round"/><path d="m79 87-13 16 27-16m83 8-13 14 27-14" fill="#ff6684" stroke="#263fd5" stroke-width="3" stroke-linejoin="round"/><circle cx="25" cy="22" r="8" fill="#ff5e7a"/><circle cx="225" cy="94" r="8" fill="#2bc9a3"/></svg>'
})[kind];

const home = () => `<main id="main" tabindex="-1" class="wrap page dashboard">
  <section class="dashboard-heading"><div><div class="eyebrow section-kicker"><span></span> 友戏工作台 · 面向成年人的中文社交空间</div><h1>让每一次表达，<em>更贴近真实语境。</em></h1><p>从 AI 改写开始，在剧情里练习，再和真实的人交流。</p></div><div class="today-note"><span class="today-dot"></span><span>当前开放<br><b>AI 改写 · 单人练习</b></span></div></section>
  <section class="dashboard-section"><div class="section-heading"><div><h2>表达与练习</h2><p>从一句话开始，练到能自然接住对话。</p></div><span class="section-count">01 — 02</span></div>
  <div class="feature-grid"><article class="feature-card feature-rewrite"><div class="feature-meta"><span class="feature-icon">${icon('pen',22)}</span><span class="status-live">现已开放</span></div><p class="feature-index">01 / AI 写作助手</p><h3>改一句</h3><p class="feature-copy">输入或粘贴句子，补充对象、目的和场合。AI 会给出更自然的表达、语气解读与备选说法。</p><div class="feature-bottom"><span>可继续带入情景练习</span><a class="button primary" href="#rewrite">开始改写 ${icon('arrow',17)}</a></div></article>
  <article class="feature-card feature-practice"><div class="feature-meta"><span class="feature-icon">${icon('chat',22)}</span><span class="status-live">现已开放</span></div><p class="feature-index">02 / AI 角色练习</p><h3>练一场</h3><p class="feature-copy">选择校园、购物或租房场景，扮演其中一个角色。和 AI 多轮对话，结束后查看目标进度与具体建议。</p><div class="feature-bottom"><span>固定示例无需密钥</span><a class="button secondary" href="#practice">选择场景 ${icon('arrow',17)}</a></div></article></div></section>
  <section class="dashboard-section social-section"><div class="section-heading"><div><h2>剧情与社区</h2><p>和朋友一起演绎故事，也可以在社区里提问、分享和寻找队友。</p></div><span class="section-count">03 — 04</span></div>
  <div class="social-grid"><a class="social-card" href="#stories"><span class="social-icon">${icon('book',21)}</span><span><b>多人剧情游戏</b><small>选择角色，在旁白与分支剧情中和好友或匹配玩家共同对话。</small></span><span class="coming-label">进入 ${icon('arrow',16)}</span></a><a class="social-card" href="#community"><span class="social-icon">${icon('users',21)}</span><span><b>成年人社区论坛</b><small>发表看法、提出问题、分享经历，或发布组队需求寻找搭档。</small></span><span class="coming-label">进入 ${icon('arrow',16)}</span></a></div></section>
  </main>`;
const adultCheck = () => `<label class="adult-check"><input name="adult-consent" type="checkbox" ${state.social.adult?'checked':''}><span>我已年满 18 岁，并同意遵守社区公约。</span></label>`;
const socialError = () => state.social.error ? `<p class="error" role="alert">${icon('info',17)}<span>${esc(state.social.error)}</span></p>` : '';
const communityPage = () => {
  const visible=state.social.posts.filter(p=>state.social.filter==='all'||p.kind===state.social.filter);
  const kindLabels={discussion:'讨论',question:'提问',team:'寻找队友'};
  return `<main id="main" tabindex="-1" class="wrap page social-page"><div class="page-intro"><div class="eyebrow section-kicker"><span></span> 社区交流 · 面向成年人</div><h1>社区论坛</h1><p>分享观点、提出问题，或发布组队需求寻找一起练习的伙伴。</p></div>
  <div class="social-layout"><section class="social-feed"><form id="post-form" class="panel compose-panel"><div class="panel-heading"><span class="icon-tile blue">${icon('pen',21)}</span><div><h2>发布一条内容</h2><p>请避免公开联系方式和可识别个人身份的信息。</p></div></div><div class="compose-controls"><label>内容类型<select name="kind"><option value="discussion">分享讨论</option><option value="question">提出问题</option><option value="team">寻找队友</option></select></label><label>显示昵称<input name="author" maxlength="24" required placeholder="例如：小林" value="${esc(state.social.nickname)}"></label></div><label for="post-body">写下你的内容</label><textarea id="post-body" name="body" rows="3" maxlength="1500" required placeholder="你想分享什么，或者希望大家帮你解决什么？"></textarea>${adultCheck()}${socialError()}<button class="button primary" type="submit" ${!state.social.adult||state.social.busy?'disabled':''}>${state.social.busy?'正在发布…':'发布到社区'} ${icon('arrow',16)}</button></form>
  <div class="feed-toolbar"><div><h2>最新交流</h2><p>帖子会公开显示昵称与内容。</p></div><div class="feed-filters">${[['all','全部'],['discussion','讨论'],['question','提问'],['team','组队']].map(([key,label])=>`<button type="button" data-action="filter-posts" data-filter="${key}" class="${state.social.filter===key?'selected':''}">${label}</button>`).join('')}</div></div>
  ${state.social.posts.length?visible.map(post=>`<article class="panel post-card"><div class="post-top"><span class="post-kind">${kindLabels[post.kind]}</span><span class="post-date">${new Date(post.created).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</span>${post.own?`<button class="text-button report-button" type="button" data-action="delete-post" data-id="${post.id}">删除</button>`:`<button class="text-button report-button" type="button" data-action="report-post" data-id="${post.id}">举报</button>`}</div><p class="post-author">${esc(post.author)}</p><p class="post-body">${esc(post.body)}</p><div class="comment-list">${post.comments.map(c=>`<p><b>${esc(c.author)}</b> ${esc(c.body)}</p>`).join('')}</div><form class="comment-form" data-post-id="${post.id}"><input name="author" maxlength="24" required placeholder="你的昵称" value="${esc(state.social.nickname)}"><input name="body" maxlength="700" required placeholder="写一条回复"><button class="text-button" type="submit" ${!state.social.adult?'disabled':''}>回复 ${icon('arrow',15)}</button></form></article>`).join(''):'<div class="empty-feed"><span class="feature-icon">'+icon('chat',22)+'</span><h3>这里还没有内容</h3><p>发布第一个问题、讨论或组队邀请，开启交流。</p></div>'}</section>
  <aside class="gradient-panel community-gradient"><span class="gradient-kicker">YOUXI COMMUNITY</span><h2>让交流从真实问题开始。</h2><p>分享表达困惑，讨论不同语境，也可以发起组队邀请，把线上交流带进一场剧情练习。</p><div class="gradient-divider"></div><h3>社区公约</h3><ul><li>年满 18 岁后参与发布和回复</li><li>尊重他人，避免骚扰和歧视</li><li>不公开真实姓名、地址或联系方式</li><li>使用举报入口反馈不当内容</li></ul><a href="#stories" class="gradient-link">去剧情房间找伙伴 ${icon('arrow',17)}</a></aside></div></main>`;
};
const storyPresets = {
  bookstore:{title:'雨夜旧书店',setting:'都市奇遇',role:'书店店主',opening:'旁白：雨水敲打着旧书店的玻璃门。打烊前，一位陌生人匆匆走进来，递给你一本没有署名的旧书，说这本书里藏着一封写给你的信。'},
  reunion:{title:'多年后的重逢',setting:'现实社交',role:'先到的老同学',opening:'旁白：大学毕业后的第一次同学聚会，大家围坐在餐桌旁。多年没见的朋友刚刚推门进来，你们发现彼此都记得一件当年没有说完的事。'},
  apartment:{title:'合租第一天',setting:'合租日常',role:'新搬来的室友',opening:'旁白：搬进合租公寓的第一天，你在客厅遇到另一位室友。厨房的水龙头正在漏水，桌上还留着一张没有署名的便条。'}
};
const storiesPage = () => {
  if (state.social.room) return roomPage();
  return `<main id="main" tabindex="-1" class="wrap page social-page"><div class="page-intro"><div class="eyebrow section-kicker"><span></span> 多人互动 · 旁白与共同选择</div><h1>多人剧情</h1><p>创建自己的故事，邀请好友用房间码加入；也可以进入随机组队，与其他玩家共同推进剧情。</p></div>
  <div class="social-layout story-layout"><section class="story-main"><form id="room-form" class="panel compose-panel"><div class="panel-heading"><span class="icon-tile mint">${icon('book',22)}</span><div><h2>创建剧情房间</h2><p>写下开场旁白，选定角色后即可邀请其他人加入。</p></div></div><div class="compose-controls"><label>你的昵称<input name="author" maxlength="24" required placeholder="例如：小林" value="${esc(state.social.nickname)}"></label><label>你扮演的角色<input name="role" maxlength="32" required placeholder="例如：刚搬来的邻居"></label></div><label>故事标题<input name="title" maxlength="60" required placeholder="例如：雨夜的旧书店"></label><label>故事开场旁白<textarea name="opening" rows="3" maxlength="500" required placeholder="交代时间、地点和眼前发生的事，让其他玩家有机会接续剧情。"></textarea></label><div class="compose-controls"><label>故事背景<input name="setting" maxlength="40" required placeholder="都市悬疑、校园日常、奇幻冒险…"></label><label>房间人数<select name="capacity"><option value="2">2 人</option><option value="3">3 人</option><option value="4">4 人</option></select></label></div>${adultCheck()}${socialError()}<button class="button primary" type="submit" ${!state.social.adult||state.social.busy?'disabled':''}>${state.social.busy?'正在创建…':'创建并进入房间'} ${icon('arrow',16)}</button></form>
  <section class="preset-section"><div class="feed-toolbar"><div><h2>从现成剧情开始</h2><p>选一个开场，再编辑角色或补充自己的设定。</p></div></div><div class="preset-grid">${Object.entries(storyPresets).map(([id,preset])=>`<article class="panel preset-card"><span class="post-kind">${esc(preset.setting)}</span><h3>${esc(preset.title)}</h3><p>${esc(preset.opening)}</p><button class="text-button" type="button" data-action="use-story" data-id="${id}">使用这个开场 ${icon('arrow',15)}</button></article>`).join('')}</div></section>
  <div class="open-rooms"><div class="feed-toolbar"><div><h2>等待加入的房间</h2><p>用房间码邀请朋友，也可以直接加入公开房间。</p></div><button class="text-button" type="button" data-action="refresh-rooms">刷新 ${icon('arrow',15)}</button></div>${state.social.rooms.length?state.social.rooms.map(room=>`<article class="panel room-card"><div><span class="post-kind">${room.playerCount} / ${room.capacity} 位玩家</span><h3>${esc(room.title)}</h3><p>${esc(room.setting)} · ${esc(room.opening)}</p></div><button class="button secondary" type="button" data-action="join-room" data-code="${room.code}" ${!state.social.adult?'disabled':''}>选择角色并加入 ${icon('arrow',16)}</button></article>`).join(''):'<p class="empty-rooms">暂时没有公开房间。你可以创建一个，或开始随机匹配。</p>'}</div></section>
  <aside class="gradient-panel story-gradient"><span class="gradient-kicker">PLAY TOGETHER</span><h2>故事由每个人共同写下。</h2><p>每个房间都有开场旁白、玩家角色和对话记录。邀请好友时，把房间码分享给对方即可。</p><div class="match-block"><span class="match-spark">${icon('users',20)}</span><div><b>随机匹配</b><small>加入正在等待的玩家，或创建一个新的匹配房间。</small></div></div><button class="button gradient-button" type="button" data-action="random-match" ${!state.social.adult||state.social.matchBusy?'disabled':''}>${state.social.matchBusy?'正在寻找队友…':'随机寻找队友'} ${icon('arrow',17)}</button><form id="join-code-form" class="join-code-form"><label for="room-code">通过房间码加入</label><input id="room-code" name="code" maxlength="8" required placeholder="8 位房间码"><input name="author" maxlength="24" required placeholder="你的昵称" value="${esc(state.social.nickname)}"><input name="role" maxlength="32" required placeholder="选择你的角色"><button class="button gradient-button" type="submit" ${!state.social.adult||state.social.busy?'disabled':''}>加入房间 ${icon('arrow',16)}</button></form>${adultCheck()}<p class="gradient-small">请勿在剧情内容中交换真实联系方式。</p></aside></div></main>`;
};
const roomPage = () => {
  const room=state.social.room;
  return `<main id="main" tabindex="-1" class="wrap page social-page"><button class="text-button back" type="button" data-action="leave-room">← 返回剧情大厅</button><div class="room-heading"><div><div class="eyebrow section-kicker"><span></span> ${esc(room.setting)}</div><h1>${esc(room.title)}</h1><p>你正在扮演 <b>${esc(room.myRole||'故事参与者')}</b></p></div><div class="room-code"><small>邀请好友使用房间码</small><b>${esc(room.code)}</b><button class="text-button" type="button" data-action="copy-room">${state.social.roomCopied?'已复制':'复制房间码'} ${icon('copy',15)}</button></div></div><div class="room-layout"><section class="panel room-conversation"><div class="room-playerbar">${room.players.map(p=>`<span class="player-pill">${esc(p.name)} · ${esc(p.role)}</span>`).join('')}<span class="player-count">${room.players.length} / ${room.capacity} 人</span></div><div class="story-log" id="story-log" role="log" aria-label="剧情对话">${room.messages.map(m=>`<article class="story-message ${m.kind==='narration'?'narration-message':''}"><span>${m.kind==='narration'?'旁白':esc(m.author)}</span><p>${esc(m.body)}</p></article>`).join('')}</div><form id="story-message-form" class="story-message-form"><label for="story-reply">接续剧情</label><div><textarea id="story-reply" name="body" rows="2" maxlength="500" required placeholder="以你的角色身份回应，或补充下一段剧情…">${esc(state.social.roomDraft)}</textarea><button class="button primary" type="submit" ${!state.social.adult||state.social.busy?'disabled':''}>发送 ${icon('send',17)}</button></div>${socialError()}</form></section><aside class="gradient-panel room-gradient"><span class="gradient-kicker">IN THIS STORY</span><h2>共同决定下一步。</h2><p>${esc(room.opening)}</p><div class="gradient-divider"></div><h3>玩家目标</h3><p>尊重其他玩家的选择，轮流推进场景。剧情内容由参与者共同创作。</p>${adultCheck()}<button class="button gradient-button" type="button" data-action="refresh-room">更新对话 ${icon('arrow',16)}</button></aside></div></main>`;
};
const intro = (index, title, en, description) => `<div class="page-intro"><div class="eyebrow section-kicker"><span></span> ${index} &nbsp;/&nbsp; ${en}</div><h1>${title}</h1><p>${description}</p></div>`;
const options = (list, value) => list.map(v => `<option ${v===value ? 'selected' : ''}>${v}</option>`).join('');
const error = (text) => text ? `<p class="error" role="alert">${icon('info',18)}<span>${esc(text)}</span></p>` : '';
const demoChip = () => `<span class="chip demo-chip">${icon('bolt',14)} 固定示例 · 非 AI</span>`;
const rewrite = () => `<main id="main" tabindex="-1" class="wrap page">
  ${intro('01','改一句','REWRITE A LINE','先看看对方可能怎么听，再决定这句话怎么说。')}
  <div class="work-grid">
  <section class="panel"><div class="panel-heading"><span class="icon-tile blue">${icon('pen')}</span><div><h2>你想说什么？</h2><p>写下你原本打算说的话。</p></div></div>
  <form id="rewrite-form"><label for="sentence">原句 <span>Original line</span></label><textarea id="sentence" name="sentence" rows="3" maxlength="500" required placeholder="例如：老师，你快点给我发推荐信">${esc(state.input.sentence)}</textarea>
    <div class="select-grid"><div><label for="audience">对话对象</label><select id="audience" name="audience">${options(audiences,state.input.audience)}</select></div><div><label for="purpose">沟通目的</label><select id="purpose" name="purpose">${options(purposes,state.input.purpose)}</select></div><div><label for="setting">场合</label><select id="setting" name="setting">${options(settings,state.input.setting)}</select></div></div>
    <label for="context">补充背景 <span>选填</span></label><textarea id="context" name="context" rows="2" maxlength="700" placeholder="例如：上周和老师谈过推荐信，想知道现在进度如何。">${esc(state.input.context)}</textarea>
    ${privacy()}${error(state.rewriteError)}<div class="panel-actions"><button type="submit" class="button primary" ${state.rewriteBusy ? 'disabled' : ''}>${icon('spark',18)} ${state.rewriteBusy ? '正在改写…' : '看看怎么说'} <span class="inline-en">Rewrite</span></button><button type="button" class="text-button" data-action="example" ${state.rewriteBusy ? 'disabled' : ''}>试试固定示例 ${icon('up',15)}</button></div>
  </form></section>
  <section class="panel result-panel" aria-label="改写结果">${state.result ? result() : `<div class="empty-state"><span class="icon-tile peach">${icon('chat',28)}</span><h2>${state.rewriteBusy ? '正在斟酌这句话…' : '这里会出现推荐说法'}</h2><p>你会看到原句可能给人的感觉，以及怎样说更贴合场合。</p><button class="text-button" type="button" data-action="example" ${state.rewriteBusy ? 'disabled' : ''}>先看看固定示例 ${icon('arrow',17)}</button></div>`}</section>
  </div>
</main>`;
function result() {
  const r = state.result;
  return `<div id="rewrite-result" tabindex="-1"><div class="panel-heading result-heading"><span class="icon-tile peach">${icon('spark')}</span><div><h2>${r.alreadySuitable ? '原句已经合适' : '可以这样说'}</h2><p>推荐说法 · Suggested line</p></div>${state.resultSource==='demo' ? demoChip() : ''}</div>
    <blockquote class="recommend">${esc(r.recommended)}</blockquote><button type="button" class="text-button" data-action="copy" data-key="recommended">${icon(state.copied==='recommended'?'check':'copy',17)} ${state.copied==='recommended'?'已复制':'复制推荐说法'}</button>${state.copied==='unavailable' ? '<p class="hint" role="status">复制未成功，请选中推荐说法并手动复制。</p>' : ''}
    <dl class="explainer"><dt>对方可能怎么听</dt><dd>${esc(r.listening)}</dd><dt>为什么适合这个场合</dt><dd>${esc(r.changes)}</dd></dl>
    <fieldset class="choices"><legend>选一句带去练习</legend><label><input type="radio" name="selection" value="recommended" ${state.selected==='recommended'?'checked':''}> 推荐说法</label><label><input type="radio" name="selection" value="alternative" ${state.selected==='alternative'?'checked':''}> 备选：${esc(r.alternative)}</label><p>${esc(r.condition)}</p></fieldset>
    <button class="button primary" type="button" data-action="handoff">带这句话去练习 ${icon('arrow',19)}</button>
  </div>`;
}
const practice = () => `<main id="main" tabindex="-1" class="wrap page">
  ${intro('02','练一场','ROLE-PLAY','在校园和日常场景里练一轮，试着把想说的话说出来。')}
  ${!state.chat ? `<div class="scenario-grid">${Object.entries(scenarios).filter(([id])=>id!=='custom').map(([id,s]) => `<article class="panel scenario"><span class="icon-tile ${s.color}">${icon(s.icon,25)}</span><h2>${s.title}</h2><p class="scenario-en">${s.en}</p><p class="role"><b>你</b> ${s.user}<span>·</span><b>AI</b> ${s.ai}</p><p class="scenario-goal">${s.goal}</p><button class="button secondary" type="button" data-action="start" data-id="${id}">开始练习 <span class="inline-en">Start</span> ${icon('arrow',17)}</button></article>`).join('')}</div>
  <div class="practice-demo">${icon('bolt',20)}<p>还没有 API Key？可以先走一遍<b>给老师发消息</b>的固定对话。</p><button class="text-button" type="button" data-action="demo-practice">试玩固定对话 ${icon('arrow',17)}</button></div>${error(state.practiceError)}${privacy()}` : chatView()}
  </main>`;
function chatView() {
  const c = state.chat, s = scenarios[c.id];
  const partner = c.seed?.audience && c.seed.audience !== '其他' ? c.seed.audience : s.ai;
  const user = c.id==='custom' ? ({老师:'学生',同学:'同学',房东:'租客',店员:'顾客'})[partner] || '学习者' : s.user;
  const goal = c.seed ? `在「${c.seed.setting}」里，向${partner}自然地表达想法（${c.seed.purpose}）。` : s.goal;
  return `<button class="text-button back" type="button" data-action="back" ${c.busy?'disabled':''}>← 返回场景</button>
  <div class="chat-grid"><aside class="panel chat-side"><span class="icon-tile ${s.color}">${icon(s.icon,25)}</span><h2>${s.title}</h2><p class="role"><b>你</b> ${user}<span>·</span><b>${c.demo?'示例':'AI'}</b> ${esc(partner)}</p><h3>本场目标</h3><p>${esc(goal)}</p>
    ${c.seed ? `<div class="seed"><h3>从改写带来的说法</h3><p>${esc(c.seed.line)}</p><button type="button" class="text-button" data-action="use-seed" ${c.demo||c.feedback||c.busy?'disabled':''}>${icon('pen',16)} 放到输入框</button></div>`: ''}
    ${privacy()}</aside>
    <section class="panel chat-panel" aria-label="情景对话"><div class="chat-head"><div><h2>对话练习</h2><p>${c.index} / ${c.demo?demoPractice.turns.length:8} 轮</p></div>${c.demo ? demoChip() : `<span class="chip ai-chip"><i></i> AI 角色扮演</span>`}</div>
      <div class="messages" id="messages" role="log" aria-label="对话消息" tabindex="0">${c.messages.map(m => `<div class="message ${m.role==='user'?'mine':'theirs'}"><span class="message-role">${m.role==='user'?'你':esc(partner)}</span><p>${esc(m.text)}</p></div>`).join('')}${c.busy==='turn' ? '<p class="chat-wait">对方正在回复…</p>' : ''}</div>
      <div class="chat-tools">${c.feedback ? `<div class="feedback" id="feedback" tabindex="-1"><span class="chip ai-chip">${esc(labels[c.feedback.outcome])}</span><h3>练习反馈</h3><p>${esc(c.feedback.summary)}</p><h4>下次可以试试</h4><p>${esc(c.feedback.tip)}</p></div><button class="button secondary" type="button" data-action="back">再选一场 ${icon('arrow',17)}</button>` : `<div class="chat-tool-row"><button class="text-button" type="button" data-action="hint" ${c.busy?'disabled':''}>${icon('spark',16)} 给我一点提示 <span class="inline-en">Hint</span></button><button class="text-button" type="button" data-action="finish" ${c.busy?'disabled':''}>${c.busy==='finish'?'正在生成…':'结束并看反馈'}</button></div>
      ${c.hint ? `<p class="hint" role="status">${esc(c.hint)}</p>` : ''}${c.index>=8 ? '<p class="hint">已完成 8 轮，请结束并查看反馈。</p>' : ''}${error(state.practiceError)}
      ${c.demo ? `<p class="demo-note">这是预写对话，点下面的示例台词继续，不会发送 AI 请求。</p>${c.draft ? `<button class="button secondary demo-line" type="button" data-action="demo-send">${esc(c.draft)} ${icon('send',18)}</button>` : ''}` : `<form id="chat-form" class="chat-form"><label class="sr-only" for="chat-input">你的回复</label><textarea id="chat-input" name="reply" rows="2" maxlength="500" placeholder="输入你的回复…" required ${c.busy||c.index>=8?'disabled':''}>${esc(c.draft)}</textarea><button class="button primary" type="submit" ${c.busy||c.index>=8?'disabled':''}>${icon('send',18)} 发送 <span class="inline-en">Send</span></button></form>`}`}</div>
    </section></div>`;
}

function render({ focus, scroll = false } = {}) {
  const previous = document.activeElement;
  const focusAction = previous?.dataset?.action;
  const matching = previous?.dataset?.key ?? previous?.dataset?.id ?? '';
  const id = previous?.id;
  const selectedText = typeof previous?.selectionStart === 'number' ? [previous.selectionStart,previous.selectionEnd] : null;
  const oldMessages = document.getElementById('messages');
  const atBottom = !oldMessages || oldMessages.scrollHeight-oldMessages.clientHeight-oldMessages.scrollTop < 32;
  const oldScroll = oldMessages?.scrollTop || 0;
  root.innerHTML = nav()+(view==='home'?home():view==='rewrite'?rewrite():view==='practice'?practice():view==='community'?communityPage():storiesPage())+footer()+`<div class="sr-only" role="status">${esc(state.live)}</div>`;
  let target = focus ? document.getElementById(focus) : id ? document.getElementById(id) : null;
  if (!focus && !target && focusAction) target = [...root.querySelectorAll('[data-action]')].find(e => e.dataset.action===focusAction && (e.dataset.key??e.dataset.id??'')===matching && !e.disabled);
  if (target) { target.focus({preventScroll: !scroll}); if (!focus && selectedText) target.setSelectionRange?.(...selectedText); }
  const messages = document.getElementById('messages');
  if (messages) messages.scrollTop = atBottom ? messages.scrollHeight : oldScroll;
}
function go(next) {
  const old = view;
  if (location.hash !== `#${next}`) location.hash = next;
  view = next;
  if (old!==next) window.scrollTo(0,0);
  render({focus: old!==next?'main':undefined});
  if (next==='community') refreshPosts().catch(e=>{state.social.error=e.message;render();});
  if (next==='stories') refreshRooms().catch(e=>{state.social.error=e.message;render();});
}
window.addEventListener('hashchange', () => { if (view!==route()) go(route()); });
document.querySelector('.skip').addEventListener('click', e=>{e.preventDefault(); document.getElementById('main').focus();});

const dialog = document.createElement('dialog');
dialog.id='invite-dialog';
dialog.setAttribute('aria-labelledby','invite-title');
document.body.append(dialog);
let afterInvite = null;
let opener = null;
function inviteDialog() {
  dialog.innerHTML = '<div class="dialog-inner"><h2 id="invite-title">连接自己的 DeepSeek</h2><button type="button" class="text-button" data-action="close">关闭</button><p>模型费用由你的 DeepSeek 账户余额支付。请在 <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noopener noreferrer">DeepSeek 开放平台</a> 创建专用密钥并确认余额。</p><p>密钥只保留在当前页面内存中，刷新或关闭后清除。每次调用通过 HTTPS 临时传给友戏服务器，再转发给 DeepSeek，不写入数据库或日志。改写、对话、提示和 AI 反馈都会消耗模型用量。</p>'+(state.apiKey?'<p class="hint">已连接，首次调用时由 DeepSeek 校验密钥。</p><button type="button" class="text-button" data-action="disconnect-key">断开并清除密钥</button>':'')+error(state.inviteError)+'<form id="invite-form"><label for="invite-code">DeepSeek API Key</label><input id="invite-code" name="code" type="password" minlength="16" maxlength="256" required autocomplete="off" autocapitalize="none" spellcheck="false"><label class="adult-check"><input name="key-consent" type="checkbox" required><span>我同意上述密钥传递方式，并使用自己的账户支付模型费用。</span></label><button class="button primary" type="submit">连接自己的 AI</button></form></div>';
}
function openInvite(next = null) {
  afterInvite = next;
  opener = document.activeElement;
  state.inviteError = '';
  inviteDialog();
  if (!dialog.open) dialog.showModal();
  document.getElementById('invite-code')?.focus();
}
dialog.addEventListener('close', () => { afterInvite = null; opener?.focus(); });
async function request(path, payload) {
  let response, data;
  try {
    response = await fetch('/api/'+path, payload === undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json',...(['rewrite','practice'].includes(path)&&state.apiKey?{'X-Youxi-API-Key':state.apiKey}:{})},body:JSON.stringify(payload)});
    data = await response.json();
  } catch { throw new Error('暂时连不上友戏，请检查网络后再试。'); }
  if (!response.ok) { const e = new Error(data.message || '请求没有成功，请稍后重试。'); e.code=data.code; throw e; }
  return data;
}
async function loadSocial() {
  try {
    const session=await request('social/session'); state.social.adult=session.adult;
    const [posts,rooms]=await Promise.all([request('social/posts'),request('social/rooms')]);
    state.social.posts=posts.posts; state.social.rooms=rooms.rooms; state.social.error='';
  } catch(e) { state.social.error=e.message; }
  if (view==='community'||view==='stories') render();
}
async function refreshPosts() {
  const data=await request('social/posts'), changed=JSON.stringify(state.social.posts)!==JSON.stringify(data.posts);
  state.social.posts=data.posts; if (changed) render();
}
async function refreshRooms() {
  const data=await request('social/rooms'), changed=JSON.stringify(state.social.rooms)!==JSON.stringify(data.rooms);
  state.social.rooms=data.rooms; if (changed) render();
}
async function refreshRoom() {
  if (!state.social.room) return;
  const data=await request(`social/rooms/${state.social.room.code}`), changed=JSON.stringify(state.social.room)!==JSON.stringify(data.room);
  state.social.room=data.room; if (changed) render();
}
async function joinRoom(code, author, role) {
  state.social.error=''; state.social.busy=true; render();
  try {
    const data=await request(`social/rooms/${encodeURIComponent(code)}/join`,{author,role});
    state.social.nickname=author; state.social.room=data.room; state.social.roomDraft=''; state.social.roomCopied=false; go('stories');
  } catch(e) { state.social.error=e.message; }
  finally { state.social.busy=false; render(); }
}
async function confirmAdult(checkbox) {
  if (!checkbox.checked) { state.social.error='社区发帖、回复和剧情互动需要确认年满 18 岁。'; render(); return; }
  try { await request('social/attest',{accepted:true}); state.social.adult=true; state.social.error=''; }
  catch(e) { state.social.adult=false; state.social.error=e.message; }
  render();
}
function rememberName(name) { if (name) state.social.nickname=name; }
function guarded(next, onError) {
  if (state.access?.aiConfigured === false) { onError('当前站点尚未配置 AI 服务。你可以先体验固定示例。'); return; }
  if (!state.apiKey) { openInvite(() => guarded(next, onError)); return; }
  return next();
}
function loadExample() {
  state.input = {...exampleInput}; state.example = true; state.result = exampleResult; state.resultSource='demo'; state.resultInput={...exampleInput}; state.selected = 'recommended'; state.rewriteError = ''; state.copied = '';
  go('rewrite'); render({focus:'rewrite-result',scroll:true});
}
async function runRewrite() {
  if (state.rewriteBusy) return;
  state.rewriteError='';
  if (state.example && Object.keys(exampleInput).every(k=>state.input[k]===exampleInput[k])) { loadExample(); return; }
  await guarded(async () => {
    const input = {...state.input};
    state.rewriteBusy = true; state.result = null; state.live='正在改写。'; render();
    let focus;
    try { state.result=await request('rewrite', input); state.resultSource='ai'; state.resultInput=input; state.selected='recommended'; state.copied=''; state.live='改写完成。'; focus='rewrite-result'; }
    catch (e) {
      if (['API_KEY_REQUIRED','API_KEY_INVALID'].includes(e.code) && view==='rewrite') { state.apiKey=''; openInvite(runRewrite); }
      else state.rewriteError=e.message;
      state.live='';
    } finally { state.rewriteBusy=false; render({focus:view==='rewrite'?focus:undefined,scroll:!!focus}); }
  }, msg => { state.rewriteError=msg; render(); });
}
function initChat(id, seed, demo) {
  const s = scenarios[id];
  const opening = seed && id==='custom' && seed.setting==='邮件' ? '你好，你想在邮件里和我沟通什么？' : s.opening;
  state.chat = {id,seed,demo,messages:[{role:'assistant',text:opening}],draft:seed?.line || (demo?s.starter:''), hint:'',feedback:null,busy:null,index:0};
  state.practiceError=''; go('practice');
  if (!demo) render({focus:'chat-input'});
}
function start(id, seed = null, demo = false) {
  if (demo) { initChat(id,seed,true); return; }
  guarded(() => initChat(id,seed,false), msg => { if (view==='rewrite') state.rewriteError=msg; else state.practiceError=msg; render(); });
}
async function chatAction(action) {
  const c = state.chat;
  if (!c || c.busy || c.feedback || (action==='turn' && (!c.draft.trim() || c.index>=8))) return;
  state.practiceError='';
  if (c.demo) {
    if (action==='turn' && c.index<demoPractice.turns.length) {
      const turn = demoPractice.turns[c.index++];
      c.messages.push({role:'user',text:c.draft},{role:'assistant',text:turn.reply}); c.draft=turn.next; c.hint='';
    } else if (action==='hint') c.hint=(c.index===0 && c.seed?.line===exampleResult.alternative ? '这句直接确认预计时间。例句的进度没有说出口；若你也要问进度，可以选推荐说法。' : demoPractice.turns[c.index]?.hint) || '你已经确认了时间，可以点「结束并看反馈」。';
    else if (action==='finish') {
      const shortLine=c.seed?.line===exampleResult.alternative;
      c.feedback=shortLine && c.index>0 ? {outcome:'partial',summary:c.index===2?'你确认了预计发送时间，但没有问目前的进度。':'你问了预计发送时间，但还没确认时间，也没有问目前的进度。',tip:'如果也想问进度，可以加上「想问一下推荐信目前的进度」。'} : c.index===2 ? demoPractice.feedback : c.index===1 ? demoPractice.partial : demoPractice.notYet;
    }
    render({focus:c.feedback?'feedback':undefined}); return;
  }
  if (action==='finish' && c.index===0) {
    c.feedback={outcome:'not_yet',summary:'你还没有发送消息，暂时无法判断沟通目标。',tip:'可以先说清楚你想和对方商量什么。'}; render({focus:'feedback'}); return;
  }
  await guarded(async () => {
    const messages=[...c.messages];
    if (action==='turn') messages.push({role:'user',text:c.draft.trim()});
    c.busy=action; render();
    let focus;
    try {
      const data=await request('practice',{action, scenario:c.id, seed:c.seed, messages});
      if (action==='turn') { c.messages=[...messages,{role:'assistant',text:data.reply}]; c.draft=''; c.hint=''; c.index++; focus='chat-input'; }
      else if (action==='hint') c.hint=data.hint;
      else { c.feedback=data; focus='feedback'; }
    } catch(e) {
      if (['API_KEY_REQUIRED','API_KEY_INVALID'].includes(e.code) && view==='practice') { state.apiKey=''; openInvite(()=>chatAction(action)); }
      else state.practiceError=e.message;
      if (action==='turn') focus='chat-input';
    } finally { c.busy=null; render({focus:state.chat===c&&view==='practice'?focus:undefined}); }
  }, msg => {state.practiceError=msg;render();});
}

root.addEventListener('input', e => {
  if (e.target.form?.id==='rewrite-form') { state.input[e.target.name]=e.target.value; if (e.target.value!==exampleInput[e.target.name]) state.example=false; }
  if (e.target.id==='chat-input' && state.chat) state.chat.draft=e.target.value;
  if (e.target.name==='author') rememberName(e.target.value);
  if (e.target.id==='story-reply') state.social.roomDraft=e.target.value;
});
root.addEventListener('change',e=>{
  if (e.target.name==='selection') state.selected=e.target.value;
  if (e.target.name==='adult-consent') confirmAdult(e.target);
});
root.addEventListener('submit', e=>{
  e.preventDefault();
  if (e.target.id==='hero-form') {
    const sentence=e.target.elements.heroSentence.value.trim();
    if (!sentence) return;
    state.input={...state.input,sentence}; state.example=false; state.result=null; state.resultSource=null; state.rewriteError=''; go('rewrite'); render({focus:'sentence'});
  }
  if (e.target.id==='rewrite-form') runRewrite();
  if (e.target.id==='chat-form') chatAction('turn');
  if (e.target.id==='post-form') {
    const form=e.target, data=Object.fromEntries(new FormData(form));
    e.preventDefault();
    state.social.busy=true; state.social.error=''; render();
    request('social/posts',data).then(()=>{rememberName(data.author);return refreshPosts();}).catch(error=>{state.social.error=error.message;}).finally(()=>{state.social.busy=false;render();});
  }
  if (e.target.classList.contains('comment-form')) {
    e.preventDefault(); const form=e.target, data=Object.fromEntries(new FormData(form)), postId=form.dataset.postId;
    request(`social/posts/${postId}/comments`,data).then(result=>{rememberName(data.author);state.social.posts=state.social.posts.map(post=>post.id===result.post.id?result.post:post);render();}).catch(error=>{state.social.error=error.message;render();});
  }
  if (e.target.id==='room-form') {
    e.preventDefault(); const data=Object.fromEntries(new FormData(e.target)); data.capacity=Number(data.capacity);
    state.social.busy=true; state.social.error=''; render();
    request('social/rooms',data).then(result=>{rememberName(data.author);state.social.room=result.room;state.social.roomDraft='';go('stories');}).catch(error=>{state.social.error=error.message;}).finally(()=>{state.social.busy=false;render();});
  }
  if (e.target.id==='join-code-form') {
    e.preventDefault(); const data=Object.fromEntries(new FormData(e.target)); joinRoom(data.code,data.author,data.role);
  }
  if (e.target.id==='story-message-form') {
    e.preventDefault(); const body=new FormData(e.target).get('body');
    if (!state.social.room) return;
    state.social.busy=true; state.social.error='';
    request(`social/rooms/${state.social.room.code}/messages`,{body}).then(result=>{state.social.room=result.room;state.social.roomDraft='';}).catch(error=>{state.social.error=error.message;}).finally(()=>{state.social.busy=false;render();});
  }
});
root.addEventListener('click', async e => {
  const b=e.target.closest('[data-action]'); if (!b) return;
  if (b.dataset.action==='go-home') { go('home'); return; }
  switch (b.dataset.action) {
    case 'filter-posts': state.social.filter=b.dataset.filter; render(); break;
    case 'refresh-rooms': refreshRooms().catch(error=>{state.social.error=error.message;render();}); break;
    case 'refresh-room': refreshRoom().catch(error=>{state.social.error=error.message;render();}); break;
    case 'leave-room': state.social.room=null; state.social.roomDraft=''; go('stories'); break;
    case 'join-room': {
      const input=document.getElementById('room-code');
      if (input) { input.value=b.dataset.code; input.focus(); input.scrollIntoView({behavior:'smooth',block:'center'}); }
      break;
    }
    case 'use-story': {
      const preset=storyPresets[b.dataset.id], form=document.getElementById('room-form');
      if (!preset||!form) break;
      for (const field of ['title','setting','opening','role']) form.elements[field].value=preset[field];
      form.scrollIntoView({behavior:'smooth',block:'start'});
      form.elements.author.focus({preventScroll:true});
      break;
    }
    case 'random-match': {
      state.social.matchBusy=true; state.social.error=''; render();
      request('social/match',{author:state.social.nickname||'新玩家'}).then(result=>{state.social.room=result.room;state.social.roomDraft='';go('stories');}).catch(error=>{state.social.error=error.message;}).finally(()=>{state.social.matchBusy=false;render();});
      break;
    }
    case 'copy-room':
      if (state.social.room) navigator.clipboard.writeText(state.social.room.code).then(()=>{state.social.roomCopied=true;render();}).catch(()=>{state.social.error='复制没有成功，请手动复制房间码。';render();});
      break;
    case 'report-post': {
      const reason=window.prompt('请简要说明举报原因');
      if (reason?.trim()) request(`social/posts/${b.dataset.id}/reports`,{reason}).then(()=>{state.social.error='举报已收到，感谢反馈。';render();}).catch(error=>{state.social.error=error.message;render();});
      break;
    }
    case 'delete-post': {
      if (!window.confirm('确定删除这条帖子及其回复吗？')) break;
      fetch(`/api/social/posts/${b.dataset.id}`,{method:'DELETE'}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.message||'删除失败');return refreshPosts();}).catch(error=>{state.social.error=error.message;render();});
      break;
    }
    case 'example': loadExample(); break;
    case 'invite': openInvite(); break;
    case 'start': start(b.dataset.id); break;
    case 'demo-practice': start('teacher',null,true); break;
    case 'handoff': { if (!state.result) break; const input=state.resultInput; const seed={audience:input.audience,purpose:input.purpose,setting:input.setting,context:input.context,line:state.result[state.selected]}; start(state.resultSource==='demo'?'teacher':'custom',seed,state.resultSource==='demo'); break; }
    case 'back': state.chat=null; state.practiceError=''; render({focus:'main'}); break;
    case 'use-seed': state.chat.draft=state.chat.seed.line; render({focus:'chat-input'}); break;
    case 'hint': case 'finish': chatAction(b.dataset.action); break;
    case 'demo-send': chatAction('turn'); break;
    case 'copy':
      try { await navigator.clipboard.writeText(state.result[b.dataset.key]); state.copied=b.dataset.key; state.live='已复制。'; }
      catch { state.live=''; state.copied='unavailable'; }
      render(); break;
  }
});
dialog.addEventListener('click', e=>{ if (e.target.closest('[data-action="close"]')) dialog.close(); });
dialog.addEventListener('submit', e=>{
  e.preventDefault();
  const form=new FormData(e.target), key=String(form.get('code')||'').trim();
  if (!/^[A-Za-z0-9_-]{16,256}$/.test(key) || !form.get('key-consent')) { state.inviteError='请输入有效格式的 DeepSeek API Key，并同意费用与密钥传递方式。'; inviteDialog(); return; }
  state.apiKey=key; state.inviteError=''; e.target.reset();
  const next=afterInvite; dialog.close(); render(); next?.();
});
dialog.addEventListener('click',e=>{if(e.target.closest('[data-action="disconnect-key"]')){state.apiKey='';dialog.close();render();}});
window.addEventListener('pagehide',()=>{state.apiKey='';dialog.replaceChildren();});
render();
request('access').then(data=>{state.access=data;}).catch(()=>{});
loadSocial();
window.setInterval(()=>{
  if (view==='stories'&&state.social.room) refreshRoom().catch(error=>{state.social.error=error.message;});
  if (view==='stories'&&!state.social.room) refreshRooms().catch(()=>{});
  if (view==='community') refreshPosts().catch(()=>{});
},5000);
