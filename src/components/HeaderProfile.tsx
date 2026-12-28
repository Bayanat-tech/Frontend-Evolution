import { useEffect, useRef, useState } from "react";
import { ChevronUp, KeyRound, LogOut, Moon, Sun } from "lucide-react";
import type { UserProfile } from "../types/auth";
import { ResetPasswordModal } from "./ResetPasswordModal";
import {LanguageSwitch} from './LanguageSwitch';
import {useLanguage} from '../state/LanguageContext';

export function HeaderProfile({
  user,
  dark,
  onToggleTheme,
  onLogout,
  variant = "header",
}: {
  variant?: "header" | "sidebar";
  user: UserProfile | null;
  dark: boolean;
  onToggleTheme: () => void;
  onLogout: () => void;
}) {
  const {label}=useLanguage();
  const [open, setOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!shellRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const displayName = user?.username || user?.loginid || "User";
  const companyName = user?.company_name || user?.company_code || user?.COMPANY_CODE || "Company";
  const tenantName = user?.tenant_name || user?.TENANT_NAME || user?.tenantName || user?.TENANTNAME || "-";
  const email = user?.email_id || user?.EMAIL_ID || "-";

  return (
    <>
      <div ref={shellRef} className={`header-user-shell ${variant === "sidebar" ? "sidebar-account" : ""}`}>
        <LanguageSwitch/>
        <button
          type="button"
          className="icon-button account-theme"
          onClick={onToggleTheme}
          aria-label={label(dark ? "Switch to light mode" : "Switch to dark mode")}
          title={dark ? "Light mode" : "Dark mode"}
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
          {variant === "sidebar" && <span>{dark ? "Light mode" : "Dark mode"}</span>}
        </button>

        <button
          type="button"
          className="header-user compact"
          onClick={() => setOpen((value) => !value)}
          title={label('View profile')}
          aria-label={label('View profile')}
          aria-expanded={open}
        >
          <div className="avatar">{displayName.slice(0, 2).toUpperCase()}</div>
          <div className="header-user-copy">
            <strong>{displayName}</strong>
            {variant === "sidebar" && <small>Profile</small>}
          </div>
          {variant === "sidebar" && <ChevronUp className="account-chevron" size={15} />}
        </button>

        {/* Reset Password Icon Button right in the same row as logout */}
        <button
          type="button"
          className="icon-button account-reset-password"
          onClick={() => setResetModalOpen(true)}
          title="Reset / Change Password"
          aria-label="Reset / Change Password"
        >
          <KeyRound size={17} />
          {variant === "sidebar" && <span>Reset Password</span>}
        </button>

        <button
          type="button"
          className="icon-button account-logout"
          onClick={onLogout}
          title={label('Logout')}
          aria-label={label('Logout')}
        >
          <LogOut size={18} />
          {variant === "sidebar" && <span>{label('Logout')}</span>}
        </button>

        {open && (
          <div className="header-profile-card">
            <div className="header-profile-card__header">
              <div className="avatar large">{displayName.slice(0, 2).toUpperCase()}</div>
              <div>
                <strong>{displayName}</strong>
              </div>
            </div>
            <div className="header-profile-card__body">
              <div>
                <span>Login</span>
                <strong>{user?.loginid || "-"}</strong>
              </div>
              <div>
                <span>Tenant</span>
                <strong>{tenantName}</strong>
              </div>
              <div>
                <span>Company</span>
                <strong>{companyName}</strong>
              </div>
              <div>
                <span>Email</span>
                <strong>{email}</strong>
              </div>
            </div>
            <div className="p-2 border-t border-border">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setResetModalOpen(true);
                }}
                className="cursor-pointer w-full flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
              >
                <KeyRound size={14} />
                <span>Reset Password</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <ResetPasswordModal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        user={user}
      />
    </>
  );
}
