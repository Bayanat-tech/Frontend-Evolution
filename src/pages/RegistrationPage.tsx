import { clearRegistrationVerification, registrationVerificationToken } from "./security/registrationVerification";
import { registrationIdentityError,registrationByteLength,RegistrationLimits } from "./security/registrationValidation";
import {
  RegistrationCountryPicker,
  RegistrationCountry,
} from "./security/RegistrationCountryPicker";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Building2,
  MapPin,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { api } from "../api/client";
import { PlatformPasswordInput } from "./security/PlatformPasswordInput";
import "./registration.css";
import "./registration-polish.css";

function verificationStorage(): Storage | undefined {
  try { return window.sessionStorage; } catch { return undefined; }
}

type Offer = { code: string; label: string };
type Draft = {
  companyName: string;
  address: string;
  address2: string;
  phone: string;
  country: string;
  phoneCountry: string;
  adminName: string;
  loginid: string;
  email: string;
  billingEmail: string;
  alternateEmail: string;
};

const blank: Draft = {
  companyName: "",
  address: "",
  address2: "",
  phone: "",
  country: "",
  phoneCountry: "",
  adminName: "",
  loginid: "",
  email: "",
  billingEmail: "",
  alternateEmail: "",
};

const message = (e: any) =>
  e.response?.data?.message || e.message || "Please try again.";

function cleanPhone(
  raw: string,
  currentIso2?: string,
  countries?: RegistrationCountry[]
): string {
  let val = raw.replace(/[^\d\s\-+]/g, "");
  if (currentIso2 && countries?.length) {
    const c = countries.find(
      (x) => x.iso2?.toLowerCase() === currentIso2.toLowerCase()
    );
    if (c?.dialCode) {
      const codeDigits = c.dialCode.replace(/\D/g, "");
      if (val.startsWith(c.dialCode)) {
        val = val.substring(c.dialCode.length);
      } else if (val.startsWith("+" + codeDigits)) {
        val = val.substring(codeDigits.length + 1);
      } else if (val.startsWith("00" + codeDigits)) {
        val = val.substring(codeDigits.length + 2);
      } else if (val.startsWith(codeDigits) && val.length > codeDigits.length + 5) {
        val = val.substring(codeDigits.length);
      }
    }
  }
  if (val.startsWith("0") && val.length > 1) {
    val = val.substring(1);
  }
  return val.trim();
}

export function RegistrationPage({ verify = false }: { verify?: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const focusField = useRef<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [moduleSearch, setModuleSearch] = useState("");
  const [catalog, setCatalog] = useState<{
    enabled: boolean;
    reason?: string;
    testMode?: boolean;
    modules: Offer[];
    countries?: RegistrationCountry[];
    includedMasters?: string[];
    currency?: string;
    limits?: RegistrationLimits;
  } | null>(null);
  const [error, setError] = useState("");
  const [invalidField,setInvalidField]=useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(blank);
  const [step, setStep] = useState(0);
  const [modules, setModules] = useState<string[]>([]);
  const [accepted, setAccepted] = useState(false);
  const [done, setDone] = useState<any>(null);
  const location = useLocation();
  const [token, setToken] = useState(() => verify ? registrationVerificationToken(window.location.hash, verificationStorage()) : "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  useEffect(() => {
    const name = focusField.current;
    formRef.current
      ?.querySelector<HTMLInputElement>(name ? `[name="${name}"]` : "input")
      ?.focus();
    focusField.current = null;
  }, [step, verify, catalog, error]);

  useEffect(() => {
    if (verify) {
      setToken(registrationVerificationToken(location.hash, verificationStorage()));
      window.history.replaceState(window.history.state, "", window.location.pathname);
      return;
    }
    clearRegistrationVerification(verificationStorage());
    setToken("");
    let live = true;
    setError("");
    setCatalog(null);
    api
      .get("/api/auth/registration/catalog")
      .then((r) => {
        if (live) {
          const data = r.data.data;
          setCatalog(data);

        }
      })
      .catch((e) => {
        if (live) setError(message(e));
      });
    return () => {
      live = false;
    };
  }, [verify, revision]);

  const field = (
    key: keyof Draft,
    label: string,
    required = false,
    extra: Record<string, any> = {}
  ) => (
    <label className="reg-field" key={key}>
      <span>
        {label}
        {required ? " *" : ""}
      </span>
      <input
        name={key}
        value={draft[key]}
        required={required}
        aria-invalid={invalidField===key||undefined}
        aria-describedby={catalog?.limits?.fields?.[key]?`registration-limit-${key}`:undefined}
        maxLength={100}
        onChange={(e) =>
          setDraft({
            ...draft,
            [key]: e.target.value,
          })
        }
        {...extra}
      />
      {catalog?.limits?.fields?.[key]&&<small id={`registration-limit-${key}`} className="reg-field-hint">{catalog.limits.fields[key].maxBytes<=catalog.limits.fields[key].maxLength?`${registrationByteLength(draft[key])} / ${catalog.limits.fields[key].maxBytes} bytes · English characters use one byte each.`:`${Array.from(draft[key]).length} / ${catalog.limits.fields[key].maxLength} characters`}</small>}
    </label>
  );

  const filteredModules = (catalog?.modules || [])
    .filter(
      (m) =>
        ![
          "ATTENDANCE",
          "CRM",
          "CMS",
          "MASTERS",
          "BTMASTERS",
        ].includes(m.code.replace(/[^a-z0-9]/gi, "").toUpperCase())
    )
    .map((m) => ({
      ...m,
      label: m.label.replace(/\s*\(TEST\)/gi, "").trim(),
    }))
    .filter((m) =>
      (m.label + " " + m.code).toLowerCase().includes(moduleSearch.trim().toLowerCase())
    );

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInvalidField("");
    if (!verify) {
      const issue = registrationIdentityError(draft, step, catalog?.limits);
      if (issue) {
        focusField.current = issue.field;
        setInvalidField(issue.field);
        setStep(issue.step);
        setError(issue.message);
        return;
      }
    }
    if (!verify && step < 2) {
      setStep(step + 1);
      return;
    }
    if (verify && password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (!verify && !modules.length) {
      setError("Choose at least one module.");
      return;
    }
    setBusy(true);
    try {
      const response = await api.post(
        `/api/auth/registration/${verify ? "complete" : "request"}`,
        verify
          ? { token, password }
          : { ...draft, modules, acceptTerms: accepted }
      );
      if (verify) { clearRegistrationVerification(verificationStorage()); setToken(""); }
      setDone(response.data.data);
      setPassword("");
      setConfirm("");
    } catch (e) {
      setError(message(e));
      const field=(e as any)?.response?.data?.field;
      if(!verify&&typeof field==='string'&&Object.prototype.hasOwnProperty.call(draft,field)){
        focusField.current=field;setInvalidField(field);setStep(['companyName','address','address2','country'].includes(field)?0:1);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="reg-page">
      <aside className="reg-intro">
        <Link to="/login" className="reg-brand">
          <img src="/bayanat-logo.png" alt="Bayanat Technology" />
          <span>
            Bayanat<small>Enterprise workspace</small>
          </span>
        </Link>
        <div>
          <h2>
            {verify
              ? "Your company is almost ready."
              : "A workspace for your business."}
          </h2>
          <p>
            Create your company, choose the modules you need, and give your team
            the right access.
          </p>
          <ul>
            <li>
              <Check size={18} /> Seven-day trial after administrator approval
            </li>
            <li>
              <ShieldCheck size={18} /> An admin account for your company only
            </li>
            <li>
              <Mail size={18} /> Verified email and secure password setup
            </li>
          </ul>
        </div>
        <p className="reg-intro-footer">
          Already have an account?{" "}
          <Link to="/login">
            Sign in <ArrowRight size={15} />
          </Link>
        </p>
      </aside>

      <section className="reg-workspace">
        <Link className="reg-back" to="/login">
          <ArrowLeft size={16} /> Back to sign in
        </Link>

        {done ? (
          <div className="reg-success" role="status">
            <CheckCircle2 size={42} />
            <h1>
              {verify
                ? done.approvalPending
                  ? "Registration submitted"
                  : "Company created"
                : "Check your email"}
            </h1>
            <p>
              {verify
                ? done.setupReady
                  ? "Your admin account and selected modules are ready. Sign in to start your seven-day trial."
                  : done.message
                : done.message}
            </p>
            {verify && (
              <dl>
                <dt>Company</dt>
                <dd>{done.publicCompanyCode || done.company}</dd>
                <dt>Admin login</dt>
                <dd>{done.loginid}</dd>
                <dt>Password</dt>
                <dd>The password you just chose</dd>
              </dl>
            )}
            {!verify && done.publicCompanyCode && <p>Your company code: <strong>{done.publicCompanyCode}</strong></p>}
            {!verify && (
              <p>
                We sent the verification link only to{" "}
                <strong>{draft.email}</strong>. Check spam or junk if it does
                not arrive.
              </p>
            )}
            <Link className="reg-primary" to="/login">
              Go to sign in <ArrowRight size={17} />
            </Link>
          </div>
        ) : verify ? (
          <form ref={formRef} className="reg-form" onSubmit={submit}>
            <header>
              <h1>Set your admin password</h1>
              <p>
                Choose a password to complete your verified registration. An
                administrator reviews your company before sign-in is enabled.
                Passwords are never emailed.
              </p>
            </header>
            {error && (
              <p className="reg-error" role="alert">
                {error}
              </p>
            )}
            {!token ? (
              <p className="reg-error">
                This link is incomplete. Open the full verification link in your
                email, or <Link to="/register">register again</Link>.
              </p>
            ) : (
              <>
                <label className="reg-field">
                  <span>Password *</span>
                  <PlatformPasswordInput
                    required
                    minLength={8}
                    maxLength={20}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <small>8 to 20 characters</small>
                </label>
                <label className="reg-field">
                  <span>Confirm password *</span>
                  <PlatformPasswordInput
                    required
                    minLength={8}
                    maxLength={20}
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </label>
                <button className="reg-primary" disabled={busy} type="submit">
                  {busy
                    ? "Creating your workspace..."
                    : "Submit registration for approval"}
                  <ArrowRight size={17} />
                </button>
              </>
            )}
          </form>
        ) : !catalog ? (
          <div className="reg-form" role="status">
            <h1>{error ? "Registration unavailable" : "Loading registration..."}</h1>
            <p>{error || "Checking available modules."}</p>
            {error && (
              <button
                onClick={() => setRevision((value) => value + 1)}
                className="reg-secondary"
              >
                Try again
              </button>
            )}
          </div>
        ) : !catalog.enabled ? (
          <div className="reg-form">
            <div className="reg-state-icon">
              <RefreshCw size={25} />
            </div>
            <h1>
              {catalog.reason === "PAUSED"
                ? "Registration is currently paused"
                : "Registration is temporarily unavailable"}
            </h1>
            <p>
              Please try again in a moment. If this continues, contact Bayanat to
              help you create your company.
            </p>
            <div className="reg-actions">
              <button
                type="button"
                className="reg-primary"
                onClick={() => setRevision((value) => value + 1)}
              >
                <RefreshCw size={16} /> Try again
              </button>
              <Link className="reg-secondary" to="/login">
                Back to sign in
              </Link>
            </div>
          </div>
        ) : (
          <form ref={formRef} className="reg-form" onSubmit={submit}>
            <ol className="reg-steps" aria-label="Registration steps">
              {["Company", "Administrator", "Modules & review"].map(
                (name, i) => {
                  const isCompleted = i < step;
                  const isCurrent = step === i;
                  return (
                    <li
                      key={name}
                      aria-current={isCurrent ? "step" : undefined}
                      className={
                        isCompleted
                          ? "completed"
                          : isCurrent
                          ? "current"
                          : ""
                      }
                    >
                      <span>
                        {isCompleted ? (
                          <Check size={13} strokeWidth={3} />
                        ) : (
                          i + 1
                        )}
                      </span>
                      {name}
                    </li>
                  );
                }
              )}
            </ol>
            <header>
              <h1>
                {
                  [
                    "Create your company",
                    "Your company administrator",
                    "Choose your modules",
                  ][step]
                }
              </h1>
              <p>
                {
                  [
                    "Start with the essentials. Your administrator can edit these details later.",
                    "This person manages internal users and screen access for your company.",
                    "Select the applications you need. General masters are included automatically.",
                  ][step]
                }
              </p>
            </header>
            {error && (
              <p className="reg-error" role="alert">
                {error}
              </p>
            )}

            {step === 0 && (<>
              <section className="reg-detail-section" aria-labelledby="reg-company-heading">
                <h2 id="reg-company-heading"><Building2 size={18}/> Company details</h2>
                <div className="reg-fields reg-company-fields">
                  {field("companyName", "Legal company name", true, {maxLength:catalog.limits?.companyName||80,autoComplete:"organization",placeholder:"e.g. Al Madina Logistics"})}
                </div>
              </section>
              <section className="reg-detail-section contact" aria-labelledby="reg-contact-heading">
                <h2 id="reg-contact-heading"><MapPin size={18}/> Address & contact details</h2>
                <div className="reg-fields">
                  <div className="reg-field"><span>Country *</span><RegistrationCountryPicker required countries={catalog.countries||[]} value={draft.country} onChange={country=>setDraft({...draft,country:country.code,phoneCountry:country.iso2||""})}/><small>Select the country where your company is registered.</small></div>
                  <div className="reg-field"><label htmlFor="registration-phone">Contact number</label><div className="reg-phone-field"><RegistrationCountryPicker dialing countries={catalog.countries||[]} value={draft.phoneCountry} onChange={country=>setDraft({...draft,phoneCountry:country.iso2||""})}/><input id="registration-phone" name="phone" type="tel" maxLength={25} autoComplete="tel-national" placeholder="Mobile or office number" value={draft.phone} onChange={event=>setDraft({...draft,phone:cleanPhone(event.target.value,draft.phoneCountry,catalog.countries)})}/></div><small>The country calling code is filled when you select a country.</small></div>
                  {field("address","Address line 1",false,{maxLength:catalog.limits?.address||40,autoComplete:"address-line1",placeholder:"Street and building name or number"})}
                  {field("address2","Address line 2",false,{maxLength:catalog.limits?.address2||20,autoComplete:"address-line2",placeholder:"Area or postal code (optional)"})}
                </div>
              </section>
            </>)}

            {step === 1 && (<>
              <section className="reg-detail-section" aria-labelledby="reg-admin-heading"><h2 id="reg-admin-heading"><ShieldCheck size={18}/> Administrator account</h2><div className="reg-fields">
                {field("adminName","Full name",true,{maxLength:catalog.limits?.adminName||50,autoComplete:"name",placeholder:"Enter your full name"})}
                <div>{field("loginid","Username",true,{minLength:3,maxLength:15,pattern:"[A-Za-z0-9_.\\-]{3,15}",autoComplete:"username",placeholder:"e.g. dhladmin",title:"3 to 15 letters, digits, dots, underscores or hyphens"})}<small className="reg-field-hint">3?15 characters. You can also sign in with your verified email.</small></div>
                <div className="reg-wide-field">{field("email","Work email",true,{type:"email",maxLength:catalog.limits?.email||40,autoComplete:"email",placeholder:"you@company.com"})}<small className="reg-field-hint">Use an email not registered to another account. Your verification and approval emails are sent here.</small></div>
              </div></section>
              <section className="reg-detail-section" aria-labelledby="reg-other-contacts"><h2 id="reg-other-contacts"><Mail size={18}/> Additional contacts <span className="reg-optional-label">Optional</span></h2><div className="reg-fields">
                {field("billingEmail","Billing contact email",false,{type:"email",maxLength:254,placeholder:"billing@company.com"})}
                {field("alternateEmail","Additional contact email",false,{type:"email",maxLength:254,placeholder:"operations@company.com"})}
              </div></section>
              <p className="reg-help">After email verification, choose your password securely. An administrator will review your company before access is enabled.</p>
            </>)}

            {step === 2 && (
              <>
                <label className="reg-module-search">
                  <Search size={16} />
                  <input
                    aria-label="Search modules"
                    placeholder="Search modules..."
                    value={moduleSearch}
                    onChange={(event) => setModuleSearch(event.target.value)}
                  />
                  <span>{modules.length} selected</span>
                </label>
                <p className="reg-default-masters">
                  <CheckCircle2 size={17} /> Included for every company: Country,
                  Currency, Ports, HS Codes, UOM, Division and Department
                  masters.
                </p>
                <fieldset className="reg-modules">
                  <legend className="sr-only">Available modules</legend>
                  {filteredModules.map((m) => (
                    <label
                      key={m.code}
                      className={
                        modules.includes(m.code)
                          ? "reg-module selected"
                          : "reg-module"
                      }
                    >
                      <input
                        type="checkbox"
                        checked={modules.includes(m.code)}
                        onChange={(e) => {
                          setModules(
                            e.target.checked
                              ? [...modules, m.code]
                              : modules.filter((x) => x !== m.code)
                          );
                          setAccepted(false);
                        }}
                      />
                      <span>
                        <strong>{m.label}</strong>
                        <small>All available {m.label} screens</small>
                      </span>
                    </label>
                  ))}
                  {!filteredModules.length && (
                    <p className="reg-help">
                      No modules match your search. Try a different name.
                    </p>
                  )}
                </fieldset>
                <section
                  className="reg-review"
                  aria-label="Registration review"
                >
                  <h3>
                    {draft.companyName}
                  </h3>
                  <p>
                    Administrator: {draft.adminName} ({draft.loginid})<br />
                    {draft.email}
                  </p>
                  <div>
                    <span>Selected applications</span>
                    <strong>{modules.length}</strong>
                  </div>
                  <p>
                    Your registration requires administrator approval. Your
                    seven-day trial starts after approval and company setup.
                    Subscription terms are confirmed separately; registration
                    creates no charge.
                  </p>
                </section>
                <p className="reg-security-disclosure">For registration security, we record your IP address, approximate connection country and verification/submission times with your application. Only authorized PRODADMIN and QAADMIN reviewers can view connection details. Your selected country controls your company setup.</p>
                <label className="reg-accept">
                  <input
                    type="checkbox"
                    required
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                  />
                  <span>
                    I understand that administrator approval is required, the
                    seven-day trial starts after approval and setup, and
                    subscription terms will be confirmed separately. I am
                    authorised to register this company.
                  </span>
                </label>
              </>
            )}

            <footer className="reg-actions">
              {step > 0 && (
                <button
                  type="button"
                  className="reg-secondary"
                  disabled={busy}
                  onClick={() => {
                    setStep(step - 1);
                    setError("");
                  }}
                >
                  <ArrowLeft size={16} /> Back
                </button>
              )}
              <button
                className="reg-primary"
                type="submit"
                disabled={busy || (step === 2 && !modules.length)}
              >
                {busy
                  ? "Sending verification..."
                  : step === 2
                  ? "Send verification email"
                  : "Continue"}
                <ArrowRight size={17} />
              </button>
            </footer>
          </form>
        )}
      </section>
    </main>
  );
}
