import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Tags, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { PageHeader, Panel, Tabs, Field, inputCls, btnPrimary, btnDanger, ErrorNote, Empty, Pill } from '../components/ui';

type Kind = 'tags' | 'groups' | 'sources' | 'statuses' | 'custom-fields';

const TABS: { id: Kind; label: string }[] = [
  { id: 'tags', label: 'Tags / Labels' },
  { id: 'groups', label: 'Groups' },
  { id: 'sources', label: 'Sources' },
  { id: 'statuses', label: 'Statuses' },
  { id: 'custom-fields', label: 'Custom Fields' },
];

const COLORS = ['#10b981', '#0ea5e9', '#6366f1', '#f59e0b', '#ef4444', '#ec4899', '#64748b'];

const ColorPicker: React.FC<{ value: string; onChange: (c: string) => void }> = ({ value, onChange }) => (
  <div className="flex gap-1.5 items-center">
    {COLORS.map((c) => (
      <button
        key={c}
        type="button"
        aria-label={`Colour ${c}`}
        onClick={() => onChange(c)}
        className={`w-5 h-5 rounded-full border-2 cursor-pointer ${value === c ? 'border-slate-900 dark:border-white' : 'border-transparent'}`}
        style={{ background: c }}
      />
    ))}
  </div>
);

/** Generic list + add form for tags, groups, sources and statuses. */
const SimpleList: React.FC<{ kind: 'tags' | 'groups' | 'sources' | 'statuses' }> = ({ kind }) => {
  const qc = useQueryClient();
  const key = ['contact-taxonomy', kind];
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLORS[0]);

  const { data = [], isLoading } = useQuery<any[]>({
    queryKey: key,
    queryFn: () => api.get(`/contacts/taxonomy/${kind}`),
  });

  const add = useMutation({
    mutationFn: () =>
      api.post(`/contacts/taxonomy/${kind}`, kind === 'groups' ? { name, description: description || undefined } : { name, color }),
    onSuccess: () => {
      setName('');
      setDescription('');
      qc.invalidateQueries({ queryKey: key });
    },
  });
  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/contacts/taxonomy/${kind}/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  const count = (r: any) => r.contactCount ?? r.memberCount ?? 0;

  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) add.mutate();
        }}
      >
        <div className="w-56">
          <Field label="Name">
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="e.g. VIP" />
          </Field>
        </div>
        {kind === 'groups' ? (
          <div className="w-72">
            <Field label="Description (optional)">
              <input className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
          </div>
        ) : (
          <Field label="Colour">
            <ColorPicker value={color} onChange={setColor} />
          </Field>
        )}
        <button className={btnPrimary} disabled={!name.trim() || add.isPending}>
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      </form>
      <ErrorNote error={add.error || del.error} />

      {isLoading ? (
        <Empty>Loading…</Empty>
      ) : data.length === 0 ? (
        <Empty>Nothing here yet. Add your first entry above.</Empty>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-xl">
          {data.map((r) => (
            <div key={r.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
              <div className="flex items-center gap-3">
                {r.color && <span className="w-3 h-3 rounded-full" style={{ background: r.color }} />}
                <span className="font-semibold text-slate-900 dark:text-white">{r.name}</span>
                {r.description && <span className="text-slate-500">{r.description}</span>}
                {r.isDefault && <Pill>Default</Pill>}
                <span className="text-slate-400">{count(r)} contacts</span>
              </div>
              <button
                className={btnDanger}
                onClick={() => {
                  if (confirm(`Delete "${r.name}"? Contacts keep existing but lose this ${kind.slice(0, -1)}.`)) del.mutate(r.id);
                }}
                aria-label={`Delete ${r.name}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const CustomFields: React.FC = () => {
  const qc = useQueryClient();
  const key = ['contact-taxonomy', 'custom-fields'];
  const [label, setLabel] = useState('');
  const [fieldType, setFieldType] = useState('TEXT');
  const [options, setOptions] = useState('');
  const [isRequired, setIsRequired] = useState(false);

  const { data = [], isLoading } = useQuery<any[]>({ queryKey: key, queryFn: () => api.get('/contacts/taxonomy/custom-fields') });

  const add = useMutation({
    mutationFn: () =>
      api.post('/contacts/taxonomy/custom-fields', {
        label,
        fieldType,
        isRequired,
        options: fieldType === 'SELECT' ? options.split(',').map((o) => o.trim()).filter(Boolean) : undefined,
      }),
    onSuccess: () => {
      setLabel('');
      setOptions('');
      setIsRequired(false);
      qc.invalidateQueries({ queryKey: key });
    },
  });
  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/contacts/taxonomy/custom-fields/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (label.trim()) add.mutate();
        }}
      >
        <div className="w-56">
          <Field label="Field label">
            <input className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Budget" />
          </Field>
        </div>
        <div className="w-40">
          <Field label="Type">
            <select className={inputCls} value={fieldType} onChange={(e) => setFieldType(e.target.value)}>
              {['TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>
        {fieldType === 'SELECT' && (
          <div className="w-64">
            <Field label="Options" hint="Comma separated">
              <input className={inputCls} value={options} onChange={(e) => setOptions(e.target.value)} placeholder="Gold, Silver, Bronze" />
            </Field>
          </div>
        )}
        <label className="flex items-center gap-2 text-xs pb-2 text-slate-600 dark:text-slate-300">
          <input type="checkbox" checked={isRequired} onChange={(e) => setIsRequired(e.target.checked)} /> Required
        </label>
        <button className={btnPrimary} disabled={!label.trim() || add.isPending}>
          <Plus className="w-3.5 h-3.5" /> Add field
        </button>
      </form>
      <ErrorNote error={add.error || del.error} />

      {isLoading ? (
        <Empty>Loading…</Empty>
      ) : data.length === 0 ? (
        <Empty>No custom fields yet.</Empty>
      ) : (
        <table className="w-full text-left text-xs">
          <thead className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2 px-3">Label</th>
              <th className="py-2 px-3">Key</th>
              <th className="py-2 px-3">Type</th>
              <th className="py-2 px-3">Required</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {data.map((f) => (
              <tr key={f.id}>
                <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">{f.label}</td>
                <td className="py-2 px-3 font-mono text-slate-500">{f.key}</td>
                <td className="py-2 px-3">
                  <Pill>{f.fieldType}</Pill>
                  {f.fieldType === 'SELECT' && <span className="ml-2 text-slate-400">{(f.options || []).join(', ')}</span>}
                </td>
                <td className="py-2 px-3">{f.isRequired ? 'Yes' : 'No'}</td>
                <td className="py-2 px-3 text-right">
                  <button className={btnDanger} aria-label={`Delete ${f.label}`} onClick={() => confirm(`Delete field "${f.label}"?`) && del.mutate(f.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export const ContactSettingsPage: React.FC = () => {
  const [tab, setTab] = useState<Kind>('tags');
  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Tags className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />}
        title="Contact Settings"
        subtitle="Manage the labels, groups, sources, statuses and custom fields used across contacts, imports and campaigns."
      />
      <Tabs tabs={TABS} active={tab} onChange={(t) => setTab(t as Kind)} />
      <Panel>{tab === 'custom-fields' ? <CustomFields /> : <SimpleList key={tab} kind={tab} />}</Panel>
    </div>
  );
};
