import { DatabaseSync } from 'node:sqlite';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { Fault, badInput } from './errors.js';

const COOKIE='youxi_member';
const DAY=86_400_000;
const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
const fail=()=>badInput();

export function social(cfg, { now=Date.now }={}) {
  if (!cfg.database && cfg.db!==':memory:') mkdirSync(dirname(cfg.db),{recursive:true});
  const db=cfg.database || new DatabaseSync(cfg.db);
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS social_posts (id INTEGER PRIMARY KEY, member TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL, author TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS social_comments (id INTEGER PRIMARY KEY, post_id INTEGER NOT NULL REFERENCES social_posts(id), member TEXT NOT NULL DEFAULT '', author TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS social_reports (id INTEGER PRIMARY KEY, post_id INTEGER NOT NULL REFERENCES social_posts(id), reason TEXT NOT NULL, reporter TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(post_id,reporter));
    CREATE TABLE IF NOT EXISTS social_attestations (member TEXT PRIMARY KEY, accepted INTEGER NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS story_rooms (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, title TEXT NOT NULL, setting TEXT NOT NULL, opening TEXT NOT NULL, capacity INTEGER NOT NULL, created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open');
    CREATE TABLE IF NOT EXISTS story_players (room_id INTEGER NOT NULL REFERENCES story_rooms(id), member TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, joined INTEGER NOT NULL, PRIMARY KEY(room_id,member));
    CREATE TABLE IF NOT EXISTS story_messages (id INTEGER PRIMARY KEY, room_id INTEGER NOT NULL REFERENCES story_rooms(id), member TEXT, author TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS social_posts_recent ON social_posts(hidden,created DESC);
    CREATE INDEX IF NOT EXISTS story_rooms_open ON story_rooms(status,created DESC);`);
  for (const [table,column] of [['social_posts','member'],['social_comments','member']]) {
    if (!db.prepare(`PRAGMA table_info(${table})`).all().some(item=>item.name===column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`);
  }

  const mac=(value)=>createHmac('sha256',cfg.secret).update(`member:${value}`).digest('hex');
  function member(req, timestamp=now()) {
    const raw=req.headers.cookie?.split(';').map(v=>v.trim()).find(v=>v.startsWith(`${COOKIE}=`))?.slice(COOKIE.length+1);
    const match=raw?.match(/^([a-f0-9]{32})\.(\d{9,12})\.([a-f0-9]{64})$/);
    if (!match) return null;
    const [,id,expiry,sig]=match, expected=mac(`${id}.${expiry}`);
    if (Number(expiry)<=Math.floor(timestamp/1000)) return null;
    if (!timingSafeEqual(Buffer.from(sig,'hex'),Buffer.from(expected,'hex'))) return null;
    return id;
  }
  function issue(timestamp=now()) {
    const id=randomBytes(16).toString('hex'), expiry=Math.floor(timestamp/1000)+30*86400;
    const data=`${id}.${expiry}`;
    return {id,cookie:`${COOKIE}=${data}.${mac(data)}; Path=/; Max-Age=2592000; SameSite=Strict; HttpOnly${cfg.prod?'; Secure':''}`};
  }
  function needMember(req) {
    const id=member(req);
    if (!id) throw new Fault(401,'MEMBER_REQUIRED','请刷新页面后继续操作。');
    return id;
  }
  function needAdult(req) {
    const id=needMember(req);
    if (!db.prepare('SELECT accepted FROM social_attestations WHERE member=?').get(id)?.accepted) throw new Fault(403,'ADULT_CONFIRMATION_REQUIRED','请先确认已年满 18 岁并同意社区公约。');
    return id;
  }
  function name(value) {
    const result=clean(value,24);
    if (!result || /[\u0000-\u001f<>]/.test(result)) throw fail();
    return result;
  }
  function postView(row,viewer=null) {
    const {member:owner,...publicPost}=row;
    return {...publicPost,own:!!viewer&&owner===viewer,comments:db.prepare('SELECT id,author,body,created FROM social_comments WHERE post_id=? ORDER BY created,id LIMIT 30').all(row.id)};
  }
  function roomView(room) {
    if (!room) throw new Fault(404,'ROOM_NOT_FOUND','没有找到这个剧情房间。');
    const players=db.prepare('SELECT name,role FROM story_players WHERE room_id=? ORDER BY joined').all(room.id);
    const messages=db.prepare('SELECT id,author,kind,body,created FROM story_messages WHERE room_id=? ORDER BY id DESC LIMIT 60').all(room.id).reverse();
    return {...room,players,messages};
  }
  function roomCode() { return randomBytes(4).toString('hex').toUpperCase(); }
  function inRoom(roomId, memberId) {
    return db.prepare('SELECT 1 FROM story_players WHERE room_id=? AND member=?').get(roomId,memberId);
  }
  function recentCount(query,memberId) { return db.prepare(query).get(memberId,now()-60_000).n; }
  function transaction(action) {
    if (db.transactionSync) return db.transactionSync(action);
    db.exec('BEGIN IMMEDIATE');
    try { const result=action(); db.exec('COMMIT'); return result; }
    catch(e) { db.exec('ROLLBACK'); throw e; }
  }

  return {
    close:()=>db.close(),
    session(req) {
      const id=member(req);
      return {id,adult:id?!!db.prepare('SELECT accepted FROM social_attestations WHERE member=?').get(id)?.accepted:false};
    },
    attest(req,data) {
      const id=needMember(req);
      if (data.accepted!==true) throw new Fault(400,'ADULT_CONFIRMATION_REQUIRED','需要确认已年满 18 岁并同意社区公约。');
      db.prepare('INSERT INTO social_attestations(member,accepted,created) VALUES(?,1,?) ON CONFLICT(member) DO UPDATE SET accepted=1,created=excluded.created').run(id,now());
      return {adult:true};
    },
    issue,
    posts(req) {
      const viewer=member(req);
      return db.prepare(`SELECT p.id,p.member,p.kind,p.author,p.body,p.created,COUNT(c.id) AS commentCount FROM social_posts p LEFT JOIN social_comments c ON c.post_id=p.id WHERE p.hidden=0 GROUP BY p.id ORDER BY p.created DESC,p.id DESC LIMIT 60`).all().map(row=>postView(row,viewer));
    },
    createPost(req, data) {
      const memberId=needAdult(req), author=name(data.author), kind=['discussion','question','team'].includes(data.kind)?data.kind:null, body=clean(data.body,1500);
      if (!kind || body.length<2) throw fail();
      if (recentCount('SELECT COUNT(*) AS n FROM social_posts WHERE member=? AND created>? ',memberId)>=5) throw new Fault(429,'POST_RATE','发帖有点频繁，请稍后再试。');
      const result=db.prepare('INSERT INTO social_posts(member,kind,author,body,created) VALUES(?,?,?,?,?)').run(memberId,kind,author,body,now());
      return postView(db.prepare('SELECT id,member,kind,author,body,created,0 AS commentCount FROM social_posts WHERE id=?').get(result.lastInsertRowid),memberId);
    },
    comment(req, id, data) {
      const memberId=needAdult(req), author=name(data.author), body=clean(data.body,700), post=db.prepare('SELECT id FROM social_posts WHERE id=? AND hidden=0').get(id);
      if (!post || body.length<1) throw fail();
      if (recentCount('SELECT COUNT(*) AS n FROM social_comments WHERE member=? AND created>? ',memberId)>=12) throw new Fault(429,'COMMENT_RATE','回复有点频繁，请稍后再试。');
      db.prepare('INSERT INTO social_comments(post_id,member,author,body,created) VALUES(?,?,?,?,?)').run(id,memberId,author,body,now());
      return postView(db.prepare('SELECT p.id,p.member,p.kind,p.author,p.body,p.created,(SELECT COUNT(*) FROM social_comments WHERE post_id=p.id) AS commentCount FROM social_posts p WHERE p.id=?').get(id),memberId);
    },
    deletePost(req,id) {
      const memberId=needAdult(req), post=db.prepare('SELECT member FROM social_posts WHERE id=?').get(id);
      if (!post || post.member!==memberId) throw new Fault(404,'POST_NOT_FOUND','没有找到你发布的帖子。');
      transaction(()=>{
        db.prepare('DELETE FROM social_reports WHERE post_id=?').run(id);
        db.prepare('DELETE FROM social_comments WHERE post_id=?').run(id);
        db.prepare('DELETE FROM social_posts WHERE id=?').run(id);
      });
      return {deleted:true};
    },
    report(req,id,data) {
      const reporter=needAdult(req), reason=clean(data.reason,120);
      if (!reason || !db.prepare('SELECT 1 FROM social_posts WHERE id=?').get(id)) throw fail();
      db.prepare('INSERT OR IGNORE INTO social_reports(post_id,reason,reporter,created) VALUES(?,?,?,?)').run(id,reason,reporter,now());
      const count=db.prepare('SELECT COUNT(*) AS n FROM social_reports WHERE post_id=?').get(id).n;
      if (count>=3) db.prepare('UPDATE social_posts SET hidden=1 WHERE id=?').run(id);
      return {reported:true};
    },
    rooms() { return db.prepare(`SELECT r.code,r.title,r.setting,r.opening,r.capacity,r.created,COUNT(p.member) AS playerCount FROM story_rooms r LEFT JOIN story_players p ON p.room_id=r.id WHERE r.status='open' AND r.created>? GROUP BY r.id ORDER BY r.created DESC LIMIT 30`).all(now()-DAY); },
    createRoom(req,data) {
      const memberId=needAdult(req), author=name(data.author), title=clean(data.title,60), setting=clean(data.setting,40), opening=clean(data.opening,500), role=clean(data.role,32)||'共同创作者';
      const capacity=Number(data.capacity);
      if (title.length<2 || !setting || opening.length<2 || ![2,3,4].includes(capacity)) throw fail();
      if (recentCount('SELECT COUNT(*) AS n FROM story_players WHERE member=? AND joined>? ',memberId)>=3) throw new Fault(429,'ROOM_RATE','创建房间过于频繁，请稍后再试。');
      let code, result;
      do { code=roomCode(); } while (db.prepare('SELECT 1 FROM story_rooms WHERE code=?').get(code));
      transaction(()=>{
        result=db.prepare('INSERT INTO story_rooms(code,title,setting,opening,capacity,created) VALUES(?,?,?,?,?,?)').run(code,title,setting,opening,capacity,now());
        const roomId=Number(result.lastInsertRowid);
        db.prepare('INSERT INTO story_players(room_id,member,name,role,joined) VALUES(?,?,?,?,?)').run(roomId,memberId,author,role,now());
        db.prepare('INSERT INTO story_messages(room_id,member,author,kind,body,created) VALUES(?,NULL,?,?,?,?)').run(roomId,'旁白','narration',opening,now());
      });
      const room=roomView(db.prepare('SELECT * FROM story_rooms WHERE code=?').get(code));
      room.myRole=role;
      return room;
    },
    joinRoom(req,code,data) {
      const memberId=needAdult(req), author=name(data.author), role=clean(data.role,32);
      const room=db.prepare('SELECT * FROM story_rooms WHERE code=? AND status=\'open\'').get(code.toUpperCase());
      if (!room) throw new Fault(404,'ROOM_NOT_FOUND','房间已结束或邀请码不正确。');
      const already=inRoom(room.id,memberId);
      if (!already && db.prepare('SELECT COUNT(*) AS n FROM story_players WHERE room_id=?').get(room.id).n>=room.capacity) throw new Fault(409,'ROOM_FULL','这个房间已经满员。');
      if (!already && !role) throw fail();
      if (!already) db.prepare('INSERT INTO story_players(room_id,member,name,role,joined) VALUES(?,?,?,?,?)').run(room.id,memberId,author,role,now());
      const result=roomView(room);
      result.myRole=db.prepare('SELECT role FROM story_players WHERE room_id=? AND member=?').get(room.id,memberId)?.role;
      return result;
    },
    getRoom(req,code) {
      const memberId=needMember(req), room=db.prepare('SELECT * FROM story_rooms WHERE code=?').get(code.toUpperCase());
      if (!room || !inRoom(room.id,memberId)) throw new Fault(404,'ROOM_NOT_FOUND','没有找到你加入的剧情房间。');
      const result=roomView(room);
      result.myRole=db.prepare('SELECT role FROM story_players WHERE room_id=? AND member=?').get(room.id,memberId)?.role;
      return result;
    },
    sendMessage(req,code,data) {
      const memberId=needAdult(req), body=clean(data.body,500), room=db.prepare('SELECT * FROM story_rooms WHERE code=? AND status=\'open\'').get(code.toUpperCase());
      const player=room&&db.prepare('SELECT name FROM story_players WHERE room_id=? AND member=?').get(room.id,memberId);
      if (!room || !player || body.length<1) throw fail();
      if (recentCount('SELECT COUNT(*) AS n FROM story_messages WHERE member=? AND created>? ',memberId)>=20) throw new Fault(429,'STORY_RATE','剧情消息发送过于频繁，请稍后再试。');
      db.prepare('INSERT INTO story_messages(room_id,member,author,kind,body,created) VALUES(?,?,?,\'dialogue\',?,?)').run(room.id,memberId,player.name,body,now());
      const result=roomView(room);
      result.myRole=db.prepare('SELECT role FROM story_players WHERE room_id=? AND member=?').get(room.id,memberId)?.role;
      return result;
    },
    match(req,data) {
      const memberId=needAdult(req), author=name(data.author), role=clean(data.role,32)||'同伴';
      if (recentCount(`SELECT COUNT(*) AS n FROM story_players p JOIN story_rooms r ON r.id=p.room_id WHERE p.member=? AND p.joined>? AND r.title='随机组队剧情'`,memberId)>=3) throw new Fault(429,'MATCH_RATE','随机匹配请求过于频繁，请稍后再试。');
      return transaction(()=>{
        const room=db.prepare(`SELECT r.* FROM story_rooms r WHERE r.status='open' AND r.title='随机组队剧情' AND r.created>? AND (SELECT COUNT(*) FROM story_players p WHERE p.room_id=r.id)<r.capacity AND NOT EXISTS(SELECT 1 FROM story_players p WHERE p.room_id=r.id AND p.member=?) ORDER BY r.created LIMIT 1`).get(now()-10*60_000,memberId);
        if (room) {
          db.prepare('INSERT INTO story_players(room_id,member,name,role,joined) VALUES(?,?,?,?,?)').run(room.id,memberId,author,role,now());
          const count=db.prepare('SELECT COUNT(*) AS n FROM story_players WHERE room_id=?').get(room.id).n;
          if (count>=2) db.prepare('UPDATE story_rooms SET status=\'open\' WHERE id=?').run(room.id);
          const result=roomView(room); result.myRole=role; return result;
        }
        let code; do { code=roomCode(); } while(db.prepare('SELECT 1 FROM story_rooms WHERE code=?').get(code));
        const createdRoom=db.prepare('INSERT INTO story_rooms(code,title,setting,opening,capacity,created) VALUES(?,?,?,?,2,?)').run(code,'随机组队剧情','临场故事','旁白：夜色刚落，咖啡馆即将打烊。你们刚发现桌上有一封写着两人名字的信。接下来由你们共同决定故事的发展。',now());
        const id=Number(createdRoom.lastInsertRowid);
        db.prepare('INSERT INTO story_players(room_id,member,name,role,joined) VALUES(?,?,?,?,?)').run(id,memberId,author,role,now());
        db.prepare('INSERT INTO story_messages(room_id,member,author,kind,body,created) VALUES(?,NULL,\'旁白\',\'narration\',?,?)').run(id,'夜色刚落，咖啡馆即将打烊。你们刚发现桌上有一封写着两人名字的信。接下来由你们共同决定故事的发展。',now());
        const created=roomView(db.prepare('SELECT * FROM story_rooms WHERE id=?').get(id)); created.myRole=role; return created;
      });
    }
  };
}
