import {useEffect,useMemo,useRef,useState} from 'react';
import type {ChangeEvent} from 'react';
import {api} from '../../api/client';
import {useLanguage} from '../../state/LanguageContext';
type Row={KEY_CODE:string;MODULE_CODE:string;DEFAULT_EN:string;TEXT_VALUE:string|null;FALLBACK_TEXT:string;VERSION_NO:number;REVIEW_STATUS?:string;REVIEWED_BY?:string;SOURCE_COUNT?:number;SHARED_TEXT?:string|null;SHARED_REVIEW_STATUS?:string;SHARED_REVIEWED_BY?:string};
const pageSize=100;
const hasTranslation=(row:Row)=>!!(row.TEXT_VALUE||row.SHARED_TEXT);
const reviewState=(row:Row)=>row.TEXT_VALUE?row.REVIEW_STATUS:row.SHARED_REVIEW_STATUS;
const reviewUser=(row:Row)=>row.TEXT_VALUE?row.REVIEWED_BY:row.SHARED_REVIEWED_BY;
export function TranslationMasterPanel({tenant,company}:{tenant:string;company:string}){
 const {refresh}=useLanguage();
 const [language,setLanguage]=useState('ar'),[rows,setRows]=useState<Row[]>([]),[query,setQuery]=useState(''),[module,setModule]=useState(''),[status,setStatus]=useState('all'),[page,setPage]=useState(0);
 const [editing,setEditing]=useState(''),[text,setText]=useState(''),[reviewed,setReviewed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[canEdit,setCanEdit]=useState(false);
 const active=useRef(true),inputRef=useRef<HTMLInputElement>(null),scope=tenant==='root'?{tenantId:'*',companyCode:'*'}:{tenantId:tenant,companyCode:company};
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 async function load(){setBusy(true);setError('');try{const res=await api.get('/api/localization/translations',{params:{...scope,language}});if(active.current){setRows(res.data.data.rows);setCanEdit(res.data.data.canEdit);}}catch(e:any){if(active.current)setError(e?.response?.data?.message||'Unable to load translations. Check that both central localization migrations are installed.');}finally{if(active.current)setBusy(false);}}
 useEffect(()=>{setEditing('');setRows([]);if(tenant!=='root'&&!company)return;void load();},[tenant,company,language]);
 useEffect(()=>{setPage(0);},[query,module,status,language]);
 const shown=useMemo(()=>rows.filter(row=>(!module||row.MODULE_CODE===module)&&(status==='all'||(status==='missing'&&!hasTranslation(row))||(status==='draft'&&hasTranslation(row)&&reviewState(row)!=='REVIEWED')||(status==='reviewed'&&reviewState(row)==='REVIEWED'))&&`${row.KEY_CODE} ${row.DEFAULT_EN} ${row.TEXT_VALUE||''}`.toLowerCase().includes(query.toLowerCase())),[rows,module,query,status]);
 const pages=Math.max(1,Math.ceil(shown.length/pageSize)),currentPage=Math.min(page,pages-1),visible=shown.slice(currentPage*pageSize,(currentPage+1)*pageSize);
 async function refreshApp(){await refresh().catch(()=>{if(active.current)setNotice('Translations saved. Reload the application to display the updated wording.');});}
 async function save(row:Row,reset=false){setBusy(true);setError('');setNotice('');try{await api.put('/api/localization/translations',{...scope,language,key:row.KEY_CODE,text,reviewed,version:row.VERSION_NO,reset});if(!active.current)return;setEditing('');setNotice(reset?'Company override reset.':'Translation saved.');await load();await refreshApp();}catch(e:any){if(active.current)setError(e?.response?.data?.message||'Unable to save translation');}finally{if(active.current)setBusy(false);}}
 async function exportJson(){setBusy(true);setError('');try{const res=await api.get('/api/localization/export',{params:{...scope,language}});const blob=new Blob([JSON.stringify(res.data.data,null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`translations-${scope.tenantId}-${scope.companyCode}-${language}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e:any){if(active.current)setError(e?.response?.data?.message||'Unable to export translations');}finally{if(active.current)setBusy(false);}}
 async function importJson(event:ChangeEvent<HTMLInputElement>){const file=event.target.files?.[0];event.target.value='';if(!file)return;setBusy(true);setError('');setNotice('');let saved=0;
  try{if(file.size>15*1024*1024)throw Error('Choose a JSON file smaller than 15 MB');const data=JSON.parse((await file.text()).replace(/^\uFEFF/,''));if(data.formatVersion!==1||!Array.isArray(data.entries))throw Error('Choose a version 1 translation catalogue');
   if(data.language&&data.language!==language)throw Error('The file language does not match the selected language');
   if(data.tenantId&&(data.tenantId!==scope.tenantId||data.companyCode!==scope.companyCode))throw Error('The file belongs to another translation scope. Export the selected scope first.');
   const entries=data.entries.map((entry:any)=>({key:entry.key,en:entry.en,text:entry.text??entry[language],reviewed:entry.reviewed===true})).filter((entry:any)=>typeof entry.text==='string'&&entry.text.trim());
   if(!entries.length)throw Error('The file has no completed translations to import');
   if(new Set(entries.map((entry:any)=>entry.key)).size!==entries.length)throw Error('The file contains duplicate translation keys');
   const current=await api.get('/api/localization/export',{params:{...scope,language}});let version=current.data.data.version;
   for(let i=0;i<entries.length;i+=500){if(!active.current)break;const response=await api.put('/api/localization/import',{...scope,language,version,entries:entries.slice(i,i+500)});version=response.data.data.version;saved+=response.data.data.count;if(active.current)setNotice(`Imported ${saved} of ${entries.length} translations.`);}
   if(active.current){await load();await refreshApp();}
  }catch(e:any){if(active.current){setError(`${e?.response?.data?.message||e.message||'Import failed'}. ${saved} translations saved before this error.`);if(saved)await load();}}finally{if(active.current)setBusy(false);}
 }
 if(tenant!=='root'&&!company)return <p className="platform-context-help">Select a company to manage its translation overrides.</p>;
 return <section className="translation-master" aria-label="Translation Master">
  <div className="translation-master-heading"><div><h2>Translation Master</h2><p>{tenant==='root'?'Shared English and Arabic wording for all tenants.':'Company wording overrides; other companies keep the shared translations.'}</p><p>Interface labels only. Entered business data, identifiers and permissions remain unchanged.</p></div><button type="button" disabled={busy} onClick={()=>void load()}>Refresh</button></div>
  <div className="translation-master-filters">
   <label>Language<select value={language} disabled={busy} onChange={e=>setLanguage(e.target.value)}><option value="ar">العربية</option><option value="en">English</option></select></label>
   <label>Module<select value={module} onChange={e=>setModule(e.target.value)}><option value="">All modules</option>{[...new Set(rows.map(r=>r.MODULE_CODE))].sort().map(m=><option key={m} value={m}>{m}</option>)}</select></label>
   <label>Review status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All</option><option value="missing">Missing translation</option><option value="draft">Needs review</option><option value="reviewed">Reviewed</option></select></label>
   <label>Find a label<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Key, English or Arabic text"/></label>
  </div>
  <div className="translation-master-import"><button disabled={busy} type="button" onClick={()=>void exportJson()}>Export JSON for review</button><button disabled={busy||!canEdit} type="button" onClick={()=>inputRef.current?.click()}>Import reviewed JSON</button><input ref={inputRef} type="file" accept="application/json,.json" hidden onChange={e=>void importJson(e)}/></div>
  {!canEdit&&!busy&&<p role="status">Shared translations are read-only for scoped administrators. Select an authorized tenant and company to manage its overrides.</p>}
  {error&&<p className="platform-error" role="alert">{error}</p>}{notice&&<p className="platform-notice" role="status">{notice}</p>}
  <p>{shown.length} labels match. {rows.filter(row=>!hasTranslation(row)).length} missing translations in this scope. Review Arabic business terminology before marking a translation as reviewed.</p>
  <div className="translation-master-scroll"><table><thead><tr><th>Key / module</th><th>English source</th><th>{language==='ar'?'Arabic text':'English text'}</th><th>Review status</th><th>Actions</th></tr></thead><tbody>{visible.map(row=><tr key={row.KEY_CODE}>
   <td dir="ltr"><code>{row.KEY_CODE}</code><small>{row.MODULE_CODE} · {row.SOURCE_COUNT||0} source locations</small></td><td dir="ltr">{row.DEFAULT_EN}</td>
   <td dir={language==='ar'?'rtl':'ltr'}>{editing===row.KEY_CODE?<textarea aria-label={`Translation for ${row.KEY_CODE}`} value={text} onChange={e=>{setText(e.target.value);setReviewed(false);}} maxLength={1000}/>:row.TEXT_VALUE||row.FALLBACK_TEXT}{!row.TEXT_VALUE&&tenant!=='root'&&<small>Shared fallback</small>}</td>
   <td>{editing===row.KEY_CODE?<label><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/> Reviewed by a business reviewer</label>:row.REVIEW_STATUS==='REVIEWED'?<><span>Reviewed</span><small>{reviewUser(row)}</small></>:hasTranslation(row)?'Needs review':'Missing translation'}</td>
   <td>{editing===row.KEY_CODE?<><button disabled={busy||!text.trim()} type="button" onClick={()=>void save(row)}>Save</button><button disabled={busy} type="button" onClick={()=>setEditing('')}>Cancel</button></>:<><button disabled={busy||!canEdit} type="button" onClick={()=>{setEditing(row.KEY_CODE);setText(row.TEXT_VALUE||row.FALLBACK_TEXT);setReviewed(row.REVIEW_STATUS==='REVIEWED');}}>Edit</button>{tenant!=='root'&&row.TEXT_VALUE&&<button disabled={busy||!canEdit} type="button" onClick={()=>void save(row,true)}>Reset override</button>}</>}</td>
  </tr>)}</tbody></table></div>
  <div className="translation-master-import"><button type="button" disabled={busy||currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous</button><span>Page {currentPage+1} / {pages}</span><button type="button" disabled={busy||currentPage+1>=pages} onClick={()=>setPage(currentPage+1)}>Next</button></div>
 </section>;
}
