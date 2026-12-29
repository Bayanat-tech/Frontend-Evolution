import {createTranslationRuntime,setActiveTranslationRuntime} from '../localization/runtime';
import {createContext,useCallback,useContext,useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {api,setApiLanguage} from '../api/client';
import {useAuth} from './AuthContext';
type Language='en'|'ar';
function publicLanguage():Language{try{return localStorage.getItem('bayanat.public.language')==='ar'?'ar':'en';}catch{return 'en';}}
type Bundle={language:Language;direction:'ltr'|'rtl';version:number;messages:Record<string,string>;english:Record<string,string>;scope:{tenantId:string;companyCode:string}};
type State={language:Language;busy:boolean;error:string;t:(key:string,fallback?:string,values?:Record<string,string|number>)=>string;label:(text:string)=>string;message:(text:string)=>string;switchLanguage:(language:Language)=>Promise<void>;refresh:()=>Promise<void>};
const empty:Bundle={language:'en',direction:'ltr',version:0,messages:{},english:{},scope:{tenantId:'',companyCode:''}};
function interpolate(text:string,values:Record<string,string|number>={}){return text.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g,(match,key)=>Object.prototype.hasOwnProperty.call(values,key)?String(values[key]):match);}
const defaults:State={language:'en',busy:false,error:'',t:(key,fallback,values)=>interpolate(fallback||key,values),label:text=>text,message:text=>text,switchLanguage:async()=>{},refresh:async()=>{}};
const LanguageContext=createContext<State>(defaults);
export const useLanguage=()=>useContext(LanguageContext);
export function LanguageProvider({children}:{children:ReactNode}){
 const {user,isAuthenticated}=useAuth();
 const login=user?.loginid||user?.LOGINID||'',tenant=user?.tenantId||'',company=user?.company_code||user?.COMPANY_CODE||'';
 const identity=isAuthenticated?JSON.stringify([login,tenant,company]):'@public';
 const identityRef=useRef(identity);identityRef.current=identity;
 const [loaded,setLoaded]=useState({identity:'',bundle:empty}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const bundle=loaded.identity===identity?loaded.bundle:empty,sequence=useRef(0),switchRequest=useRef(0);
 const translations=useMemo(()=>createTranslationRuntime(bundle),[bundle]);
 const fetchBundle=useCallback(async(language?:Language,signal?:AbortSignal)=>{
  const response=await api.get(isAuthenticated?'/api/localization/bundle':'/api/localization/public-bundle',{params:language?{language}:undefined,signal});
  const next=response.data?.data as Bundle;
  if(!response.data?.success||!['en','ar'].includes(next?.language)||!next.messages||!next.english)throw new Error('Invalid language response');
  if(next.scope.tenantId!==(isAuthenticated?tenant:'*')||next.scope.companyCode!==(isAuthenticated?company:'*'))throw new Error('Language scope does not match your company');
  return next;
 },[tenant,company,isAuthenticated]);
 useEffect(()=>{
  const request=++sequence.current,controller=new AbortController();switchRequest.current=0;setError('');setBusy(false);
  if(!identity){setLoaded({identity:'',bundle:empty});return;}
  setLoaded({identity,bundle:empty});setBusy(true);
  void fetchBundle(isAuthenticated?undefined:publicLanguage(),controller.signal).then(next=>{if(sequence.current===request&&identityRef.current===identity)setLoaded({identity,bundle:next});})
   .catch(e=>{if(!controller.signal.aborted&&sequence.current===request)setError(e?.response?.data?.message||'Language service unavailable. English is displayed.');})
   .finally(()=>{if(sequence.current===request)setBusy(false);});
  return()=>{controller.abort();sequence.current++;};
 },[identity,fetchBundle]);
 useLayoutEffect(()=>{setActiveTranslationRuntime(translations);document.documentElement.lang=bundle.language;document.documentElement.dir=bundle.direction;setApiLanguage(bundle.language);},[translations,bundle.language,bundle.direction]);
 const refresh=useCallback(async()=>{const captured=identity,request=sequence.current,next=await fetchBundle(bundle.language);if(identityRef.current===captured&&sequence.current===request)setLoaded({identity:captured,bundle:next});},[identity,fetchBundle,bundle.language]);
 const switchLanguage=useCallback(async(language:Language)=>{
  if(busy||!identity||switchRequest.current)return;
  const request=++sequence.current,captured=identity;switchRequest.current=request;setBusy(true);setError('');
  try{const next=await fetchBundle(language);if(identityRef.current!==captured)return;
   if(isAuthenticated){const saved=await api.put('/api/localization/preference',{language});if(!saved.data?.success)throw new Error('Unable to save language preference');}else{try{localStorage.setItem('bayanat.public.language',language);}catch{}}
   if(identityRef.current===captured&&sequence.current===request)setLoaded({identity:captured,bundle:next});
  }catch(e:any){if(identityRef.current===captured)setError(e?.response?.data?.message||'Unable to change language. Please retry.');}
  finally{if(switchRequest.current===request)switchRequest.current=0;if(sequence.current===request)setBusy(false);}
 },[identity,busy,fetchBundle,isAuthenticated]);
 const t=useCallback((key:string,fallback?:string,values?:Record<string,string|number>)=>interpolate(bundle.messages[key]||bundle.english[key]||fallback||key,values),[bundle]);
 // Only explicitly rendered interface labels use this helper, never business data.
 const label=translations.label;
 return <LanguageContext.Provider value={{language:bundle.language,busy,error,t,label,message:translations.message,switchLanguage,refresh}}>{children}</LanguageContext.Provider>;
}
