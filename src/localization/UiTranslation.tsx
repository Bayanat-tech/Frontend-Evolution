import {statusLabels} from '../components/ui/statusLabels';
﻿import type {ReactNode} from 'react';
import {useLanguage} from '../state/LanguageContext';
type Source={id?:string;fallback?:string;values?:Record<string,unknown>;raw?:unknown;label?:unknown;status?:unknown};
const marker=Symbol('central-ui-parameter');
export const uiParam=(source:Source)=>({[marker]:source});
function resolve(source:Source,t:ReturnType<typeof useLanguage>['t'],label:ReturnType<typeof useLanguage>['label']):unknown{
 if(Object.prototype.hasOwnProperty.call(source,'raw'))return source.raw;
 if(Object.prototype.hasOwnProperty.call(source,'status'))return translatedStatus(source.status,label);
 if(Object.prototype.hasOwnProperty.call(source,'label'))return typeof source.label==='string'?label(source.label):source.label;
 return t(source.id||'',label(source.fallback||''),params(source.values,t,label));
}
function params(values:Record<string,unknown>|undefined,t:ReturnType<typeof useLanguage>['t'],label:ReturnType<typeof useLanguage>['label']):Record<string,string>|undefined{
 return values&&Object.fromEntries(Object.entries(values).map(([key,value])=>{if(value&&typeof value==='object'&&marker in value)value=resolve((value as {[marker]:Source})[marker],t,label);return [key,value==null?'':String(value)];}));
}
/** Interface literals only. Business values are inserted as parameters, never translated. */
export function UiText({id,fallback,values}:{id:string;fallback:string;values?:Record<string,unknown>}){
 const {t,label}=useLanguage();
 const translated=t(id,label(fallback),params(values,t,label)),leading=fallback.match(/^\s*/)?.[0]||'',trailing=fallback.match(/\s*$/)?.[0]||'';
 return <>{(leading&&!translated.startsWith(leading)?leading:'')+translated+(trailing&&!translated.endsWith(trailing)?trailing:'')}</>;
}
/** No DOM wrapper: refs, input instances and controlled business values are retained. */
export function UiAttributes({source,children}:{source:Record<string,Source>;children:(attributes:Record<string,any>)=>ReactNode}){
 const {t,label}=useLanguage();
 const attributes=Object.fromEntries(Object.entries(source).map(([name,value])=>[name,resolve(value,t,label)]));
 return <>{children(attributes)}</>;
}
export function UiLabel({value}:{value:string}){const {label}=useLanguage();return <>{label(value)}</>;}

export function UiMessage({value}:{value:ReactNode}){const {message,label}=useLanguage();return <>{typeof value==='string'?(message||label)(value):value}</>;}

function translatedStatus(value:unknown,label:(text:string)=>string){if(typeof value!=='string')return value;const known=statusLabels[value.trim().toUpperCase().replace(/[ -]+/g,'_')];return known?label(known.label):value;}
export function UiStatus({value}:{value:ReactNode}){const {label}=useLanguage();return <>{translatedStatus(value,label) as ReactNode}</>;}
