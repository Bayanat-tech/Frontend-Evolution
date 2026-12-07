export type RegistrationLimits={companyCode?:number;companyName?:number;address?:number;address2?:number;adminName?:number;email?:number;fields?:Record<string,{maxLength:number;maxBytes:number}>};
type Identity = {country:string;companyName:string;adminName:string;loginid:string;address?:string;address2?:string;email?:string};
export const registrationByteLength=(value:string)=>new TextEncoder().encode(value).length;
export function registrationIdentityError(draft:Identity, throughStep:number, limits?:RegistrationLimits) {
 const nameMax=limits?.companyName||80;
 if(!draft.country.trim())return {step:0,field:'country',message:'Choose the country where your company is registered.'};
 if(!draft.companyName.trim()||draft.companyName.trim().length>nameMax)return {step:0,field:'companyName',message:`Enter a company name of 1 to ${nameMax} characters.`};
 for(const [field,label,step]of [['companyName','Company name',0],['address','Address line 1',0],['address2','Address line 2',0],['adminName','Administrator full name',1],['email','Admin email',1]] as const){
  if(step>throughStep)continue;
  const value=String(draft[field]||'').trim(),limit=limits?.fields?.[field];
  if(limit&&(Array.from(value).length>limit.maxLength||registrationByteLength(value)>limit.maxBytes))return {step,field,message:`${label} is too long. Maximum ${limit.maxBytes<=limit.maxLength?`${limit.maxBytes} bytes (${limit.maxBytes} English characters)`:`${limit.maxLength} characters`}.`};
 }
 if(throughStep<1)return null;
 if(!draft.adminName.trim()||draft.adminName.trim().length>50)return {step:1,field:'adminName',message:'Enter an administrator name of 1 to 50 characters.'};
 if(!/^[A-Za-z0-9_.-]{3,15}$/.test(draft.loginid.trim()))return {step:1,field:'loginid',message:'Choose an admin login ID of 3 to 15 letters, digits, dots, underscores or hyphens, such as bitadmin. Enter your email in Admin email.'};
 return null;
}
