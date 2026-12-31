import * as XLSX from 'xlsx';
const strFromU8=(bytes:Uint8Array)=>new TextDecoder().decode(bytes);
const strToU8=(text:string)=>new TextEncoder().encode(text);
type Archive={FullPaths:string[];FileIndex:Array<{type:number;content:Uint8Array;size?:number}>};
const CFB=(XLSX as unknown as {CFB:{read:(bytes:Uint8Array,options:object)=>Archive;write:(archive:Archive,options:object)=>ArrayBuffer;utils:{cfb_add:(archive:Archive,name:string,bytes:Uint8Array)=>void}}}).CFB;
import {getCurrentLocale,translateLabel} from './runtime';
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const xmlNs='http://www.w3.org/XML/1998/namespace';
function xml(text:string){const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('Unable to read the generated Excel report.');return doc;}
const elements=(node:Document|Element,name:string)=>Array.from(node.getElementsByTagNameNS(ns,name));
const plain=(element:Element)=>elements(element,'t').map(t=>t.textContent||'').join('');
const normalized=(text:string)=>text.replace(/\s+/g,' ').trim();
/** Uses header signatures from the same report HTML; never translates arbitrary workbook values. */
export async function localizeReportWorkbook(blob:Blob,reportHtml:string):Promise<Blob>{
 if(getCurrentLocale()!=='ar')return blob;
 if(blob.size>50*1024*1024)throw Error('The report is too large to translate in this browser.');
 const html=new DOMParser().parseFromString(reportHtml,'text/html');
 const signatures=Array.from(html.querySelectorAll('tr')).map(row=>Array.from(row.querySelectorAll('th')).map(cell=>normalized(cell.textContent||''))).filter(row=>row.length>=2);
 const container=CFB.read(new Uint8Array(await blob.arrayBuffer()),{type:'array'});
 const archive:Record<string,Uint8Array>={},prefix=container.FullPaths[0];
 container.FullPaths.forEach((file,i)=>{if(container.FileIndex[i].type===2)archive[file.startsWith(prefix)?file.slice(prefix.length):file]=new Uint8Array(container.FileIndex[i].content);});
 if(!archive['xl/workbook.xml'])return blob;
 if(Object.values(archive).reduce((sum,bytes)=>sum+bytes.byteLength,0)>160*1024*1024)throw Error('The report is too large to translate in this browser.');
 const shared=archive['xl/sharedStrings.xml']?elements(xml(strFromU8(archive['xl/sharedStrings.xml'])),'si').map(plain):[];
 for(const name of Object.keys(archive).filter(name=>/^xl\/worksheets\/sheet\d+\.xml$/.test(name))){
  const doc=xml(strFromU8(archive[name])),used=new Set<number>();
  for(const row of elements(doc,'row')){
   const cells=Array.from(row.children).filter(cell=>cell.localName==='c');
   const values=cells.map(cell=>cell.getAttribute('t')==='s'?shared[Number(elements(cell,'v')[0]?.textContent)]||'':cell.getAttribute('t')==='inlineStr'?plain(cell):elements(cell,'v')[0]?.textContent||'');
   const signature=signatures.findIndex((header,index)=>!used.has(index)&&header.length===values.length&&header.every((label,i)=>label===normalized(values[i])));
   if(signature<0)continue;used.add(signature);
   cells.forEach((cell,i)=>{
    if(elements(cell,'f').length)return;const translated=translateLabel(values[i]);if(translated===values[i])return;
    Array.from(cell.children).filter(node=>['v','is'].includes(node.localName)).forEach(node=>node.remove());
    cell.setAttribute('t','inlineStr');const inline=doc.createElementNS(ns,'is'),text=doc.createElementNS(ns,'t');text.setAttributeNS(xmlNs,'xml:space','preserve');text.textContent=translated;inline.append(text);cell.append(inline);
   });
  }
  let view=elements(doc,'sheetView')[0];if(!view){const views=doc.createElementNS(ns,'sheetViews');view=doc.createElementNS(ns,'sheetView');view.setAttribute('workbookViewId','0');views.append(view);const anchor=Array.from(doc.documentElement.children).find(node=>['sheetFormatPr','cols','sheetData'].includes(node.localName));doc.documentElement.insertBefore(views,anchor||null);}
  view.setAttribute('rightToLeft','1');archive[name]=strToU8(new XMLSerializer().serializeToString(doc));
 }
 // Unmodified package parts retain their exact contents, including formulas, styles, charts and relationships.
 container.FullPaths.forEach((file,index)=>{const name=file.startsWith(prefix)?file.slice(prefix.length):file;if(container.FileIndex[index].type===2&&archive[name]){container.FileIndex[index].content=archive[name];container.FileIndex[index].size=archive[name].byteLength;}});
 const bytes=CFB.write(container,{fileType:'zip',type:'array',compression:true});return new Blob([new Uint8Array(bytes).buffer],{type:blob.type||'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
