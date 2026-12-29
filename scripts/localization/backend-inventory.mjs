import fs from 'node:fs';import path from 'node:path';import ts from 'typescript';
import {eligible,literalTemplate,keyFor,moduleFor,reportLabels} from './compiler.mjs';
export function collectBackend(root){
 const entries=[];const visitFiles=dir=>{if(!fs.existsSync(dir))return;for(const item of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,item.name);if(item.isDirectory())visitFiles(file);else if(file.endsWith('.ts')&&!file.endsWith('.d.ts'))read(file);}};
 function read(file){const text=fs.readFileSync(file,'utf8'),sf=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true),relative='backend/'+path.relative(path.join(root,'src'),file).replaceAll('\\','/'),module=moduleFor(file);
  function add(value,node,kind,prefix='api'){if(!value||!eligible(value.text))return;entries.push({key:keyFor(value.text,module,prefix),module,en:value.text,ar:null,file:relative,line:sf.getLineAndCharacterOfPosition(node.getStart(sf)).line+1,kind});}
  function message(node){const value=literalTemplate(node,sf);if(value)add(value,node,'api-message');else if(ts.isConditionalExpression(node)){message(node.whenTrue);message(node.whenFalse);}else if(ts.isBinaryExpression(node)&&[ts.SyntaxKind.BarBarToken,ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind))message(node.right);}
  function walk(node){
   if(ts.isPropertyAssignment(node)&&node.name.getText(sf).replace(/^['"]|['"]$/g,'')==='message')message(node.initializer);
   if(ts.isNewExpression(node)&&['PlatformError','Error'].includes(node.expression.getText(sf))&&node.arguments?.[0])message(node.arguments[0]);
   const value=literalTemplate(node,sf);if(value?.text.includes('<'))for(const label of reportLabels(value.text))add({text:label},node,'report-label','ui');
   ts.forEachChild(node,walk);
  }walk(sf);
 }
 visitFiles(path.join(root,'src/controllers'));visitFiles(path.join(root,'src/services'));visitFiles(path.join(root,'src/routes'));visitFiles(path.join(root,'src/middleware'));return entries;
}
