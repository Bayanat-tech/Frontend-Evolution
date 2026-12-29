import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import {compileUi} from './compiler.mjs';
import {collectBackend} from './backend-inventory.mjs';
const root=path.resolve('src'),entries=new Map(),pending=[],files=[];let translated=0,sites=0;
function walk(dir){for(const item of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,item.name);if(item.isDirectory())walk(p);else if(/\.tsx?$/.test(p))files.push(p);}}
walk(root);
for(const file of files){const source=fs.readFileSync(file,'utf8'),result=compileUi(source,file);if(result.code!==source){translated++;const sf=ts.createSourceFile(file,result.code,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);if(sf.parseDiagnostics.length)throw Error(file+': '+sf.parseDiagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,' ')).join('; '));}
 for(const item of result.entries){sites++;const {file:location,line,kind,...entry}=item;let row=entries.get(item.key);if(!row){row={...entry,locations:[]};entries.set(item.key,row);}row.locations.push({file:location,line,kind});}pending.push(...result.pending);
}
const backendRoot=path.resolve(process.env.BAYANAT_BACKEND_ROOT||'../Bayanat-OCIBackend');
if(!fs.existsSync(path.join(backendRoot,'src')))throw Error('Set BAYANAT_BACKEND_ROOT to the backend checkout to collect server messages.');
for(const item of collectBackend(backendRoot)){sites++;const {file:location,line,kind,...entry}=item;let row=entries.get(item.key);if(!row){row={...entry,locations:[]};entries.set(item.key,row);}row.locations.push({file:location,line,kind});}
const checking=process.argv.includes('--check');const output=path.resolve(process.argv.slice(2).find(arg=>arg!=='--check')||'localization/main.json');fs.mkdirSync(path.dirname(output),{recursive:true});const previous=fs.existsSync(output)?JSON.parse(fs.readFileSync(output,'utf8').replace(/^\uFEFF/,'')):{};
const existing=new Map((previous.entries||[]).map(x=>[x.key,x]));const rows=[...entries.values()].sort((a,b)=>a.key.localeCompare(b.key)).map(row=>({...row,ar:existing.get(row.key)?.ar||null,reviewed:existing.get(row.key)?.reviewed===true,...(existing.get(row.key)?.draftSource?{draftSource:existing.get(row.key).draftSource}:{})}));
const catalogue={formatVersion:1,source:'Explicit interface literals; never database business values',entries:rows};if(checking){const old=new Map((previous.entries||[]).map(row=>[row.key,row.en]));const missing=rows.filter(row=>old.get(row.key)!==row.en);if(missing.length)throw Error(missing.length+' interface labels are missing from the central main.json catalogue. Run i18n:extract.');}else fs.writeFileSync(output,JSON.stringify(catalogue,null,2)+'\n');
const report={filesScanned:files.length,filesIntegrated:translated,interfaceOccurrences:sites,uniqueKeys:rows.length,arabicPresent:rows.filter(x=>x.ar).length,arabicPending:rows.filter(x=>!x.ar).length,modules:Object.fromEntries([...new Set(rows.map(x=>x.module))].sort().map(m=>[m,rows.filter(x=>x.module===m).length])),knownGaps:['Data-driven attributes listed below are preserved; verify each in its screen context.','Entered business data, identifiers, import-template codes and implicit data-option values are not translated.','Arabic wording requires human business review; report and RTL behavior require representative module QA.'],manualReview:pending};if(!checking)fs.writeFileSync(path.join(path.dirname(output),'coverage.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,manualReview:pending.length},null,2));
