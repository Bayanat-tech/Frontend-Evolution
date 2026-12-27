import {AlertTriangle,Globe2,History,ShieldCheck} from 'lucide-react';
import {registrationDate} from './registrationRequestPresentation';

type Connection={ip:string|null;source:string;countryIso2:string|null;countryName:string|null;lookup:string;at:string;provider?:string};
export type RegistrationSecurity={requested:Connection|null;submitted:Connection|null;verificationEmails:number;lastVerificationEmailAt:string|null;countryMismatch:boolean;connectionCountryChanged:boolean};
const countryLabel=(connection?:Connection|null)=>connection?.lookup==='FOUND'?(connection.countryName||connection.countryIso2||'Unknown country'):connection?.lookup==='PRIVATE_IP'?'Private / proxy address':connection?'Country unavailable':'Not recorded';
export function RegistrationConnectionCell({security}:{security?:RegistrationSecurity}){
 const connection=security?.requested;
 return <div className="ra-connection-cell"><span className="ra-ip">{connection?.ip||'Not recorded'}</span><small>{countryLabel(connection)}</small>{security?.countryMismatch&&<span className="ra-connection-warning"><AlertTriangle size={13} aria-hidden="true"/> Country mismatch</span>}{!security?.countryMismatch&&security?.connectionCountryChanged&&<span className="ra-connection-warning"><AlertTriangle size={13} aria-hidden="true"/> Connection changed</span>}</div>;
}
export function RegistrationConnectionDetails({security,createdAt,submittedAt,reviewedAt,reviewedBy,reviewStatus}:{security?:RegistrationSecurity;createdAt:string;submittedAt?:string;reviewedAt?:string;reviewedBy?:string;reviewStatus:string}){
 const connections=[['Registration request',security?.requested],['Password & submission',security?.submitted]] as const;
 const history=[{label:'Registration requested',at:createdAt},
  ...(security?.lastVerificationEmailAt?[{label:`Verification email sent (${security.verificationEmails} total)`,at:security.lastVerificationEmailAt}]:[]),
  ...(submittedAt?[{label:'Email verified and submitted for approval',at:submittedAt}]:[]),
  ...(reviewedAt?[{label:`${reviewStatus==='REJECTED'?'Rejected':'Approved'}${reviewedBy?' by '+reviewedBy:''}`,at:reviewedAt}]:[])];
 return <section className="ra-connection-details" aria-label="Registration security"><h4><ShieldCheck size={17} aria-hidden="true"/> Registration security</h4>
  {security?.countryMismatch&&<p className="ra-security-notice"><AlertTriangle size={16} aria-hidden="true"/> A connection country differs from the company country. Check the applicant’s details before approval.</p>}
  {security?.connectionCountryChanged&&<p className="ra-security-notice">The connection country changed between registration and password submission.</p>}
  {connections.map(([label,connection])=><div className="ra-connection-entry" key={label}><strong><Globe2 size={14} aria-hidden="true"/>{label}</strong><dl><dt>IP address</dt><dd className="ra-ip">{connection?.ip||'Not recorded'}</dd><dt>IP country</dt><dd>{countryLabel(connection)}</dd>{connection&&<><dt>Captured</dt><dd>{registrationDate(connection.at)}</dd><dt>IP source</dt><dd>{connection.source==='TRUSTED_PROXY'?'Trusted proxy chain':connection.source==='DIRECT'?'Direct connection':'Unavailable'}</dd></>}</dl></div>)}
  <p className="ra-detail-note">IP country is approximate. VPNs, travel and business networks can affect it. A mismatch does not block registration or change company currency. Older requests may have no connection record.</p>
  <h4><History size={17} aria-hidden="true"/> Registration history</h4><ol className="ra-registration-history">{history.map(event=><li key={event.label}><span>{event.label}</span><time>{registrationDate(event.at)}</time></li>)}</ol>
 </section>;
}
