import React, {useState} from "react";
import {api} from "../../api/client";
import {useToast} from "../../components/ui/AlertToast";
export interface FreightDocumentType {DOC_NR:string;DOC_DESC:string;IS_ACTIVE:string;JOB_TYPE?:string;TRANSPORT_MODE?:string}
export function FreightDocumentMasterPanel({companyCode,documents,onSaved}:{companyCode:string;documents:FreightDocumentType[];onSaved:()=>Promise<void>}){
 const [showInactive,setShowInactive]=useState(false);
 const visibleDocuments=documents.filter(doc=>showInactive || doc.IS_ACTIVE!=="N");
 const {toast}=useToast();const [code,setCode]=useState("");const [description,setDescription]=useState("");const [editing,setEditing]=useState(false);const [saving,setSaving]=useState(false);
 const save=async(doc:FreightDocumentType,create=false)=>{setSaving(true);try{const response=await api.post("/api/freight/tracker/masters/documents/save",{company_code:companyCode,doc_nr:create?undefined:doc.DOC_NR,doc_desc:doc.DOC_DESC,is_active:doc.IS_ACTIVE,create});await onSaved();setCode("");setDescription("");setEditing(false);toast.success(response.data?.message || "Company document saved");}catch(e:any){toast.error(e?.response?.data?.message||"Could not save document");}finally{setSaving(false);}};
 return <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:bg-slate-900">
 <p className="text-xs text-slate-500">Manage document types for this company. Choose required documents for each stage in Flow &amp; Role-Doc Linking. Deactivated documents remain available on existing jobs.</p>
 <form className="fw-document-form flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();void save({DOC_NR:code,DOC_DESC:description,IS_ACTIVE:"Y"},!editing);}}>
 <label className="text-xs font-semibold">Document number<input aria-label="Document number" readOnly value={code} className="block rounded border p-2" placeholder="Auto-generated on save" /></label>
 <label className="min-w-0 flex-1 text-xs font-semibold">Description<input aria-label="Document description" required maxLength={250} value={description} onChange={e=>setDescription(e.target.value)} className="block w-full rounded border p-2" /></label>
 <button disabled={saving} className="fw-button fw-button-primary rounded bg-[#00378C] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{editing?"Update document":"Add document"}</button>
 {editing&&<button className="fw-button fw-button-secondary" type="button" onClick={()=>{setEditing(false);setCode("");setDescription("");}}>Cancel</button>}</form>
 <label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={showInactive} onChange={e=>setShowInactive(e.target.checked)} /> Show inactive documents</label>
 <div className="fw-table-wrap fw-document-table overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr><th className="p-2">Document number</th><th>Description</th><th>Status</th><th>Actions</th></tr></thead><tbody>{visibleDocuments.map(doc=><tr key={doc.DOC_NR} className="border-t"><td className="p-2 font-mono">{doc.DOC_NR}</td><td>{doc.DOC_DESC}</td><td>{doc.IS_ACTIVE==='N'?"Inactive":"Active"}</td><td className="space-x-3"><button disabled={saving} onClick={()=>{setCode(doc.DOC_NR);setDescription(doc.DOC_DESC);setEditing(true);}}>Edit</button><button disabled={saving} onClick={()=>void save({...doc,IS_ACTIVE:doc.IS_ACTIVE==='N'?'Y':'N'})}>{doc.IS_ACTIVE==='N'?"Activate":"Deactivate"}</button></td></tr>)}</tbody></table></div></div>;
}
