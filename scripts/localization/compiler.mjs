import ts from 'typescript';
import {decodeHTMLStrict as decode} from 'entities';
import {createHash} from 'node:crypto';
const attributes=new Set(['label','title','subtitle','placeholder','aria-label','aria-description','alt','aria-valuetext','description','helperText','emptyMessage','emptyText','searchPlaceholder','confirmText','cancelText','buttonText','loadingText','heading']);
const metadata=new Set(['header','label','placeholder','helperText','emptyMessage','emptyText','subtitle','exportHeader','reportTitle','message']);
const excluded=/^(?:state\/LanguageContext\.|localization\/|components\/LanguageSwitch\.)/;
const unsafe=new Set(['script','style','title','code','pre']);
const uiBindings=new Set(['field','f','column','col','tab','section','config','formField','fieldConfig','columnDef','inputConfig','meta']);
export function moduleFor(file){
 const p=file.replaceAll('\\','/').split('/src/').pop().replace(/^src\//,'');
 const parts=p.split('/'),part=parts[1]?.includes('.')?'common':parts[1]?.toLowerCase()||'common';
 return ({accounts_report:'finance',accounts:'finance',freight:'fms',hr:'hcm',security:'security',auth:'security',user:'security',finance:'finance',wms:'wms',alms:'alms',almswf:'alms',pams:'pams',purchasesales:'purchase_sales','purchase-sales':'purchase_sales',tms:'tms',sms:'sms',edi:'edi'})[part]||(p.startsWith('pages/')?part.replace(/[^a-z0-9_]/g,'').slice(0,30):'common');
}
export function keyFor(text,module,prefix='ui'){return `${prefix}.${module}.${createHash('sha256').update(text).digest('hex').slice(0,20)}`;}
function jsxText(raw){
 const lines=raw.split(/\r\n|\n|\r/);let last=0;lines.forEach((line,i)=>{if(/[^ \t]/.test(line))last=i;});
 return decode(lines.map((line,i)=>{line=line.replace(/\t/g,' ');if(i!==0)line=line.replace(/^ +/,'');if(i!==lines.length-1)line=line.replace(/ +$/,'');return line+(line&&i!==last?' ':'');}).join(''));
}
export const eligible=text=>/[A-Za-z]{2}/.test(text)&&text.length<=1000&&!/^https?:\/\//.test(text);
export function literalTemplate(node,sf){
 if(ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node))return {text:node.text,values:[]};
 if(ts.isTemplateExpression(node)){let text=node.head.text;const values=[];node.templateSpans.forEach((s,i)=>{text+=`{p${i}}`+s.literal.text;values.push(`p${i}:(${s.expression.getText(sf)})`);});return {text,values,expressions:node.templateSpans.map(span=>span.expression)};}
 return null;
}
export function reportLabels(text){
 const labels=[];
 for(const m of text.matchAll(/<(th|label|h[1-6])\b[^>]*>([^<>]*)<\/\1\s*>|<(?:span|div|td)\b[^>]*class\s*=\s*["'][^"']*\blabel\b[^"']*["'][^>]*>([^<>]*)<\/(?:span|div|td)\s*>/gi)){
  const label=decode((m[2]||m[3]||'').replace(/\s+/g,' ').trim());if(eligible(label))labels.push(label);
 }
 return labels;
}
export function compileUi(source,file,{collectOnly=false}={}){
 const relative=file.replaceAll('\\','/').split('/src/').pop();
 if(!/\.tsx?$/.test(file)||excluded.test(relative))return {code:source,entries:[],pending:[]};
 const sf=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),module=moduleFor(file),edits=[],entries=[],pending=[];
 let usedText=false,usedAttrs=false,usedMessage=false,usedParam=false,usedStatus=false;
 const location=node=>({file:relative,line:sf.getLineAndCharacterOfPosition(node.getStart(sf)).line+1});
 const add=(text,node,kind)=>{const key=keyFor(text,module);entries.push({key,module,en:text,ar:null,...location(node),kind});return key;};
 function formatValues(value){return value.expressions?value.expressions.map((expression,i)=>{const translation=attributeDescriptor(expression);if(translation){usedParam=true;return 'p'+i+':__CentralUiParam('+translation+')';}return 'p'+i+':('+expression.getText(sf)+')';}):value.values;}
 const descriptor=(value,node,kind)=>`{id:${JSON.stringify(add(value.text,node,kind))},fallback:${JSON.stringify(value.text)}${value.values.length?`,values:{${formatValues(value).join(',')}}`:''}}`;
 const textElement=(value,node)=>{usedText=true;const key=add(value.text,node,'text');return `<__CentralUiText id=${JSON.stringify(key)} fallback={${JSON.stringify(value.text)}}${value.values.length?` values={{${value.values.join(',')}}}`:''}/>`;};
 const uiProperty=node=>ts.isPropertyAccessExpression(node)&&ts.isIdentifier(node.expression)&&uiBindings.has(node.expression.text)&&metadata.has(node.name.text);
 const statusValue=node=>(ts.isPropertyAccessExpression(node)&&/^(?:status|job_status|task_status|status_code)$/i.test(node.name.text))||(ts.isIdentifier(node)&&node.text==='status')||(ts.isCallExpression(node)&&['statusLabel','getStatusLabel','formatStatus','getStatusText','statusText'].includes(node.expression.getText(sf)));
 function attributeDescriptor(node){
  if(statusValue(node))return '{status:('+node.getText(sf)+')}';
  const value=literalTemplate(node,sf);if(value&&eligible(value.text))return descriptor(value,node,'attribute');
  if(uiProperty(node))return `{label:(${node.getText(sf)})}`;
  if(ts.isParenthesizedExpression(node))return attributeDescriptor(node.expression);
  if(ts.isConditionalExpression(node)){
   const a=attributeDescriptor(node.whenTrue),b=attributeDescriptor(node.whenFalse);
   if(a||b)return `(${node.condition.getText(sf)})?(${a||`{raw:(${node.whenTrue.getText(sf)})}`}):(${b||`{raw:(${node.whenFalse.getText(sf)})}`})`;
  }
  if(ts.isBinaryExpression(node)&&[ts.SyntaxKind.BarBarToken,ts.SyntaxKind.AmpersandAmpersandToken,ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)){
   const right=attributeDescriptor(node.right);if(right){const kind=node.operatorToken.kind,test=kind===ts.SyntaxKind.QuestionQuestionToken?'__value!=null':'__value';return `((__value)=>${test}?(${kind===ts.SyntaxKind.AmpersandAmpersandToken?right:'{raw:__value}'}):(${kind===ts.SyntaxKind.AmpersandAmpersandToken?'{raw:__value}':right}))(${node.left.getText(sf)})`;}
  }
  return null;
 }
 function visibleExpression(node){
  if(statusValue(node)){usedStatus=true;return '<__CentralUiStatus value={'+node.getText(sf)+'}/>';}
  if((ts.isIdentifier(node)&&['error','errorMessage','successMessage','validationError'].includes(node.text))||(ts.isPropertyAccessExpression(node)&&node.name.text==='message'&&ts.isIdentifier(node.expression)&&['notice','alert','toast'].includes(node.expression.text))){usedMessage=true;return '<__CentralUiMessage value={'+node.getText(sf)+'}/>';}

  const value=literalTemplate(node,sf);if(value&&eligible(value.text))return textElement(value,node);
  if(ts.isParenthesizedExpression(node))return visibleExpression(node.expression);
  if(ts.isConditionalExpression(node)){const a=visibleExpression(node.whenTrue),b=visibleExpression(node.whenFalse);if(a||b)return `(${node.condition.getText(sf)}) ? (${a||node.whenTrue.getText(sf)}) : (${b||node.whenFalse.getText(sf)})`;}
  if(ts.isBinaryExpression(node)&&[ts.SyntaxKind.BarBarToken,ts.SyntaxKind.AmpersandAmpersandToken,ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)){
   const right=visibleExpression(node.right);if(right)return `(${node.left.getText(sf)}) ${node.operatorToken.getText(sf)} (${right})`;
  }
  return null;
 }
 function visit(node){
  if(ts.isJsxElement(node)||ts.isJsxSelfClosingElement(node)){
   const opening=ts.isJsxElement(node)?node.openingElement:node,tag=opening.tagName.getText(sf);
   if(unsafe.has(tag)||tag.startsWith('__CentralUi')||opening.attributes.properties.some(a=>ts.isJsxAttribute(a)&&a.name.getText(sf)==='translate'&&a.initializer&&ts.isStringLiteral(a.initializer)&&a.initializer.text==='no'))return;
   if(tag==='option'&&!opening.attributes.properties.some(a=>ts.isJsxAttribute(a)&&a.name.getText(sf)==='value')){
    const text=ts.isJsxElement(node)&&node.children.every(c=>ts.isJsxText(c))?node.children.map(c=>jsxText(c.text)).join(''):null;
    if(text!==null){edits.push({start:opening.end-1,end:opening.end-1,text:` value={${JSON.stringify(text)}}`});}
    else{pending.push({...location(node),reason:'data-option-value-preserved'});return;}
   }
   const translated=[];let keyAttr;
   for(const attr of opening.attributes.properties){
    if(!ts.isJsxAttribute(attr))continue;const name=attr.name.getText(sf);if(name==='key')keyAttr=attr;
    if(attributes.has(name)&&attr.initializer){
     if(ts.isJsxExpression(attr.initializer)&&attr.initializer.expression){let hasJsx=false;const findJsx=n=>{if(ts.isJsxElement(n)||ts.isJsxSelfClosingElement(n)||ts.isJsxFragment(n)){hasJsx=true;return;}ts.forEachChild(n,findJsx);};findJsx(attr.initializer.expression);if(hasJsx){visit(attr.initializer.expression);continue;}}

     let value=null;
     if(ts.isStringLiteral(attr.initializer)&&eligible(decode(attr.initializer.text)))value=descriptor({text:decode(attr.initializer.text),values:[]},attr,'attribute');
     else if(ts.isJsxExpression(attr.initializer)&&attr.initializer.expression)value=attributeDescriptor(attr.initializer.expression);
     if(value){translated.push(`${JSON.stringify(name)}:(${value})`);edits.push({start:attr.initializer.getStart(sf),end:attr.initializer.end,text:`{__uiAttributes[${JSON.stringify(name)}]}`});}
     else if(ts.isJsxExpression(attr.initializer))pending.push({...location(attr),reason:'data-driven-display-attribute',attribute:name,expression:attr.initializer.expression?.getText(sf)});
    }
   }
   if(translated.length){
    usedAttrs=true;if(keyAttr)edits.push({start:keyAttr.getStart(sf),end:keyAttr.end,text:''});const key=keyAttr?' '+keyAttr.getText(sf):'';
    edits.push({start:node.getStart(sf),end:node.getStart(sf),side:0,text:`<__CentralUiAttributes${key} source={{${translated.join(',')}}}>{__uiAttributes => (`});
    edits.push({start:node.end,end:node.end,side:1,text:')}</__CentralUiAttributes>'});
   }
   if(ts.isJsxElement(node)&&tag!=='textarea')for(const child of node.children){
    if(ts.isJsxText(child)){const text=jsxText(child.text);if(eligible(text))edits.push({start:child.pos,end:child.end,text:textElement({text,values:[]},child)});}
    else if(ts.isJsxExpression(child)&&child.expression){const translated=visibleExpression(child.expression);if(translated)edits.push({start:child.expression.getStart(sf),end:child.expression.end,text:translated});else visit(child.expression);}
    else visit(child);
   }
   return;
  }
  if(ts.isPropertyAssignment(node)&&metadata.has(node.name.getText(sf).replace(/^['"]|['"]$/g,''))){const value=literalTemplate(node.initializer,sf);if(value&&eligible(value.text))add(value.text,node,'display-metadata');}
  if(ts.isCallExpression(node)&&(['translateLabel','translateStatusMessage','setError','setErrorMessage','setSuccessMessage'].includes(node.expression.getText(sf))||/^toast\.(success|error|warning|info)$/.test(node.expression.getText(sf)))&&node.arguments[0]){const explicit=literalTemplate(node.arguments[0],sf);if(explicit&&eligible(explicit.text))add(explicit.text,node,'explicit-interface-key');}
  if(ts.isNewExpression(node)&&node.expression.getText(sf)==='Error'&&node.arguments?.[0]){const value=literalTemplate(node.arguments[0],sf);if(value&&eligible(value.text))add(value.text,node,'ui-message');}
  if(ts.isBinaryExpression(node)&&node.operatorToken.kind===ts.SyntaxKind.EqualsToken&&ts.isElementAccessExpression(node.left)&&['errs','errors'].includes(node.left.expression.getText(sf))){const value=literalTemplate(node.right,sf);if(value&&eligible(value.text))add(value.text,node,'validation-message');}
  const value=literalTemplate(node,sf);if(value&&value.text.includes('<'))for(const label of reportLabels(value.text))add(label,node,'report-label');
  ts.forEachChild(node,visit);
 }
 visit(sf);
 if(!usedText&&!usedAttrs&&!usedMessage&&!usedStatus)return {code:source,entries,pending};
 if(!collectOnly){
  edits.sort((a,b)=>b.start-a.start||b.end-a.end||(a.side||0)-(b.side||0));
  for(const e of edits)source=source.slice(0,e.start)+e.text+source.slice(e.end);
  source=`import {${[usedText?'UiText as __CentralUiText':'',usedAttrs?'UiAttributes as __CentralUiAttributes':'',usedMessage?'UiMessage as __CentralUiMessage':'',usedParam?'uiParam as __CentralUiParam':'',usedStatus?'UiStatus as __CentralUiStatus':''].filter(Boolean).join(',')}} from "/src/localization/UiTranslation";\n`+source;
 }
 return {code:source,entries,pending};
}
export default function centralLocalization(){return {name:'central-ui-localization',enforce:'pre',transform(code,id){const file=id.split('?')[0];if(file.includes('/node_modules/')||(!file.includes('/src/')&&!file.includes('\\src\\')))return null;const result=compileUi(code,file);return result.code===code?null:{code:result.code,map:null};}};}
