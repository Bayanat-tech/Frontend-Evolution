import {useCallback,useEffect,useRef,useState} from 'react';
import {AlertCircle,CheckCircle2,Clock,Loader2,Mail,PauseCircle,PlayCircle,Plus,RefreshCw,Save,Search,Trash2} from 'lucide-react';
import {api} from '../../api/client';

type Props={companyCode:string;kind:'schedule'|'cc';roles:Array<{ROLE_DESC:string}>;stages:Array<{STAGE_CODE:string;TITLE:string;IS_ACTIVE?:string}>};
type CCRow={CONFIG_ID:string;TEAM_CODE:string;CC_EMAIL:string};
const splitEmails=(text:string)=>text.split(/[,;\n]+/).map(value=>value.trim()).filter(Boolean);
const validEmail=(text:string)=>text.length<=254&&/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(text);

export function FreightMailSettingsPanel({companyCode,kind,roles,stages}:Props){
 const request=useRef(0),scope=useRef('');scope.current=companyCode+'|'+kind;
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[loadFailed,setLoadFailed]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[rows,setRows]=useState<CCRow[]>([]);
 const [team,setTeam]=useState('ALL'),[email,setEmail]=useState(''),[time,setTime]=useState('17:30'),[recipients,setRecipients]=useState('');
 const [snapshot,setSnapshot]=useState({time:'17:30',recipients:''}),[filter,setFilter]=useState(''),[removing,setRemoving]=useState('');
 const [alertsEnabled,setAlertsEnabled]=useState(true);
 const [togglingAlerts,setTogglingAlerts]=useState(false);
 const load=useCallback(async()=>{
  const id=++request.current;setLoading(true);setLoadFailed(false);setError('');setNotice('');
  try{
   const result=await api.post(`/api/freight/tracker/admin/${kind==='cc'?'cc-configs/list':'daily-report/get'}`,{company_code:companyCode});
   if(id!==request.current)return;if(!result.data?.success)throw Error(result.data?.message||'Could not load settings.');
   if(kind==='cc'){setRows(result.data.data||[]);setAlertsEnabled(result.data.alerts_enabled!==false);}
   else{const next={time:result.data.data?.SEND_TIME||'17:30',recipients:result.data.data?.RECIPIENT_EMAILS||''};setTime(next.time);setRecipients(next.recipients);setSnapshot(next);}
  }catch(e:any){if(id===request.current){setLoadFailed(true);setError(e.response?.data?.message||e.message);}}
  finally{if(id===request.current)setLoading(false);}
 },[companyCode,kind]);
 useEffect(()=>{setSaving(false);setEmail('');setTeam('ALL');setFilter('');setRemoving('');setRows([]);void load();return()=>{request.current++;};},[load]);
 const save=async(event:React.FormEvent)=>{
  event.preventDefault();const current=scope.current;setError('');setNotice('');
  const addresses=splitEmails(recipients);
  if(kind==='cc'&&!validEmail(email.trim())){setError('Enter a valid email address.');return;}
  if(kind==='schedule'&&(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||addresses.some(address=>!validEmail(address)))){setError('Choose a send time and enter valid recipient email addresses.');return;}
  if(kind==='schedule'&&new TextEncoder().encode(addresses.join(',')).length>1000){setError('The recipient list is too long. Use fewer email addresses.');return;}
  setSaving(true);
  try{
   const result=await api.post(`/api/freight/tracker/admin/${kind==='cc'?'cc-configs/save':'daily-report/save'}`,kind==='cc'?{company_code:companyCode,team_code:team,cc_email:email.trim()}:{company_code:companyCode,send_time:time,recipient_emails:addresses.join(', ')});
   if(scope.current!==current)return;if(!result.data?.success)throw Error(result.data?.message||'Settings could not be saved.');
   if(kind==='cc'){setEmail('');await load();}else{setRecipients(addresses.join(', '));setSnapshot({time,recipients:addresses.join(', ')});}
   if(scope.current===current)setNotice(kind==='cc'?'CC recipient added.':addresses.length?'Daily report schedule saved.':'Daily report schedule disabled.');
  }catch(e:any){if(scope.current===current)setError(e.response?.data?.message||e.message);}
  finally{if(scope.current===current)setSaving(false);}
 };
 const remove=async(row:CCRow)=>{
  const current=scope.current;setSaving(true);setError('');setNotice('');
  try{const result=await api.post('/api/freight/tracker/admin/cc-configs/delete',{company_code:companyCode,config_id:row.CONFIG_ID});if(scope.current!==current)return;if(!result.data?.success)throw Error(result.data?.message||'Recipient could not be removed.');await load();if(scope.current===current){setRemoving('');setNotice('CC recipient removed.');}}
  catch(e:any){if(scope.current===current)setError(e.response?.data?.message||e.message);}
  finally{if(scope.current===current)setSaving(false);}
 };
 const toggleAlerts=async()=>{
  const current=scope.current;const nextEnabled=!alertsEnabled;setTogglingAlerts(true);setError('');setNotice('');
  try{
   const result=await api.post('/api/freight/tracker/admin/alerts/toggle',{company_code:companyCode,enabled:nextEnabled});
   if(scope.current!==current)return;
   if(!result.data?.success)throw Error(result.data?.message||'Could not update alert status.');
   setAlertsEnabled(nextEnabled);
   setNotice(nextEnabled?'Freight SLA & Overdue email alerts started.':'Freight SLA & Overdue email alerts stopped.');
  }catch(e:any){if(scope.current===current)setError(e.response?.data?.message||e.message);}
  finally{if(scope.current===current)setTogglingAlerts(false);}
 };
 const choices=new Map<string,string>([['ALL','All stages and roles']]);roles.forEach(row=>choices.set(row.ROLE_DESC,row.ROLE_DESC));stages.forEach(row=>choices.set(row.STAGE_CODE,row.TITLE));rows.forEach(row=>{if(!choices.has(row.TEAM_CODE))choices.set(row.TEAM_CODE,row.TEAM_CODE);});
 const visible=rows.filter(row=>(row.CC_EMAIL+' '+(choices.get(row.TEAM_CODE)||row.TEAM_CODE)).toLowerCase().includes(filter.toLowerCase()));
 const addresses=splitEmails(recipients),disabled=loading||saving||loadFailed;
 const dirty=time!==snapshot.time||recipients!==snapshot.recipients;
 const Icon=kind==='schedule'?Clock:Mail;
 return <section className="fw-mail-panel" aria-labelledby={`fw-${kind}-heading`}>
  <header className="fw-panel-heading"><div className="fw-heading-copy"><span className="fw-heading-icon"><Icon size={20} aria-hidden="true" /></span><div><h2 id={`fw-${kind}-heading`}>{kind==='schedule'?'Daily report schedule':'CC mail settings'}</h2><p>{kind==='schedule'?'Choose when your company receives its daily operational summary.':'Choose who receives a copy of your company’s workflow notifications.'}</p></div></div><div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>{kind==='cc'&&<button type="button" className={alertsEnabled?'fw-button fw-button-secondary':'fw-button fw-button-primary'} disabled={loading||saving||togglingAlerts} onClick={()=>void toggleAlerts()} title={alertsEnabled?'Stop SLA & overdue email alerts for this company':'Start SLA & overdue email alerts for this company'}>{togglingAlerts?<Loader2 size={15} className="animate-spin" aria-hidden="true" />:alertsEnabled?<PauseCircle size={15} aria-hidden="true" />:<PlayCircle size={15} aria-hidden="true" />}{togglingAlerts?'Updating...':alertsEnabled?'Stop Alerts':'Start Alerts'}</button>}<button type="button" className="fw-button fw-button-secondary" disabled={loading||saving||togglingAlerts} onClick={()=>void load()}><RefreshCw size={15} className={loading?'animate-spin':''} aria-hidden="true" />Refresh</button></div></header>
  {error&&<div role="alert" className="fw-feedback fw-feedback-error"><AlertCircle size={17} aria-hidden="true" /><span>{error}</span></div>}
  {notice&&<div role="status" className="fw-feedback fw-feedback-success"><CheckCircle2 size={17} aria-hidden="true" /><span>{notice}</span></div>}
  {loading?<div className="fw-loading" role="status"><Loader2 size={20} className="animate-spin" aria-hidden="true" />Loading company settings...</div>:kind==='schedule'?<form className="fw-schedule-layout" onSubmit={save}>
   <div className="fw-schedule-fields"><div className="fw-field"><label htmlFor="fw-send-time">Send time</label><div className="fw-time-row"><input id="fw-send-time" type="time" required value={time} disabled={disabled} onChange={event=>setTime(event.target.value)} /><span className="fw-timezone">Asia/Muscat · UTC+04:00</span></div></div>
    <div className="fw-field"><label htmlFor="fw-recipients">Recipient emails</label><textarea id="fw-recipients" rows={4} disabled={disabled} value={recipients} onChange={event=>setRecipients(event.target.value)} placeholder="operations@company.com, manager@company.com" aria-describedby="fw-recipient-help" /><p id="fw-recipient-help" className="fw-help">Separate addresses with commas, semicolons, or new lines.</p></div>
    <footer className="fw-form-actions"><button type="submit" className="fw-button fw-button-primary" disabled={disabled}>{saving?<Loader2 size={15} className="animate-spin" aria-hidden="true" />:<Save size={15} aria-hidden="true" />}{saving?'Saving...':'Save schedule'}</button><button type="button" className="fw-button fw-button-secondary" disabled={disabled||!dirty} onClick={()=>{setTime(snapshot.time);setRecipients(snapshot.recipients);setError('');setNotice('');}}>Reset changes</button></footer>
   </div>
   <aside className="fw-schedule-preview" aria-label="Schedule preview"><h3>Schedule preview</h3><dl><div><dt>Frequency</dt><dd>Every day</dd></div><div><dt>Send time</dt><dd>{time||'Choose a time'} <span>Muscat time</span></dd></div><div><dt>Recipients</dt><dd>{addresses.length} email {addresses.length===1?'address':'addresses'}</dd></div></dl><p className="fw-help">Leave recipient emails empty and save to disable the daily report.</p></aside>
  </form>:<>
   <form className="fw-cc-form" onSubmit={save}><div className="fw-field"><label htmlFor="fw-cc-scope">Send a copy for</label><select id="fw-cc-scope" value={team} disabled={disabled} onChange={event=>setTeam(event.target.value)}><option value="ALL">All stages and roles</option><optgroup label="Company roles">{roles.map(role=><option key={role.ROLE_DESC} value={role.ROLE_DESC}>{role.ROLE_DESC}</option>)}</optgroup><optgroup label="Process stages">{stages.filter(stage=>stage.IS_ACTIVE!=='N'&&!roles.some(role=>role.ROLE_DESC===stage.STAGE_CODE)).map(stage=><option key={stage.STAGE_CODE} value={stage.STAGE_CODE}>{stage.TITLE}</option>)}</optgroup>{rows.some(row=>!roles.some(role=>role.ROLE_DESC===row.TEAM_CODE)&&!stages.some(stage=>stage.STAGE_CODE===row.TEAM_CODE)&&row.TEAM_CODE!=='ALL')&&<optgroup label="Existing settings">{[...choices].filter(([code])=>code!=='ALL'&&!roles.some(role=>role.ROLE_DESC===code)&&!stages.some(stage=>stage.STAGE_CODE===code)).map(([code,label])=><option key={code} value={code}>{label}</option>)}</optgroup>}</select></div><div className="fw-field"><label htmlFor="fw-cc-email">Email address</label><input id="fw-cc-email" type="email" autoComplete="email" required maxLength={254} disabled={disabled} value={email} onChange={event=>setEmail(event.target.value)} placeholder="name@company.com" /></div><button type="submit" className="fw-button fw-button-primary" disabled={disabled||!email.trim()}>{saving?<Loader2 size={15} className="animate-spin" aria-hidden="true" />:<Plus size={15} aria-hidden="true" />}Add recipient</button></form>
   <div className="fw-recipient-list-heading"><h3>Configured recipients <span className="fw-count">{rows.length}</span></h3>{rows.length>0&&<label className="fw-search"><Search size={15} aria-hidden="true" /><input aria-label="Search CC recipients" placeholder="Search recipients or scope" value={filter} onChange={event=>setFilter(event.target.value)} /></label>}</div>
   {rows.length===0?<div className="fw-empty"><Mail size={26} aria-hidden="true" /><h3>No CC recipients yet</h3><p>Add an email address above, then choose all notifications, a company role, or a process stage.</p></div>:<div className="fw-table-wrap"><table className="fw-cc-table"><thead><tr><th scope="col">Notification scope</th><th scope="col">CC recipient</th><th scope="col">Actions</th></tr></thead><tbody>{visible.map(row=><tr key={row.CONFIG_ID}><td><span className="fw-scope-label">{choices.get(row.TEAM_CODE)||row.TEAM_CODE}</span><span className="fw-scope-type">{row.TEAM_CODE==='ALL'?'All workflow notifications':roles.some(role=>role.ROLE_DESC===row.TEAM_CODE)?'Company role':'Process stage'}</span></td><td className="fw-email-cell">{row.CC_EMAIL}</td><td><div className="fw-row-actions">{removing===row.CONFIG_ID?<><button type="button" disabled={disabled} className="fw-button fw-button-danger" onClick={()=>void remove(row)}>Confirm remove</button><button type="button" disabled={disabled} className="fw-button fw-button-secondary" onClick={()=>setRemoving('')}>Cancel</button></>:<button type="button" disabled={disabled} className="fw-button fw-button-remove" aria-label={`Remove ${row.CC_EMAIL} from ${choices.get(row.TEAM_CODE)}`} onClick={()=>setRemoving(row.CONFIG_ID)}><Trash2 size={14} aria-hidden="true" />Remove</button>}</div></td></tr>)}</tbody></table>{!visible.length&&<p className="fw-no-results">No recipients match your search.</p>}</div>}
  </>}
 </section>;
}
