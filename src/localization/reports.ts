import type {TDocumentDefinitions} from 'pdfmake/interfaces';
import {getCurrentLocale,translateLabel} from './runtime';
export const reportFonts={
 Inter:{normal:'Inter-Regular.ttf',bold:'Inter-Bold.ttf',italics:'Inter-Regular.ttf',bolditalics:'Inter-Bold.ttf'},
 Amiri:{normal:'Amiri-Regular.ttf',bold:'Amiri-Bold.ttf',italics:'Amiri-Regular.ttf',bolditalics:'Amiri-Bold.ttf'},
};
let fonts:Promise<Record<string,string>>|undefined;
export function reportFontVfs(){
 fonts??=Promise.all(['Inter-Regular.ttf','Inter-Bold.ttf','Amiri-Regular.ttf','Amiri-Bold.ttf'].map(async name=>{
  const response=await fetch(`${import.meta.env.BASE_URL}fonts/reports/${name}`);if(!response.ok)throw Error('Unable to load report fonts. Please retry.');
  const bytes=new Uint8Array(await response.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return [name,btoa(binary)] as const;
 })).then(Object.fromEntries).catch(error=>{fonts=undefined;throw error;});return fonts;
}
/** Only report label/header nodes are changed. Data cells, company names and remarks are preserved. */
export function localizeReportLabels(doc:Document){
 const seen=new Set<Text>();
 for(const element of Array.from(doc.querySelectorAll('th,label,.label,[data-i18n-label]'))){
  if(element.closest('[translate="no"],[data-no-translate]'))continue;
  const walker=doc.createTreeWalker(element,4);let node:Node|null;
  while((node=walker.nextNode())){const text=node as Text;if(seen.has(text))continue;seen.add(text);const original=text.data,trim=original.trim();if(!trim)continue;
   const suffix=trim.endsWith(':')?':':'',label=suffix?trim.slice(0,-1).trim():trim,translated=translateLabel(label);if(translated!==label)text.data=original.replace(trim,()=>translated+suffix);
  }
 }
 doc.documentElement.lang=getCurrentLocale();doc.documentElement.dir=getCurrentLocale()==='ar'?'rtl':'ltr';
}
/** Reverse visual table columns without changing values or breaking colspan placeholder groups. */
export function reversePdfRow(row:any[]){const groups:any[][]=[];for(let i=0;i<row.length;){const width=Math.max(1,Number(row[i]?.colSpan)||1);groups.push(row.slice(i,i+width));i+=width;}return groups.reverse().flat();}
export function localizePdfDefinition<T extends TDocumentDefinitions>(definition:T,containsArabic=false):T{
 const rtl=getCurrentLocale()==='ar',arabic=rtl||containsArabic,seen=new WeakSet<object>();
 function walk(value:any):any{
  if(!value||typeof value!=='object'||seen.has(value))return value;seen.add(value);
  if(Array.isArray(value)){value.forEach(walk);return value;}
  if(arabic&&value.font==='Inter')value.font='Amiri';
  if(rtl&&value.characterSpacing)value.characterSpacing=0;
  if(rtl&&value.table?.body){value.table.body=value.table.body.map((row:any[])=>reversePdfRow(row));if(Array.isArray(value.table.widths)&&!seen.has(value.table.widths))value.table.widths.reverse();}
  if(rtl&&Array.isArray(value.columns))value.columns.reverse();
  for(const key of Object.keys(value)){if((key==='header'||key==='footer')&&typeof value[key]==='function'){const original=value[key];value[key]=(...args:any[])=>walk(original(...args));}else walk(value[key]);}
  return value;
 }
 if(arabic)definition.defaultStyle={...definition.defaultStyle,font:'Amiri',...(rtl?{alignment:'right' as const}:{})};
 return walk(definition);
}
