type Identity = {country:string;companyName:string;adminName:string;loginid:string};
export function registrationIdentityError(draft:Identity, throughStep:number, limits?:{companyCode:number;companyName:number}) {
 const nameMax=limits?.companyName||80;
 if(!draft.country.trim())return {step:0,field:'country',message:'Choose the country where your company is registered.'};
 if(!draft.companyName.trim()||draft.companyName.trim().length>nameMax)return {step:0,field:'companyName',message:`Enter a company name of 1 to ${nameMax} characters.`};
 if(throughStep<1)return null;
 if(!draft.adminName.trim()||draft.adminName.trim().length>50)return {step:1,field:'adminName',message:'Enter an administrator name of 1 to 50 characters.'};
 if(!/^[A-Za-z0-9_.-]{3,15}$/.test(draft.loginid.trim()))return {step:1,field:'loginid',message:'Choose an admin login ID of 3 to 15 letters, digits, dots, underscores or hyphens, such as bitadmin. Enter your email in Admin email.'};
 return null;
}
