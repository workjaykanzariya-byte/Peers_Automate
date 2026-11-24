import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, FileUp, Download } from 'lucide-react';
import { api } from '../services/api';
import { PageHeader, Panel, Field, inputCls, btnPrimary, btnGhost, ErrorNote, Empty, Pill } from '../components/ui';

const MAX_BYTES = 8 * 1024 * 1024;
const guess = (cols: string[], re: RegExp) => cols.find((c) => re.test(c)) || '';

export const ImportContactsPage: React.FC = () => {
  const qc = useQueryClient();
  const [csv, setCsv] = useState('');
  const [filename, setFilename] = useState('');
  const [fileError, setFileError] = useState('');
  const [preview, setPreview] = useState<{ columns: string[]; sampleRows: Record<string, string>[] } | null>(null);
  const [map, setMap] = useState({ phone: '', first: '', last: '', email: '', company: '' });
  const [policy, setPolicy] = useState<'SKIP' | 'OVERWRITE' | 'MERGE_TAGS'>('SKIP');
  const [tagName, setTagName] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [result, setResult] = useState<any>(null);

  const { data: history = [] } = useQuery<any[]>({ queryKey: ['import-history'], queryFn: () => api.get('/contacts/imports/history') });

  const doPreview = useMutation({
    mutationFn: (text: string) => api.post<any>('/contacts/imports/preview', { csvContent: text }),
    onSuccess: (r) => {
      setPreview(r);
      setMap({
        phone: guess(r.columns, /phone|mobile|whatsapp|number/i),
        first: guess(r.columns, /first|^name$|full.?name/i),
        last: guess(r.columns, /last|surname/i),
        email: guess(r.columns, /e-?mail/i),
        company: guess(r.columns, /company|org/i),
      });
    },
  });

  const run = useMutation({
    mutationFn: () =>
      api.post<any>('/contacts/imports/process', {
        filename,
        csvContent: csv,
        phoneColumn: map.phone,
        firstNameColumn: map.first || undefined,
        lastNameColumn: map.last || undefined,
        emailColumn: map.email || undefined,
        companyColumn: map.company || undefined,
        duplicatePolicy: policy,
        defaultTagNames: tagName.trim() ? [tagName.trim()] : [],
        sourceName: sourceName.trim() || undefined,
      }),
    onSuccess: (r) => {
      setResult(r);
      qc.invalidateQueries({ queryKey: ['import-history'] });
      qc.invalidateQueries({ queryKey: ['contacts'] });
    },
  });

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setFileError('');
    setResult(null);
    setPreview(null);
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) return setFileError('Please choose a .csv file');
    if (f.size > MAX_BYTES) return setFileError('File is larger than 8 MB');
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setCsv(text);
      setFilename(f.name);
      doPreview.mutate(text);
    };
    reader.readAsText(f);
  };

  const sel = (k: keyof typeof map, optional = true) => (
    <select className={inputCls} value={map[k]} onChange={(e) => setMap({ ...map, [k]: e.target.value })}>
      {optional && <option value="">— not mapped —</option>}
      {preview!.columns.map((c) => <option key={c}>{c}</option>)}
    </select>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<FileUp className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />}
        title="Import Contacts"
        subtitle="Bring contacts in from a CSV. Phone numbers are normalised to international format and duplicates are handled the way you choose."
      />

      <Panel title="1. Choose file">
        <label className={`${btnGhost} cursor-pointer`}>
          <Upload className="w-3.5 h-3.5" /> Choose CSV file
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={onFile} />
        </label>
        {filename && <span className="ml-3 text-xs text-slate-500">{filename}</span>}
        {fileError && <p className="mt-2 text-xs text-rose-600">{fileError}</p>}
        <div className="mt-3"><ErrorNote error={doPreview.error} /></div>
      </Panel>

      {preview && (
        <Panel title="2. Map columns & options">
          <div className="grid md:grid-cols-3 gap-4">
            <Field label="Phone (required)">{sel('phone', false)}</Field>
            <Field label="First name">{sel('first')}</Field>
            <Field label="Last name">{sel('last')}</Field>
            <Field label="Email">{sel('email')}</Field>
            <Field label="Company">{sel('company')}</Field>
            <Field label="If the phone already exists">
              <select className={inputCls} value={policy} onChange={(e) => setPolicy(e.target.value as any)}>
                <option value="SKIP">Skip it</option>
                <option value="OVERWRITE">Update its details</option>
                <option value="MERGE_TAGS">Keep it, add the tag</option>
              </select>
            </Field>
            <Field label="Add tag to imported contacts" hint="Created if it does not exist"><input className={inputCls} value={tagName} onChange={(e) => setTagName(e.target.value)} placeholder="e.g. Expo 2026" /></Field>
            <Field label="Source label" hint="Defaults to “CSV Import: file name”"><input className={inputCls} value={sourceName} onChange={(e) => setSourceName(e.target.value)} /></Field>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="text-slate-500 border-b border-slate-200 dark:border-slate-800"><tr>{preview.columns.map((c) => <th key={c} className="py-1.5 px-2">{c}</th>)}</tr></thead>
              <tbody>{preview.sampleRows.map((r, i) => <tr key={i} className="border-b border-slate-100 dark:border-slate-800/50">{preview.columns.map((c) => <td key={c} className="py-1.5 px-2 text-slate-600 dark:text-slate-300">{r[c]}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <div className="mt-4"><ErrorNote error={run.error} /></div>
          {result ? (
            <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-400">
              Done: {result.importedRows} imported, {result.failedRows} skipped or failed out of {result.totalRows}.
            </p>
          ) : (
            <div className="mt-4">
              <button className={btnPrimary} disabled={!map.phone || run.isPending} onClick={() => run.mutate()}>
                {run.isPending ? 'Importing…' : 'Start import'}
              </button>
            </div>
          )}
        </Panel>
      )}

      <Panel title="Import history">
        {history.length === 0 ? (
          <Empty>No imports yet.</Empty>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800"><tr><th className="py-2 px-3">File</th><th className="py-2 px-3">Status</th><th className="py-2 px-3">Rows</th><th className="py-2 px-3">Imported</th><th className="py-2 px-3">Failed</th><th className="py-2 px-3">When</th><th /></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {history.map((j: any) => (
                <tr key={j.id}>
                  <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">{j.filename}</td>
                  <td className="py-2 px-3"><Pill>{j.status}</Pill></td>
                  <td className="py-2 px-3">{j.totalRows}</td>
                  <td className="py-2 px-3 text-emerald-600 font-bold">{j.importedRows}</td>
                  <td className="py-2 px-3 text-rose-600 font-bold">{j.failedRows}</td>
                  <td className="py-2 px-3 text-slate-500">{new Date(j.createdAt).toLocaleString()}</td>
                  <td className="py-2 px-3 text-right">
                    {j.failedRows > 0 && (
                      <a className="inline-flex items-center gap-1 text-emerald-600 hover:underline" href={`/api/v1/contacts/imports/${j.id}/error-report`}>
                        <Download className="w-3 h-3" /> Errors
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
};
