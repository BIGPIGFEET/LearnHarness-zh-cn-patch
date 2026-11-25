
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const acorn=require('acorn');
const {getRawHeader, extractFile}=require('@electron/asar');
const [root, output]=process.argv.slice(2);
const archive=path.join(root,'resources','app.asar');
const bytes=fs.readFileSync(archive);
const {header,headerSize}=getRawHeader(archive);
const node=header.files.electron.files['main.cjs'];
const oldOffset=Number(node.offset), start=8+headerSize+oldOffset;
const oldMain=extractFile(archive,'electron/main.cjs').toString('utf8');
const startMenu=oldMain.indexOf('function installMenu()');
const endMenu=oldMain.indexOf('\nasync function main()',startMenu);
if(startMenu<0||endMenu<0)throw Error('Cannot find Electron menu');
const menuLabels={
 'Check for Updates…':'检查更新…',Edit:'编辑',View:'视图','Actual Size':'实际大小','Zoom In':'放大','Zoom Out':'缩小'
};
const roleLabels={
 about:'关于 LearnHarness',hide:'隐藏',hideOthers:'隐藏其他窗口',quit:'退出',
 undo:'撤销',redo:'重做',cut:'剪切',copy:'复制',paste:'粘贴',selectAll:'全选',
 reload:'重新加载',toggleDevTools:'切换开发者工具',togglefullscreen:'切换全屏',windowMenu:'窗口'
};
const menu=oldMain.slice(startMenu,endMenu)
 .replace(/label: "([^"]+)"/g,(m,key)=>menuLabels[key]?'label: '+JSON.stringify(menuLabels[key]):m)
 .replace(/role: "([^"]+)"/g,(m,key)=>roleLabels[key]?m+', label: '+JSON.stringify(roleLabels[key]):m);
const main=Buffer.from(oldMain.slice(0,startMenu)+menu+oldMain.slice(endMenu));
acorn.parse(main.toString(),{ecmaVersion:'latest',sourceType:'script'});
const oldSize=node.size, diff=main.length-oldSize;
function move(entries){
 for(const entry of Object.values(entries)){
  if(entry.files)move(entry.files);
  else if(entry.offset!==undefined&&Number(entry.offset)>oldOffset)entry.offset=String(Number(entry.offset)+diff);
 }
}
move(header.files);
node.size=main.length;
const hash=crypto.createHash('sha256').update(main).digest('hex');
if(node.integrity.algorithm!=='SHA256'||main.length>node.integrity.blockSize)throw Error('Unexpected Electron archive integrity format');
node.integrity.hash=hash;
node.integrity.blocks=[hash];
const json=Buffer.from(JSON.stringify(header));
const padded=(json.length+3)&~3;
const headerBytes=Buffer.alloc(16+padded);
headerBytes.writeUInt32LE(4,0);
headerBytes.writeUInt32LE(8+padded,4);
headerBytes.writeUInt32LE(4+padded,8);
headerBytes.writeUInt32LE(json.length,12);
json.copy(headerBytes,16);
const out=Buffer.concat([headerBytes,bytes.subarray(8+headerSize,start),main,bytes.subarray(start+oldSize)]);
const patched=path.join(output,'zh.asar');
fs.writeFileSync(patched,out);
fs.writeFileSync(path.join(output,'asar-delta.json'),JSON.stringify([[0,8+headerSize,headerBytes.toString('base64')],[start,oldSize,main.toString('base64')]]));
if(!extractFile(patched,'electron/main.cjs').equals(main)||
 !extractFile(patched,'package.json').equals(extractFile(archive,'package.json'))||
 !extractFile(patched,'electron/preload.cjs').equals(extractFile(archive,'electron/preload.cjs')))throw Error('Electron archive verification failed');
console.log('Patched '+(Object.keys(roleLabels).length+Object.keys(menuLabels).length)+' Electron menu labels');
