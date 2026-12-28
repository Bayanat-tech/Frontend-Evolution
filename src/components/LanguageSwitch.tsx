import {Languages} from 'lucide-react';
import {useLanguage} from '../state/LanguageContext';
export function LanguageSwitch() {
  const {language,busy,error,t,switchLanguage}=useLanguage();
  return <div className="language-control" dir="ltr"><label className="language-switch">
    <Languages size={16} aria-hidden="true"/><span className="sr-only">{t('common.language','Language')}</span>
    <select aria-label={t('common.language','Language')} value={language} disabled={busy} aria-busy={busy}
      onChange={event=>void switchLanguage(event.target.value as 'en'|'ar')}>
      <option value="en">English</option><option value="ar">العربية</option>
    </select></label>{error&&<span className="language-error" role="alert">{error}</span>}</div>;
}
