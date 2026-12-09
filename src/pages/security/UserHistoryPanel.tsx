import { useEffect, useState } from 'react';
import { Users, Search, RefreshCw, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import './company-history.css';

type SignupEntry = {
  SIGNUP_ID: number;
  EMAIL: string;
  TENANT_ID: string;
  COMPANY_CODE: string;
  PUBLIC_COMPANY_CODE?: string;
  COMPANY_NAME?: string;
  LOGINID?: string;
  USERNAME?: string;
  STATE: string;
  SETUP_STATUS: string;
  CREATED_AT: string;
  EXPIRES_AT: string;
  IS_EXPIRED: string;
};

type UserEntry = {
  ID: number;
  LOGINID: string;
  USERNAME: string;
  EMAIL_ID: string;
  COMPANY_CODE: string;
  TENANT_ID: string;
  STATUS: string;
  ACTIVE_FLAG: string;
  IS_PLATFORM_ADMIN: string;
  CREATED_AT: string;
};

const errorText = (e: any) => e?.response?.data?.message || e.message || 'Unable to load user history. Please retry.';
const formatDate = (value?: string) => (value ? new Date(value.replace(' ', 'T') + 'Z').toLocaleString() : '—');

export function UserHistoryPanel({ tenant }: { tenant: string }) {
  const [subTab, setSubTab] = useState<'signups' | 'users'>('signups');
  const [data, setData] = useState<{
    page: number;
    signups: { count: number; rows: SignupEntry[] };
    users: { count: number; rows: UserEntry[] };
  }>({ page: 1, signups: { count: 0, rows: [] }, users: { count: 0, rows: [] } });
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<
    | { kind: 'signup'; row: SignupEntry }
    | { kind: 'user'; row: UserEntry }
    | { kind: 'clearPending' }
    | null
  >(null);

  const base = `/api/security/platform/${encodeURIComponent(tenant)}/user-history`;

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError('');
    api
      .get(base, { params: { page, search } })
      .then((response) => {
        if (!response.data.success) throw new Error(response.data.message);
        if (live) setData(response.data.data);
      })
      .catch((e) => {
        if (live) setError(errorText(e));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [base, page, search, revision]);

  async function executeDelete() {
    if (!confirm || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (confirm.kind === 'clearPending') {
        const res = await api.delete(`${base}/signups`);
        if (!res.data.success) throw new Error(res.data.message);
        setNotice(`Cleared ${res.data.data.deleted} awaiting-verification signup(s) in ${tenant}.`);
      } else if (confirm.kind === 'signup') {
        const res = await api.delete(`${base}/signups/${confirm.row.SIGNUP_ID}`);
        if (!res.data.success) throw new Error(res.data.message);
        setNotice(`Deleted signup for ${confirm.row.EMAIL} (${confirm.row.LOGINID || '—'}). It can now register again.`);
      } else {
        const res = await api.delete(`${base}/users`, {
          data: { id: confirm.row.ID, loginid: confirm.row.LOGINID, email: confirm.row.EMAIL_ID },
        });
        if (!res.data.success) throw new Error(res.data.message);
        setNotice(`Removed user ${confirm.row.LOGINID} (${confirm.row.EMAIL_ID || 'no email'}). Email and login ID are now available.`);
      }
      setConfirm(null);
      setRevision((v) => v + 1);
    } catch (e) {
      setError(errorText(e));
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  }

  const pendingCount = data.signups.rows.filter((r) => r.STATE === 'PENDING').length;
  const activeCount = subTab === 'signups' ? data.signups.count : data.users.count;

  return (
    <section className="company-history">
      <header>
        <div>
          <h2>
            <Users size={21} /> User &amp; registration history
          </h2>
          <p>
            Remove stale registrations or unused user accounts so their email and login ID can be registered again.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {subTab === 'signups' && pendingCount > 0 && (
            <Button
              variant="outline"
              disabled={loading || busy}
              onClick={() => setConfirm({ kind: 'clearPending' })}
            >
              <Trash2 size={16} /> Clear awaiting verification
            </Button>
          )}
          <Button variant="outline" disabled={loading || busy} onClick={() => setRevision((v) => v + 1)}>
            <RefreshCw size={16} /> Refresh
          </Button>
        </div>
      </header>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
        <Button
          variant={subTab === 'signups' ? 'default' : 'outline'}
          size="sm"
          onClick={() => {
            setSubTab('signups');
            setPage(1);
          }}
        >
          Public signups ({data.signups.count})
        </Button>
        <Button
          variant={subTab === 'users' ? 'default' : 'outline'}
          size="sm"
          onClick={() => {
            setSubTab('users');
            setPage(1);
          }}
        >
          User accounts ({data.users.count})
        </Button>
      </div>

      <form
        className="ch-search"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(query.trim());
        }}
      >
        <input
          aria-label="Search user history"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search email, login ID, username, or company"
        />
        <Button type="submit" variant="outline">
          <Search size={16} /> Search
        </Button>
      </form>

      {error && (
        <p className="platform-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="platform-notice" role="status">
          {notice}
        </p>
      )}

      <div className="ch-table">
        {subTab === 'signups' ? (
          <table aria-busy={loading}>
            <thead>
              <tr>
                <th>Company</th>
                <th>Email &amp; Login ID</th>
                <th>State</th>
                <th>Created</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} role="status">
                    Loading registration history...
                  </td>
                </tr>
              ) : (
                data.signups.rows.map((row) => (
                  <tr key={row.SIGNUP_ID}>
                    <td>
                      <strong>{row.COMPANY_NAME || row.COMPANY_CODE}</strong>
                      <small>{row.PUBLIC_COMPANY_CODE || row.COMPANY_CODE}</small>
                    </td>
                    <td>
                      <strong>{row.EMAIL}</strong>
                      <small>
                        Login: {row.LOGINID || '—'} · {row.USERNAME || '—'}
                      </small>
                    </td>
                    <td>
                      {row.STATE === 'PENDING'
                        ? row.IS_EXPIRED === 'Y'
                          ? 'Pending (expired)'
                          : 'Awaiting verification'
                        : `${row.STATE} (${row.SETUP_STATUS})`}
                    </td>
                    <td>{formatDate(row.CREATED_AT)}</td>
                    <td>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => setConfirm({ kind: 'signup', row })}
                      >
                        <Trash2 size={14} /> Delete
                      </Button>
                    </td>
                  </tr>
                ))
              )}
              {!loading && !data.signups.rows.length && (
                <tr>
                  <td colSpan={5}>
                    <strong>No public signups found</strong>
                    <p>No registration records matched your filter in {tenant}.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table aria-busy={loading}>
            <thead>
              <tr>
                <th>Login ID &amp; Name</th>
                <th>Email</th>
                <th>Company</th>
                <th>Status</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} role="status">
                    Loading user accounts...
                  </td>
                </tr>
              ) : (
                data.users.rows.map((row) => (
                  <tr key={`${row.ID}-${row.LOGINID}`}>
                    <td>
                      <strong>{row.LOGINID}</strong>
                      <small>{row.USERNAME}</small>
                    </td>
                    <td>{row.EMAIL_ID || <span className="ch-muted">Not provided</span>}</td>
                    <td>{row.COMPANY_CODE}</td>
                    <td>
                      {row.IS_PLATFORM_ADMIN === 'Y'
                        ? 'Platform Admin (protected)'
                        : row.ACTIVE_FLAG === 'Y'
                          ? 'Active'
                          : 'Inactive'}
                    </td>
                    <td>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy || row.IS_PLATFORM_ADMIN === 'Y'}
                        onClick={() => setConfirm({ kind: 'user', row })}
                      >
                        <Trash2 size={14} /> Delete
                      </Button>
                    </td>
                  </tr>
                ))
              )}
              {!loading && !data.users.rows.length && (
                <tr>
                  <td colSpan={5}>
                    <strong>No user accounts found</strong>
                    <p>No central user records matched your filter in {tenant}.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <footer>
        <span>
          {activeCount} records · Page {page} of {Math.max(1, Math.ceil(activeCount / 20))}
        </span>
        <div>
          <Button
            size="sm"
            variant="outline"
            aria-label="Previous user history page"
            disabled={loading || page <= 1}
            onClick={() => setPage((v) => v - 1)}
          >
            <ChevronLeft size={16} />
          </Button>
          <Button
            size="sm"
            variant="outline"
            aria-label="Next user history page"
            disabled={loading || page * 20 >= activeCount}
            onClick={() => setPage((v) => v + 1)}
          >
            <ChevronRight size={16} />
          </Button>
        </div>
      </footer>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={
          confirm?.kind === 'clearPending'
            ? 'Clear all awaiting-verification signups?'
            : confirm?.kind === 'signup'
              ? 'Delete this registration record?'
              : 'Delete this user account?'
        }
        description={
          confirm?.kind === 'clearPending'
            ? `All pending (unverified) signups in ${tenant} will be removed.`
            : confirm?.kind === 'signup'
              ? `${confirm.row.EMAIL} · ${confirm.row.LOGINID || ''}`
              : confirm?.kind === 'user'
                ? `${confirm.row.LOGINID} · ${confirm.row.EMAIL_ID || ''} · Company ${confirm.row.COMPANY_CODE}`
                : ''
        }
        actionLabel={busy ? 'Deleting…' : 'Delete permanently'}
        tone="danger"
        onClose={() => {
          if (!busy) setConfirm(null);
        }}
        onConfirm={() => void executeDelete()}
      >
        <p>
          {confirm?.kind === 'clearPending'
            ? 'All unverified signup records in this tenant will be permanently deleted so those emails, login IDs, and company names can register again.'
            : confirm?.kind === 'signup'
              ? 'This signup record will be deleted so the email, login ID, and company name can be used again.'
              : 'This removes the user from central login, tenant mapping, tenant login, and any matching public signup record so the email and login ID can be registered again.'}
        </p>
      </ConfirmDialog>
    </section>
  );
}
