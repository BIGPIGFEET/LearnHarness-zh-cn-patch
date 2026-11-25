
const assert=require('node:assert/strict'),vm=require('node:vm'),crypto=require('node:crypto');
const {extractFile,listPackage,statFile}=require('@electron/asar');
const [original,patched]=process.argv.slice(2);
const files=listPackage(original);
assert.deepEqual(listPackage(patched),files);
let checked=0;
for(const f of files){
 const relative=f.split('/').join('\\').substring(1);
 if(statFile(original,relative).size===undefined)continue;
 const before=extractFile(original,relative),after=extractFile(patched,relative);
 if(relative==='electron\\main.cjs'){
  const actual=crypto.createHash('sha256').update(after).digest('hex');
  assert.equal(statFile(patched,relative).integrity.hash,actual);
  const file=after.toString('utf8'),from=file.indexOf('function installMenu()'),to=file.indexOf('\nasync function main()',from);
  let installed;
  const Menu={buildFromTemplate:template=>template,setApplicationMenu:m=>{installed=m;}};
  vm.runInNewContext(file.slice(from,to)+'\ninstallMenu()', {Menu,app:{name:'LearnHarness'}});
  assert.ok(installed.some(m=>m.label==='编辑'&&m.submenu.some(s=>s.role==='copy'&&s.label==='复制')));
  assert.ok(installed.some(m=>m.label==='视图'&&m.submenu.some(s=>s.label==='实际大小')));
  assert.ok(installed[0].submenu.some(s=>s.label==='检查更新…'));
 } else {
  assert.ok(before.equals(after),relative);
 }
 checked++;
}
console.log('Shell archive verified, '+checked+' entries checked, Chinese menu template installed in smoke fixture');
