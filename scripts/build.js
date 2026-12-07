import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
const check=spawnSync(process.execPath,['scripts/check.js'],{stdio:'inherit'});
if (check.status!==0) process.exit(check.status||1);
mkdirSync('dist',{recursive:true});
cpSync('server','dist/server',{recursive:true});
for (const [dir,files] of Object.entries({public:['index.html','app.js','style.css','content.js','logo.svg','hero.svg'],scripts:['backup.js']})) {
  mkdirSync(`dist/${dir}`,{recursive:true});
  for (const file of files) cpSync(`${dir}/${file}`,`dist/${dir}/${file}`);
}
cpSync('package-lock.json','dist/package-lock.json');
writeFileSync('dist/package.json',JSON.stringify({name:'youxi',version:'0.1.0',private:true,type:'module',engines:{node:'>=24 <25'},scripts:{start:'node --env-file-if-exists=.env server/index.js',backup:'node --env-file-if-exists=.env scripts/backup.js'}},null,2));
console.log('Production source/assets staged in dist/');
