import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Wrench, Plus, Trash2, Copy, Download, Check } from 'lucide-react';
import { api } from '../services/api';
import { PageHeader, Panel, Tabs, Field, Modal, inputCls, btnPrimary, btnGhost, btnDanger, ErrorNote, Empty, Pill } from '../components/ui';

/* ------------------------------------------------------------------ */
/* Roles & permissions                                                  */
/* ------------------------------------------------------------------ */
const ACTIONS = ['create', 'read', 'update', 'delete', 'execute'];
const BUILTIN = ['OWNER', 'ADMIN', 'MANAGER', 'AGENT', 'ANALYST'];

const can = (perms: string[], res: string, act: string) => perms.includes('*') || perms.includes(`${res}:*`) || perms.includes(`${res}:${act}`);

const RoleEditor: React.FC<{ catalog: Record<string, string[]>; role?: any; onClose: () => void }> = ({ catalog, role, onClose }) => {
  const qc = useQueryClient();
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [perms, setPerms] = useState<string[]>(role?.permissions ?? []);
  const toggle = (p: string) => setPerms((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));
  const save = useMutation({
    mutationFn: () => (role ? api.put(`/roles/${role.id}`, { name, description, permissions: perms }) : api.post('/roles', { name, description, permissions: perms })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['roles'] });
      onClose();
    },
  });
  return (
    <Modal title={role ? 'Edit role' : 'New custom role'} onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Role name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Description"><input className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="text-left py-1.5">Area</th>{ACTIONS.map((a) => <th key={a} className="py-1.5 px-2">{a}</th>)}</tr></thead>
          <tbody>
            {Object.keys(catalog).map((res) => (
              <tr key={res} className="border-t border-slate-100 dark:border-slate-800/60">
                <td className="py-1.5 font-semibold text-slate-800 dark:text-slate-200">{res.replace(/_/g, ' ')}</td>
                {ACTIONS.map((a) => (
                  <td key={a} className="text-center">
                    <input type="checkbox" aria-label={`${res} ${a}`} checked={perms.includes(`${res}:${a}`) || perms.includes(`${res}:*`)} disabled={perms.includes(`${res}:*`)} onChange={() => toggle(`${res}:${a}`)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ErrorNote error={save.error} />
      <div className="flex justify-end gap-2">
        <button className={btnGhost} onClick={onClose}>Cancel</button>
        <button className={btnPrimary} disabled={!name.trim() || save.isPending} onClick={() => save.mutate()}>Save role</button>
      </div>
    </Modal>
  );
};

const RolesTab: React.FC = () => {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<any | 'new' | null>(null);
  const { data, isLoading, error } = useQuery<any>({ queryKey: ['roles'], queryFn: () => api.get('/roles') });
  const { data: members = [] } = useQuery<any[]>({ queryKey: ['team-members'], queryFn: () => api.get('/organizations/current/members') });

  const assign = useMutation({
    mutationFn: (p: { id: string; body: any }) => api.put(`/roles/members/${p.id}`, p.body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['team-members'] }),
  });
  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/roles/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['roles'] }),
  });

  if (isLoading) return <Empty>Loading…</Empty>;
  if (error) return <ErrorNote error={error} />;
  const catalog = data.catalog as Record<string, string[]>;

  return (
    <div className="space-y-6">
      <Panel title="Permission matrix" hint="What each built-in role can do. Owners can do everything.">
        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead className="text-[10px] uppercase tracking-wider text-slate-500">
              <tr><th className="text-left py-1.5">Area</th>{BUILTIN.map((r) => <th key={r} className="py-1.5 px-2">{r}</th>)}</tr>
            </thead>
            <tbody>
              {Object.keys(catalog).map((res) => (
                <tr key={res} className="border-t border-slate-100 dark:border-slate-800/60">
                  <td className="py-1.5 font-semibold text-slate-800 dark:text-slate-200">{res.replace(/_/g, ' ')}</td>
                  {BUILTIN.map((r) => {
                    const perms: string[] = data.systemRoles.find((s: any) => s.key === r)?.permissions ?? [];
                    const acts = ACTIONS.filter((a) => can(perms, res, a));
                    return (
                      <td key={r} className="text-center text-slate-600 dark:text-slate-300">
                        {acts.length === ACTIONS.length ? <Check className="w-3.5 h-3.5 inline text-emerald-600" aria-label="Full access" /> : acts.length ? acts.map((a) => a[0].toUpperCase()).join('') : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-slate-400">C = create, R = read, U = update, D = delete, E = execute</p>
        </div>
      </Panel>

      <Panel
        title="Custom roles"
        hint="Build your own role and assign it to members. A custom role replaces the member's built-in permissions."
        actions={<button className={btnPrimary} onClick={() => setEditing('new')}><Plus className="w-3.5 h-3.5" /> New role</button>}
      >
        <ErrorNote error={del.error} />
        {data.customRoles.length === 0 ? (
          <Empty>No custom roles yet.</Empty>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {data.customRoles.map((r: any) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">{r.name}</span>
                  <span className="ml-2 text-slate-400">{r.permissions.length} permissions · {r.memberCount} members</span>
                  {r.description && <div className="text-slate-500">{r.description}</div>}
                </div>
                <div className="flex gap-1">
                  <button className={btnGhost} onClick={() => setEditing(r)}>Edit</button>
                  <button className={btnDanger} aria-label={`Delete ${r.name}`} onClick={() => confirm(`Delete role "${r.name}"? Members fall back to their built-in role.`) && del.mutate(r.id)}><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Team access" hint="Change who can do what.">
        <ErrorNote error={assign.error} />
        <table className="w-full text-left text-xs">
          <thead className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800"><tr><th className="py-2 px-3">Member</th><th className="py-2 px-3">Built-in role</th><th className="py-2 px-3">Custom role</th><th className="py-2 px-3">Active</th></tr></thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {members.map((m: any) => (
              <tr key={m.id}>
                <td className="py-2 px-3"><div className="font-semibold text-slate-900 dark:text-white">{[m.user?.firstName, m.user?.lastName].filter(Boolean).join(' ') || m.user?.email}</div><div className="text-slate-500">{m.user?.email}</div></td>
                <td className="py-2 px-3">
                  <select className={inputCls} value={m.role} onChange={(e) => assign.mutate({ id: m.id, body: { role: e.target.value } })}>
                    {BUILTIN.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </td>
                <td className="py-2 px-3">
                  <select className={inputCls} value={m.customRole?.id ?? ''} onChange={(e) => assign.mutate({ id: m.id, body: { customRoleId: e.target.value || null } })}>
                    <option value="">None (use built-in)</option>
                    {data.customRoles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </td>
                <td className="py-2 px-3"><input type="checkbox" aria-label="Active" checked={m.isActive} onChange={(e) => assign.mutate({ id: m.id, body: { isActive: e.target.checked } })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      {editing && <RoleEditor catalog={catalog} role={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* API tokens                                                           */
/* ------------------------------------------------------------------ */
const TokensTab: React.FC = () => {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>(['contacts:read']);
  const [days, setDays] = useState('');
  const [fresh, setFresh] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const { data, isLoading, error } = useQuery<any>({ queryKey: ['api-tokens'], queryFn: () => api.get('/api-tokens') });

  const create = useMutation({
    mutationFn: () => api.post<any>('/api-tokens', { name, scopes, expiresInDays: days ? Number(days) : undefined }),
    onSuccess: (r) => {
      setFresh(r);
      setName('');
      qc.invalidateQueries({ queryKey: ['api-tokens'] });
    },
  });
  const revoke = useMutation({
    mutationFn: (id: string) => api.delete(`/api-tokens/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['api-tokens'] }),
  });

  if (isLoading) return <Empty>Loading…</Empty>;
  if (error) return <ErrorNote error={error} />;

  return (
    <div className="space-y-6">
      {fresh && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4 text-xs space-y-2">
          <div className="font-bold text-amber-800 dark:text-amber-300">Copy your token now. It will not be shown again.</div>
          <div className="flex gap-2 items-center">
            <code className="flex-1 break-all p-2 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-500/20">{fresh.token}</code>
            <button className={btnGhost} onClick={() => navigator.clipboard?.writeText(fresh.token).then(() => setCopied(true))}>
              <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <button className="underline text-amber-800 dark:text-amber-300 cursor-pointer" onClick={() => { setFresh(null); setCopied(false); }}>I have saved it</button>
        </div>
      )}
      <Panel title="Create token" hint="Use it as 'Authorization: Bearer <token>' against /api/v1/public/…">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-56"><Field label="Name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Website form" /></Field></div>
          <Field label="Scopes">
            <div className="flex gap-3 text-xs">
              {(data.scopes as string[]).map((s) => (
                <label key={s} className="flex items-center gap-1.5"><input type="checkbox" checked={scopes.includes(s)} onChange={() => setScopes((c) => (c.includes(s) ? c.filter((x) => x !== s) : [...c, s]))} />{s}</label>
              ))}
            </div>
          </Field>
          <div className="w-32"><Field label="Expires (days)"><input type="number" min={1} className={inputCls} value={days} onChange={(e) => setDays(e.target.value)} placeholder="never" /></Field></div>
          <button className={btnPrimary} disabled={!name.trim() || scopes.length === 0 || create.isPending} onClick={() => create.mutate()}><Plus className="w-3.5 h-3.5" /> Create</button>
        </div>
        <div className="mt-3"><ErrorNote error={create.error || revoke.error} /></div>
      </Panel>
      <Panel title="Tokens">
        {data.tokens.length === 0 ? <Empty>No tokens yet.</Empty> : (
          <table className="w-full text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800"><tr><th className="py-2 px-3">Name</th><th className="py-2 px-3">Token</th><th className="py-2 px-3">Scopes</th><th className="py-2 px-3">Last used</th><th className="py-2 px-3">Status</th><th /></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {data.tokens.map((t: any) => (
                <tr key={t.id}>
                  <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">{t.name}</td>
                  <td className="py-2 px-3 font-mono text-slate-500">{t.tokenPrefix}…</td>
                  <td className="py-2 px-3">{(t.scopes || []).join(', ')}</td>
                  <td className="py-2 px-3 text-slate-500">{t.lastUsedAt ? new Date(t.lastUsedAt).toLocaleString() : 'Never'}</td>
                  <td className="py-2 px-3"><Pill>{t.status}</Pill></td>
                  <td className="py-2 px-3 text-right">{t.status === 'ACTIVE' && <button className={btnDanger} onClick={() => confirm(`Revoke "${t.name}"? Apps using it stop working immediately.`) && revoke.mutate(t.id)}>Revoke</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Activity log                                                         */
/* ------------------------------------------------------------------ */
const ActivityTab: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [resource, setResource] = useState('');
  const qs = new URLSearchParams({ page: String(page), limit: '25', ...(search ? { search } : {}), ...(resource ? { resource } : {}) }).toString();
  const { data, isLoading, error } = useQuery<any>({ queryKey: ['activity-log', qs], queryFn: () => api.get(`/activity-log?${qs}`) });
  const csvHref = `/api/v1/activity-log/export/csv?${new URLSearchParams({ ...(search ? { search } : {}), ...(resource ? { resource } : {}) }).toString()}`;

  return (
    <Panel
      title="Activity log"
      hint="Who changed what in this workspace. Request contents are never stored."
      actions={<a className={btnGhost} href={csvHref}><Download className="w-3.5 h-3.5" /> Export CSV</a>}
    >
      <div className="flex gap-3 mb-4">
        <input className={`${inputCls} max-w-xs`} placeholder="Search action, user or id…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <input className={`${inputCls} max-w-[11rem]`} placeholder="Area, e.g. contacts" value={resource} onChange={(e) => { setResource(e.target.value); setPage(1); }} />
      </div>
      <ErrorNote error={error} />
      {isLoading ? <Empty>Loading…</Empty> : !data?.data?.length ? <Empty>No activity matches.</Empty> : (
        <>
          <table className="w-full text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800"><tr><th className="py-2 px-3">When</th><th className="py-2 px-3">Who</th><th className="py-2 px-3">Action</th><th className="py-2 px-3">Area</th><th className="py-2 px-3">Record</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {data.data.map((l: any) => (
                <tr key={l.id}>
                  <td className="py-2 px-3 text-slate-500 whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="py-2 px-3">{l.user ? [l.user.firstName, l.user.lastName].filter(Boolean).join(' ') || l.user.email : 'System'}</td>
                  <td className="py-2 px-3"><Pill>{l.action}</Pill></td>
                  <td className="py-2 px-3">{l.resource}</td>
                  <td className="py-2 px-3 font-mono text-slate-500">{l.resourceId ? `${String(l.resourceId).slice(0, 8)}…` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between mt-4 text-xs text-slate-500">
            <span>{data.meta.total} entries · page {data.meta.page} of {data.meta.totalPages}</span>
            <div className="flex gap-2">
              <button className={btnGhost} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <button className={btnGhost} disabled={page >= data.meta.totalPages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>
        </>
      )}
    </Panel>
  );
};

/* ------------------------------------------------------------------ */
/* Working hours                                                        */
/* ------------------------------------------------------------------ */
const DAYS: [string, string][] = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];

const HoursTab: React.FC = () => {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery<any>({ queryKey: ['working-hours'], queryFn: () => api.get('/bots/working-hours') });
  const [draft, setDraft] = useState<any>(null);
  const [holiday, setHoliday] = useState('');
  const cfg = draft ?? data;
  const save = useMutation({
    mutationFn: () => api.put('/bots/working-hours', { isEnabled: cfg.isEnabled, timezone: cfg.timezone, schedule: cfg.schedule, holidays: cfg.holidays, outOfHoursMessage: cfg.outOfHoursMessage }),
    onSuccess: () => {
      setDraft(null);
      qc.invalidateQueries({ queryKey: ['working-hours'] });
    },
  });
  if (isLoading) return <Empty>Loading…</Empty>;
  if (error) return <ErrorNote error={error} />;
  const set = (patch: any) => setDraft({ ...cfg, ...patch });
  const setDay = (k: string, patch: any) => set({ schedule: { ...cfg.schedule, [k]: { ...cfg.schedule[k], ...patch } } });

  return (
    <Panel
      title="Working hours"
      hint="Outside these hours the customer gets one out-of-hours reply (at most once every 12 hours) and keyword bots and flows stay quiet."
      actions={<button className={btnPrimary} disabled={!draft || save.isPending} onClick={() => save.mutate()}>Save changes</button>}
    >
      <ErrorNote error={save.error} />
      <div className="space-y-4">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <input type="checkbox" checked={cfg.isEnabled} onChange={(e) => set({ isEnabled: e.target.checked })} /> Enable out-of-hours auto reply
        </label>
        <div className="max-w-xs"><Field label="Timezone" hint="IANA name, e.g. Asia/Kolkata"><input className={inputCls} value={cfg.timezone} onChange={(e) => set({ timezone: e.target.value })} /></Field></div>
        <div className="space-y-2">
          {DAYS.map(([k, label]) => {
            const d = cfg.schedule[k] ?? { enabled: false, start: '09:00', end: '18:00' };
            return (
              <div key={k} className="flex items-center gap-3 text-xs">
                <label className="w-32 flex items-center gap-2"><input type="checkbox" checked={d.enabled} onChange={(e) => setDay(k, { enabled: e.target.checked })} />{label}</label>
                <input type="time" aria-label={`${label} opens`} className={`${inputCls} w-28`} value={d.start} disabled={!d.enabled} onChange={(e) => setDay(k, { start: e.target.value })} />
                <span className="text-slate-400">to</span>
                <input type="time" aria-label={`${label} closes`} className={`${inputCls} w-28`} value={d.end} disabled={!d.enabled} onChange={(e) => setDay(k, { end: e.target.value })} />
              </div>
            );
          })}
        </div>
        <Field label="Out-of-hours message" hint="Supports {{name}}, {{company}}">
          <textarea className={inputCls} rows={3} value={cfg.outOfHoursMessage} onChange={(e) => set({ outOfHoursMessage: e.target.value })} />
        </Field>
        <Field label="Holidays (closed all day)">
          <div className="flex gap-2 items-center">
            <input type="date" className={`${inputCls} w-44`} value={holiday} onChange={(e) => setHoliday(e.target.value)} />
            <button className={btnGhost} disabled={!holiday || (cfg.holidays || []).includes(holiday)} onClick={() => { set({ holidays: [...(cfg.holidays || []), holiday].sort() }); setHoliday(''); }}>Add</button>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {(cfg.holidays || []).map((h: string) => (
              <button key={h} className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer" onClick={() => set({ holidays: cfg.holidays.filter((x: string) => x !== h) })} aria-label={`Remove ${h}`}>{h} ✕</button>
            ))}
          </div>
        </Field>
      </div>
    </Panel>
  );
};

export const WorkspaceToolsPage: React.FC = () => {
  const [tab, setTab] = useState('roles');
  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Wrench className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />}
        title="Workspace Tools"
        subtitle="Roles and permissions, API tokens, working hours and the activity log."
      />
      <Tabs
        tabs={[
          { id: 'roles', label: 'Roles & Permissions' },
          { id: 'tokens', label: 'API Tokens' },
          { id: 'hours', label: 'Working Hours' },
          { id: 'activity', label: 'Activity Log' },
        ]}
        active={tab}
        onChange={setTab}
      />
      {tab === 'roles' && <RolesTab />}
      {tab === 'tokens' && <TokensTab />}
      {tab === 'hours' && <HoursTab />}
      {tab === 'activity' && <ActivityTab />}
    </div>
  );
};
