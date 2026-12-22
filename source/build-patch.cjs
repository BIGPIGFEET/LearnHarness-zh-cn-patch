
const fs=require('node:fs'), path=require('node:path');
const {createHash}=require('node:crypto');
const {gzipSync}=require('node:zlib');
const acorn=require('acorn');
const [root, output]=process.argv.slice(2);
const server='resources/server/standalone/';
const manifest=[];
const applied=new Map();
const digest=bytes=>createHash('sha256').update(bytes).digest('hex').toUpperCase();
const mask=txt=>txt.replace(/\s+/g,' ').trim();
function dictionary(...names){
 const terms=new Map();
 for(const name of names){
  for(const line of fs.readFileSync(path.join(__dirname,name),'utf8').trim().split(/\r?\n/)){
   const [before,after]=line.split('\t');
   if(!before||!after)throw Error('Invalid translation: '+line);
   if(terms.has(before)&&terms.get(before)!==after)throw Error('Conflicting translation: '+before);
   if(before.match(/\{\d+\}/g)?.join()!==after.match(/\{\d+\}/g)?.join())throw Error('Changed template placeholders: '+line);
   terms.set(before,after);
  }
 }
 return terms;
}
const host=dictionary('host.zh.tsv','host-extra.zh.tsv');
const plugin=dictionary('host.zh.tsv','host-extra.zh.tsv','plugin.zh.tsv','plugin-extra.zh.tsv');
// Keep CodeMirror key names and clipboard formats out of the UI dictionary.
const notes=dictionary('notes.zh.tsv');
const keyOf=n=>n?.name??n?.value;
const lockedKeys=/^(?:data-|aria-(?!label$|description$)|on[A-Z])|^(?:role|status|type|id|key|kind|code|className|style|method|phase|process|command|value|event|href|src|name|format|testid|accept|rel|variant|size|part|level|family|shortcut|action|hotkey|inputMode|class|contentEditable|htmlFor)$/;
const showProps=/^(?:children|label|title|aria-label|ariaLabel|alt|placeholder|hint|description|empty|heading|detail|subtitle|message|text|reason|tooltip|loadingLabel|content|error|header|action|caption)$/;
const suspiciousCallees=/^(?:startsWith|endsWith|includes|split|replace|replaceAll|test|match|getItem|removeItem|setItem|createElement|querySelector|querySelectorAll|closest|fetch|require|resolve|join)$/;
function parse(source){
 return acorn.parse(source,{ecmaVersion:'latest',sourceType:'module',allowHashBang:true,allowReturnOutsideFunction:true});
}
function visit(n, ancestors, cb){
 if(!n?.type)return;
 cb(n,ancestors);
 ancestors.push(n);
 for(const [key,val] of Object.entries(n)){
  if(key==='start'||key==='end'||key==='type')continue;
  if(Array.isArray(val)){for(const child of val)visit(child,ancestors,cb);}
  else if(val?.type)visit(val,ancestors,cb);
 }
 ancestors.pop();
}
function modules(ast){
 let main;
 for(const n of ast.body){
  const e=n.expression;
  if(e?.type==='AssignmentExpression'&&e.right.type==='ArrayExpression'&&keyOf(e.left.property)==='exports'){main=e.right;break;}
  if(e?.type==='CallExpression'&&keyOf(e.callee.property)==='push'&&e.arguments[0]?.type==='ArrayExpression'){main=e.arguments[0];break;}
 }
 return main ? main.elements.filter(n=>n&&(/Function/.test(n.type))) : [ast];
}
const providerGroup=n=>n?.type==='ArrayExpression'&&n.elements.length===2&&n.elements[0]?.value==='Dictation'&&n.elements[1]?.value==='Search';
function permitted(node,parents){
 let child=node;
 for(let i=parents.length-1;i>=0;i--){
  const p=parents[i];
  if(providerGroup(p))return false;
  if(p.type==='ArrayExpression'&&p.elements.some(e=>e?.value==='ArrowLeft'))return false;
  if(p.type==='Property'){
   if(p.key===child&&p.key!==p.value)return false;
   const k=String(keyOf(p.key)??'');
   if(showProps.test(k)&&child===p.value)return true;
   if(lockedKeys.test(k))return false;
  }
  if((p.type==='MemberExpression'&&p.property===child)||p.type==='SwitchCase'&&p.test===child)return false;
  if(p.type==='BinaryExpression'&&/^(?:[!=]==?|instanceof|in)$/.test(p.operator))return false;
  if(p.type==='ConditionalExpression'&&p.test===child)return false;
  if(p.type==='AssignmentExpression'&&p.left===child)return false;
  if(p.type==='CallExpression'&&p.arguments.includes(child)){
   const callee=keyOf(p.callee.property)??keyOf(p.callee);
   if(suspiciousCallees.test(String(callee)))return false;
   if(/^(?:s|n|i|r|y|a|c|t|x)$/.test(String(callee))&&p.callee.object?.name===parents[0]?.params?.[0]?.name)return false;
   if(callee==='setAttribute')return p.arguments[1]===child&&/^(?:aria-label|title|alt|placeholder)$/.test(keyOf(p.arguments[0]));
  }
  if(/Function|Statement|Program/.test(p.type))break;
  child=p;
 }
 return true;
}
function templateText(value){
 return value.replace(/[\x5c]/g,'\\\\').replace(/\x60/g,'\\\x60').replace(/\$\{/g,'\\$'+'{');
}
// The catalog sends the English action back to the API. Translate its two
// display positions only, leaving the offer and the "Update" test intact.
function catalogButtonEdits(props,edits){
 const prop=key=>props.properties.find(p=>keyOf(p.key)===key)?.value;
 const label=prop('aria-label'), children=prop('children');
 if(label?.type!=='TemplateLiteral'||children?.type!=='ConditionalExpression')return;
 const pending=children.consequent.expressions?.[0], action=children.alternate;
 if(pending?.consequent?.value!=='Updating'||pending.alternate?.value!=='Installing')return;
 if(action.type!=='Identifier'||label.expressions[0]?.name!==action.name)return;
 for(const node of [action,label.expressions[0]]){
  edits.push([node.start,node.end-node.start,action.name+'==="Update"?"更新":"安装"','@catalog-action']);
 }
}
function entriesFor(source, dictionary, area){
 const ast=parse(source), ranges=[];
 for(const module of modules(ast)){
  const edits=[];
  visit(module,[],(n,parents)=>{
   if(area==='host'&&n.type==='ObjectExpression')catalogButtonEdits(n,edits);
   if(area==='host'&&n.type==='Property'&&keyOf(n.key)==='label'&&n.value.type==='Identifier'){
    const map=parents.findLast(p=>p.type==='CallExpression'&&providerGroup(p.callee.property&&p.callee.object)&&keyOf(p.callee.property)==='map');
    if(map?.arguments[0]?.params?.[0]?.name===n.value.name){
     edits.push([n.value.start,n.value.end-n.value.start,n.value.name+'==="Dictation"?"语音输入":"搜索"','@provider-label']);
    }
   }
   if(n.type==='Literal'&&typeof n.value==='string'){
    const owner=parents.at(-1);
    if(n.value==='en'&&owner?.type==='Property'&&keyOf(owner.key)==='lang'&&area==='host'){
     edits.push([n.start,n.end-n.start,'"zh-CN"','@language']);
     return;
    }
    const key=mask(n.value), zh=dictionary.get(key);
    if((key==='correct'||key==='incorrect')&&keyOf(owner?.key)!=='text')return;
    const noteAction=dictionary===notes&&keyOf(owner?.key)==='name'&&(key==='Open Notes'||key==='Add to Notes');
    if(!zh||(!noteAction&&!permitted(n,parents)))return;
    edits.push([n.start,n.end-n.start,JSON.stringify(n.value.replace(/^(\s*)[\s\S]*?(\s*)$/,(_,left,right)=>left+zh+right)),key]);
    return;
   }
   if(n.type!=='TemplateLiteral'||!permitted(n,parents)||parents.at(-1)?.type==='TaggedTemplateExpression')return;
   if(n.quasis.some(q=>q.value.cooked==null))return;
   const key=mask(n.quasis.map((q,i)=>q.value.cooked+(i<n.expressions.length?'{'+(i+1)+'}':'')).join(''));
   const zh=dictionary.get(key);
   if(!zh)return;
   const additions=zh.split(/\{\d+\}/);
   for(const [i,q] of n.quasis.entries()){
    const replacement=templateText(additions[i]);
    if(replacement!==source.slice(q.start,q.end))edits.push([q.start,q.end-q.start,replacement,key]);
   }
  });
  const markers=new Set(edits.map(x=>x[3]).filter(k=>k==='@language'||k.length>=18&&/\s/.test(k)));
  const pluginControls=edits.some(x=>x[3]==='Settings for {1}')&&edits.some(x=>x[3]==='Enable {1}');
  if(area==='plugin'||markers.size>=1||pluginControls)ranges.push(...edits);
 }
 return ranges;
}
function record(relative,bytes,ranges){
 if(!ranges.length)return;
 const source=bytes.toString('utf8');
 if(!bytes.equals(Buffer.from(source)))throw Error('Unexpected text encoding: '+relative);
 const sorted=ranges.sort((a,b)=>a[0]-b[0]);
 let end=0,rendered='';
 for(const [start,len,replacement,term] of sorted){
  if(start<end)throw Error('Overlapping replacements: '+relative);
  rendered+=source.slice(end,start)+replacement;
  end=start+len;
  if(term)applied.set(term,(applied.get(term)??0)+1);
 }
 rendered+=source.slice(end);
 if(!relative.endsWith('.json'))parse(rendered);
 else JSON.parse(rendered);
 manifest.push({file:relative,before:digest(bytes),after:digest(rendered),edits:sorted.map(x=>x.slice(0,3))});
}
function walk(dir){
 return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(d=>{
  const child=dir+'/'+d.name;
  return d.isDirectory()?walk(child):[child];
 });
}
const markers=[...host.keys()].filter(k=>k.length>=18&&/\s/.test(k)).map(k=>k.split(/\{\d+\}/).sort((a,b)=>b.length-a.length)[0]).filter(k=>k.length>=12);
for(const relative of [
 ...walk(server+'.next/static/chunks'),
 ...walk(server+'.next/server/chunks'),
 ...walk(server+'.next/server/app'),
].filter(f=>f.endsWith('.js'))){
  const bytes=fs.readFileSync(path.join(root,relative));
  const source=bytes.toString('utf8');
  if(!source.includes('lang:"en"')&&!markers.some(k=>source.includes(k)))continue;
  try{record(relative,bytes,entriesFor(source,host,'host'));}
  catch(e){throw Error(relative+': '+e.message,{cause:e});}
}
for(const name of ['flashcards','drawing-pad','coding-questions','rich-code-blocks','session-notes']){
 const terms=name==='session-notes'?notes:plugin;
 for(const f of ['main.js','backend.cjs','manifest.json']){
  const relative=server+'core-plugins/'+name+'/'+f;
  const bytes=fs.readFileSync(path.join(root,relative));
  const source=bytes.toString('utf8');
  if(f.endsWith('.json')){
   const orig=JSON.parse(source);
   const edits=[];
   for(const k of ['name','description']){
    const before=JSON.stringify(orig[k]);
    const after=terms.get(orig[k]);
    if(!after)throw Error('Missing plugin '+name+' '+k);
    const start=source.indexOf(before);
    if(start<0)throw Error('Missing JSON token: '+before);
    edits.push([start,before.length,JSON.stringify(after),orig[k]]);
   }
   record(relative,bytes,edits);
  }else{
   record(relative,bytes,entriesFor(source,terms,'plugin'));
  }
 }
}
for(const key of notes.keys()){
 if(!applied.has(key))throw Error('Missing Session Notes translation: '+key);
}
const relative='resources/app.asar';
const asar=fs.readFileSync(path.join(output,'zh.asar'));
manifest.push({file:relative,before:digest(fs.readFileSync(path.join(root,relative))),after:digest(asar),binary:JSON.parse(fs.readFileSync(path.join(output,'asar-delta.json'),'utf8'))});
fs.writeFileSync(path.join(output,'payload.gz'),gzipSync(JSON.stringify(manifest)));
fs.writeFileSync(path.join(output,'coverage.json'),JSON.stringify({files:manifest.map(f=>[f.file,f.edits?.length??null]),terms:[...applied].sort(),missing:[...plugin.keys(),...notes.keys()].filter(k=>!applied.has(k))},null,2));
console.log(manifest.length+' files, '+applied.size+' terms, '+manifest.reduce((n,f)=>n+(f.edits?.length??0),0)+' edits');
