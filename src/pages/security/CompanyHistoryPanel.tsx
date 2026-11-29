import {useEffect,useState} from 'react';
import {History,Search,RefreshCw,X,ChevronLeft,ChevronRight} from 'lucide-react';
import {api} from '../../api/client';
import {Button} from '../../components/ui/Button';
import './company-history.css';
type Entry={HISTORY_ID:number;COMPANY_CODE:string;PUBLIC_CODE?:string;COMPANY_NAME:string;DELETED_BY:string;DELETED_AT:string;DELETED_ROWS:number;fields?:Record<string,unknown>};
const errorText=(e:any)=>e.response?.data?.message||e.message||'Unable to load company history. Please retry.';
const date=(value:string)=>new Date(value.replace(' ','T')+'Z').toLocaleString();
const label=(value:string)=>value.toLowerCase().replace(/_/g,' ').replace(/\b\w/g,letter=>letter.toUpperCase());
function ArchivedValue({value}:{value:unknown}){
 if(value===null||value===undefined||value==='')return <span className="ch-muted">Not provided</span>;
 if(typeof value==='object')return <span>Archived binary value</span>;
 const text=String(value);
 return text.length>500?<details><summary>View archived value</summary><pre>{text}</pre></details>:<>{text}</>;
}
export function CompanyHistoryPanel({tenant}:{tenant:string}){
 const [data,setData]=useState<{rows:Entry[];count:number}>({rows:[],count:0}),[page,setPage]=useState(1),[query,setQuery]=useState(''),[search,setSearch]=useState(''),[revision,setRevision]=useState(0),[loading,setLoading]=useState(true),[detailLoading,setDetailLoading]=useState(false),[selected,setSelected]=useState<Entry|null>(null),[selectedId,setSelectedId]=useState<number|null>(null),[error,setError]=useState('');
 const path=`/api/security/platform/${encodeURIComponent(tenant)}/company-history`;
 useEffect(()=>{let live=true;setLoading(true);setError('');setSelected(null);setSelectedId(null);api.get(path,{params:{page,search}}).then(response=>{if(!response.data.success)throw new Error(response.data.message);if(live)setData(response.data.data);}).catch(e=>{if(live)setError(errorText(e));}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[path,page,search,revision]);
 useEffect(()=>{if(!selectedId){setSelected(null);return;}let live=true;setDetailLoading(true);setSelected(null);setError('');api.get(`${path}/${selectedId}`).then(response=>{if(!response.data.success)throw new Error(response.data.message);if(live)setSelected(response.data.data);}).catch(e=>{if(live)setError(errorText(e));}).finally(()=>{if(live)setDetailLoading(false);});return()=>{live=false;};},[path,selectedId]);
 return <section className="company-history"><header><div><h2><History size={21}/> Company history</h2><p>Company master details retained after permanent deletion. Operational records remain deleted.</p></div><Button variant="outline" disabled={loading} onClick={()=>setRevision(value=>value+1)}><RefreshCw size={16}/> Refresh history</Button></header>
  <form className="ch-search" onSubmit={event=>{event.preventDefault();setPage(1);setSearch(query.trim());}}><input aria-label="Search company history" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Company name, code or administrator"/><Button type="submit" variant="outline"><Search size={16}/> Search</Button></form>
  {error&&<p className="platform-error" role="alert">{error}</p>}
  <div className="ch-table"><table aria-busy={loading}><thead><tr><th>Company</th><th>Deleted on</th><th>Deleted by</th><th>Records removed</th><th><span className="sr-only">Company details</span></th></tr></thead><tbody>{loading?<tr><td colSpan={5} role="status">Loading company history...</td></tr>:data.rows.map(row=><tr key={row.HISTORY_ID}><td><strong>{row.COMPANY_NAME}</strong><small>{row.PUBLIC_CODE||row.COMPANY_CODE}{row.PUBLIC_CODE?` · ERP ${row.COMPANY_CODE}`:''}</small></td><td>{date(row.DELETED_AT)}</td><td>{row.DELETED_BY}</td><td>{Number(row.DELETED_ROWS).toLocaleString()}</td><td><Button variant="outline" size="sm" onClick={()=>setSelectedId(row.HISTORY_ID)}>View details</Button></td></tr>)}{!loading&&!data.rows.length&&<tr><td colSpan={5}><strong>No deleted companies found</strong><p>Future permanent deletions will appear here. Inactive companies remain under Security records → Companies → Inactive companies.</p></td></tr>}</tbody></table></div>
  <footer><span>{data.count} records · Page {page} of {Math.max(1,Math.ceil(data.count/20))}</span><div><Button size="sm" variant="outline" aria-label="Previous history page" disabled={loading||page<=1} onClick={()=>setPage(value=>value-1)}><ChevronLeft size={16}/></Button><Button size="sm" variant="outline" aria-label="Next history page" disabled={loading||page*20>=data.count} onClick={()=>setPage(value=>value+1)}><ChevronRight size={16}/></Button></div></footer>
  {detailLoading&&<p role="status">Loading archived company details...</p>}{selected&&<article className="ch-detail"><header><div><h3>{selected.COMPANY_NAME}</h3><p>Deleted by {selected.DELETED_BY} on {date(selected.DELETED_AT)}. Read-only company snapshot.</p></div><Button variant="ghost" aria-label="Close company history details" onClick={()=>setSelectedId(null)}><X size={18}/></Button></header><dl>{selected.PUBLIC_CODE&&<div className="ch-field"><dt>Public company code</dt><dd>{selected.PUBLIC_CODE}</dd></div>}{Object.entries(selected.fields||{}).map(([name,value])=><div className="ch-field" key={name}><dt>{label(name)}</dt><dd><ArchivedValue value={value}/></dd></div>)}</dl></article>}
 </section>;
}
