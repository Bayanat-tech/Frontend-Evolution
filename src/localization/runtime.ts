export type Locale='en'|'ar';
export type RuntimeCatalogue={language:Locale;messages:Record<string,string>;english:Record<string,string>};
const normalize=(text:string)=>text.trim().toLowerCase();
const parameters=(text:string)=>[...text.matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g)];
export function interpolateUi(text:string,values:Record<string,string|number>={}){return text.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g,(match,key)=>Object.prototype.hasOwnProperty.call(values,key)?String(values[key]):match);}
function activeModule(){
 if(typeof window==='undefined')return 'common';
 const module=window.location.pathname.split('/').filter(Boolean)[1]?.toLowerCase()||'common';
 return ({hr:'hcm',ims:'purchase_sales',accounts:'finance'})[module as 'hr'|'ims'|'accounts']||module;
}
function priority(key:string,kind:'label'|'message'){
 const module=activeModule(),prefix=kind==='message'?'api.':'ui.';
 return key.startsWith(`${prefix}${module}.`)?0:key.startsWith(`${prefix}common.`)?1:key.startsWith(prefix)?2:3;
}
function matchTemplate(text:string,template:{parts:string[];names:string[]}){
 const {parts,names}=template;if(!text.startsWith(parts[0]))return null;
 let position=parts[0].length;const values:Record<string,string>={};
 for(let i=0;i<names.length;i++){
  const literal=parts[i+1],last=i===names.length-1,end=last?text.length-literal.length:text.indexOf(literal,position);
  if(end<position||(last&&!text.endsWith(literal)))return null;
  const value=text.slice(position,end);if(values[names[i]]!==undefined&&values[names[i]]!==value)return null;
  values[names[i]]=value;position=end+literal.length;
 }
 return position===text.length?values:null;
}
/** A pure per-bundle translator prevents render-time reliance on a previous user's catalogue. */
export function createTranslationRuntime(catalogue:RuntimeCatalogue){
 const aliases=new Map<string,string[]>(),templates:Array<{key:string;parts:string[];names:string[]}>=[],cache=new Map<string,string>();
 for(const [key,text]of Object.entries(catalogue.english)){
  const name=normalize(text),keys=aliases.get(name)||[];keys.push(key);aliases.set(name,keys);
  const matches=parameters(text);
  if(matches.length&&matches.length<=12&&text.replace(/\{[A-Za-z][A-Za-z0-9_]*\}/g,'').trim().length>=3){
   const parts=text.split(/\{[A-Za-z][A-Za-z0-9_]*\}/g);if(!parts.slice(1,-1).some(part=>part===''))templates.push({key,parts,names:matches.map(m=>m[1])});
  }
 }
 templates.sort((a,b)=>b.parts.join('').length-a.parts.join('').length);
 function translate(text:string,kind:'label'|'message'){
  if(!text||text.length>4096||!aliases.size)return text;
  const cacheKey=`${kind}:${activeModule()}:${text}`,cached=cache.get(cacheKey);if(cached!==undefined)return cached;
  const keys=aliases.get(normalize(text));let result=text;
  if(keys?.length){const key=[...keys].sort((a,b)=>priority(a,kind)-priority(b,kind)||a.localeCompare(b))[0],value=catalogue.messages[key];if(value&&value!==catalogue.english[key])result=text.replace(text.trim(),()=>value.trim());}
  else for(const template of templates){const translated=catalogue.messages[template.key];if(!translated||translated===catalogue.english[template.key])continue;const values=matchTemplate(text,template);if(values){result=interpolateUi(translated,values);break;}}
  if(cache.size>=500)cache.clear();cache.set(cacheKey,result);return result;
 }
 return {language:catalogue.language,label:(text:string)=>translate(text,'label'),message:(text:string)=>translate(text,'message')};
}
export type TranslationRuntime=ReturnType<typeof createTranslationRuntime>;
let active=createTranslationRuntime({language:'en',messages:{},english:{}});
export function setActiveTranslationRuntime(runtime:TranslationRuntime){active=runtime;}
export function setRuntimeCatalogue(catalogue:RuntimeCatalogue){active=createTranslationRuntime(catalogue);}
export const getCurrentLocale=()=>active.language;
/** Interface labels and report headings only. Never pass stored business values. */
export const translateLabel=(text:string)=>active.label(text);
export const translateStatusMessage=(text:string)=>active.message(text);
/** Only status-envelope messages are translated; nested records, remarks and document data are untouched. */
export function localizeStatusEnvelope<T>(body:T):T{
 if(body&&typeof body==='object'&&typeof (body as any).success==='boolean'&&typeof (body as any).message==='string')return {...body,message:translateStatusMessage((body as any).message)};
 return body;
}
