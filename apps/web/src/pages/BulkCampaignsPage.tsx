import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, Upload, Send } from 'lucide-react';
import { api } from '../services/api';
import { PageHeader, Panel, Field, inputCls, btnPrimary, btnGhost, ErrorNote, Empty, Pill } from '../components/ui';

const MAX_BYTES = 8 * 1024 * 1024;

interface Preview {
  columns: string[];
  phoneColumn: string;
  totalRows: number;
  validCount: number;
  duplicateCount: number;
  suppressedCount: number;
  eligibleCount: number;
  invalidCount: number;
  invalidSample: { row: number; value: string }[];
  sampleRows: Record<string, string>[];
}

export const BulkCampaignsPage: React.FC = () => {
  const qc = useQueryClient();
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileError, setFileError] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [phoneColumn, setPhoneColumn] = useState('');
  const [paramColumns, setParamColumns] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [result, setResult] = useState<any>(null);

  const { data: phones = [] } = useQuery<any[]>({ queryKey: ['phone-numbers'], queryFn: () => api.get('/organizations/current/phone-numbers') });
  const { data: templatesRaw = [] } = useQuery<any>({ queryKey: ['templates'], queryFn: () => api.get('/templates') });
  const templates = (Array.isArray(templatesRaw) ? templatesRaw : templatesRaw?.data ?? []).filter((t: any) => t.status === 'APPROVED');
  const { data: history = [] } = useQuery<any[]>({ queryKey: ['bulk-campaigns'], queryFn: () => api.get('/campaigns?isBulkCsv=true') });

  const runPreview = useMutation({
    mutationFn: (p: { text: string; col?: string }) => api.post<Preview>('/campaigns/bulk-csv/preview', { csvContent: p.text, phoneColumn: p.col }),
    onSuccess: (r) => {
      setPreview(r);
      setPhoneColumn(r.phoneColumn);
    },
  });

  const launch = useMutation({
    mutationFn: (executeImmediately: boolean) =>
      api.post<any>('/campaigns', {
        name,
        phoneNumberId,
        templateId,
        csvContent: csv,
        csvFilename: fileName,
        phoneColumn,
        parameterColumns: paramColumns,
        executeImmediately,
      }),
    onSuccess: (r) => {
      setResult(r);
      qc.invalidateQueries({ queryKey: ['bulk-campaigns'] });
      qc.invalidateQueries({ queryKey: ['campaigns'] });
    },
  });

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setFileError('');
    setResult(null);
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) return setFileError('Please choose a .csv file');
    if (f.size > MAX_BYTES) return setFileError('File is larger than 8 MB');
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setCsv(text);
      setFileName(f.name);
      setParamColumns([]);
      if (!name) setName(f.name.replace(/\.csv$/i, ''));
      runPreview.mutate({ text });
    };
    reader.readAsText(f);
  };

  const toggleParam = (c: string) => setParamColumns((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  const ready = !!preview && preview.eligibleCount > 0 && !!name.trim() && !!phoneNumberId && !!templateId;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<FileSpreadsheet className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />}
        title="Bulk CSV Campaign"
        subtitle="Upload a CSV of numbers, map columns to template variables, check the audience, then send an approved template."
      />

      <Panel title="1. Upload CSV" hint="One row per recipient. Opted-out and blocked contacts are always skipped.">
        <label className={`${btnGhost} cursor-pointer`}>
          <Upload className="w-3.5 h-3.5" /> Choose CSV file
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={onFile} />
        </label>
        {fileName && <span className="ml-3 text-xs text-slate-500">{fileName}</span>}
        {fileError && <p className="mt-2 text-xs text-rose-600">{fileError}</p>}
        <div className="mt-3"><ErrorNote error={runPreview.error} /></div>
      </Panel>

      {preview && (
        <Panel title="2. Check audience">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-center text-xs">
            {[
              ['Rows', preview.totalRows],
              ['Valid numbers', preview.validCount],
              ['Duplicates removed', preview.duplicateCount],
              ['Opted out / blocked', preview.suppressedCount],
              ['Will be sent', preview.eligibleCount],
            ].map(([k, v]) => (
              <div key={k as string} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-lg font-extrabold text-slate-900 dark:text-white">{v}</div>
                <div className="text-slate-500">{k}</div>
              </div>
            ))}
          </div>
          {preview.invalidCount > 0 && (
            <p className="mt-3 text-xs text-amber-700 dark:text-amber-400">
              {preview.invalidCount} row(s) have an invalid phone number and will be skipped
              {preview.invalidSample.length > 0 && <> (e.g. row {preview.invalidSample[0].row}: “{preview.invalidSample[0].value || 'empty'}”)</>}.
            </p>
          )}

          <div className="mt-4 grid md:grid-cols-2 gap-4">
            <Field label="Phone number column">
              <select
                className={inputCls}
                value={phoneColumn}
                onChange={(e) => {
                  setPhoneColumn(e.target.value);
                  runPreview.mutate({ text: csv, col: e.target.value });
                }}
              >
                {preview.columns.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Template variables" hint="Click columns in the order of {{1}}, {{2}}, …">
              <div className="flex flex-wrap gap-1.5">
                {preview.columns.filter((c) => c !== phoneColumn).map((c) => {
                  const idx = paramColumns.indexOf(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleParam(c)}
                      className={`px-2 py-1 rounded-lg text-[11px] border cursor-pointer ${idx >= 0 ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}
                    >
                      {idx >= 0 ? `{{${idx + 1}}} ` : ''}{c}
                    </button>
                  );
                })}
              </div>
            </Field>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>{preview.columns.map((c) => <th key={c} className="py-1.5 px-2">{c}</th>)}</tr>
              </thead>
              <tbody>
                {preview.sampleRows.map((r, i) => (
                  <tr key={i} className="border-b border-slate-100 dark:border-slate-800/50">
                    {preview.columns.map((c) => <td key={c} className="py-1.5 px-2 text-slate-600 dark:text-slate-300">{r[c]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {preview && (
        <Panel title="3. Campaign details">
          <div className="grid md:grid-cols-3 gap-4">
            <Field label="Campaign name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Send from">
              <select className={inputCls} value={phoneNumberId} onChange={(e) => setPhoneNumberId(e.target.value)}>
                <option value="">Select a number…</option>
                {phones.map((p: any) => <option key={p.id} value={p.id}>{p.displayPhoneNumber}{p.verifiedName ? ` · ${p.verifiedName}` : ''}</option>)}
              </select>
            </Field>
            <Field label="Approved template">
              <select className={inputCls} value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                <option value="">Select a template…</option>
                {templates.map((t: any) => <option key={t.id} value={t.id}>{t.name} ({t.language})</option>)}
              </select>
            </Field>
          </div>
          {phones.length === 0 && <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">No WhatsApp number is connected yet. Connect one on the WhatsApp page first.</p>}
          <div className="mt-4"><ErrorNote error={launch.error} /></div>
          {result ? (
            <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-400">
              Campaign “{result.name}” created with {result.totalRecipients} recipients ({result.status}).
            </p>
          ) : (
            <div className="mt-4 flex gap-2">
              <button className={btnGhost} disabled={!ready || launch.isPending} onClick={() => launch.mutate(false)}>Save as draft</button>
              <button
                className={btnPrimary}
                disabled={!ready || launch.isPending}
                onClick={() => confirm(`Send this template to ${preview.eligibleCount} people now? This cannot be undone.`) && launch.mutate(true)}
              >
                <Send className="w-3.5 h-3.5" /> {launch.isPending ? 'Creating…' : `Send to ${preview.eligibleCount}`}
              </button>
            </div>
          )}
        </Panel>
      )}

      <Panel title="Previous bulk campaigns">
        {history.length === 0 ? (
          <Empty>No bulk campaigns yet.</Empty>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr><th className="py-2 px-3">Name</th><th className="py-2 px-3">File</th><th className="py-2 px-3">Status</th><th className="py-2 px-3">Recipients</th><th className="py-2 px-3">Sent</th><th className="py-2 px-3">Failed</th><th className="py-2 px-3">Created</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {history.map((c: any) => (
                <tr key={c.id}>
                  <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">{c.name}</td>
                  <td className="py-2 px-3 text-slate-500">{c.csvFilename || '—'}</td>
                  <td className="py-2 px-3"><Pill>{c.status}</Pill></td>
                  <td className="py-2 px-3">{c.totalRecipients}</td>
                  <td className="py-2 px-3">{c.sentCount}</td>
                  <td className="py-2 px-3">{c.failedCount}</td>
                  <td className="py-2 px-3 text-slate-500">{new Date(c.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
};
