import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
for (const dir of ['public','server','scripts','test']) {
  for (const file of readdirSync(dir).filter(name=>name.endsWith('.js'))) {
    const check=spawnSync(process.execPath,['--check',join(dir,file)],{stdio:'inherit'});
    if (check.status!==0) process.exit(check.status || 1);
  }
}
console.log('JavaScript syntax OK');
