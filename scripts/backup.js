import { DatabaseSync, backup } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
const source=resolve(process.env.DATABASE_PATH || 'data/youxi.sqlite');
const path=process.argv[2] && resolve(process.argv[2]);
if (!path || existsSync(path) || !existsSync(source)) {
  console.error('Pass a new destination filename and ensure the source database exists.');
  process.exit(1);
}
const db=new DatabaseSync(source,{readOnly:true});
try { await backup(db,path); console.log('SQLite snapshot completed.'); }
finally { db.close(); }
