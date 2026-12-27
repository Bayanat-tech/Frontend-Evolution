export function registrationDate(value?:string,part:'date'|'time'|'full'='full') {
 if(!value)return 'Not provided';
 const date=new Date(value.replace(' ','T')+(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)?'':'Z'));
 if(!Number.isFinite(date.getTime()))return 'Not provided';
 return part==='date'?date.toLocaleDateString(undefined,{day:'2-digit',month:'short',year:'numeric'}):part==='time'?date.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}):date.toLocaleString();
}
export function registrationTrial(row:{REVIEW_STATUS:string;SETUP_STATUS:string;TRIAL_END_AT?:string;TRIAL_DAYS_REMAINING?:number|null},now=Date.now()) {
 if(row.REVIEW_STATUS==='REJECTED')return {label:'Not applicable',tone:'neutral',note:'Registration rejected'};
 if(!['APPROVED','EXISTING'].includes(row.REVIEW_STATUS)||row.SETUP_STATUS!=='READY')return {label:'Not started',tone:'neutral',note:'Starts after approval and setup'};
 let days=row.TRIAL_DAYS_REMAINING;
 if(days==null&&row.TRIAL_END_AT){const end=Date.parse(row.TRIAL_END_AT.replace(' ','T')+(/(?:Z|[+-]\d{2}:\d{2})$/i.test(row.TRIAL_END_AT)?'':'Z'));if(Number.isFinite(end))days=Math.max(0,Math.ceil((end-now)/86400000));}
 if(days==null)return {label:'Not tracked',tone:'neutral',note:'No trial end date recorded'};
 return days<=0?{label:'Trial ended',tone:'ended',note:row.TRIAL_END_AT?`Ended ${registrationDate(row.TRIAL_END_AT,'date')}`:'Trial period complete'}:{label:`${days} ${days===1?'day':'days'} left`,tone:days<=2?'ending':'active',note:row.TRIAL_END_AT?`Ends ${registrationDate(row.TRIAL_END_AT,'date')}`:'Trial in progress'};
}
export const registrationStatusGuide=[
 {label:'Verification',code:'UNVERIFIED',tone:'unverified',meaning:'Applicant must verify their email and set a password.'},
 {label:'Pending review',code:'PENDING',tone:'pending',meaning:'Submitted for admin approval. The trial has not started.'},
 {label:'Approved',code:'APPROVED',tone:'approved',meaning:'Approved by an admin. Access begins when setup is ready.'},
 {label:'Rejected',code:'REJECTED',tone:'rejected',meaning:'Not approved. The applicant cannot sign in.'},
 {label:'Existing company',code:'EXISTING',tone:'approved',meaning:'Already active before manual registration approval was introduced.'},
 {label:'Expired link',code:'',tone:'unverified',meaning:'Applicant must request a fresh verification email.'},
];
