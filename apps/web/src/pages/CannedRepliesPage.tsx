import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageSquareQuote, Plus, Trash2, Pencil, Search } from 'lucide-react';
import { api } from '../services/api';
import { PageHeader, Panel, Field, Modal, inputCls, btnPrimary, btnGhost, btnDanger, ErrorNote, Empty } from '../components/ui';

interface Canned {
  id: string;
  shortcut: string;
  title: string;
  body: string;
}

const Form: React.FC<{ row?: Canned; onClose: () => void }> = ({ row, onClose }) => {
  const qc = useQueryClient();
  const [shortcut, setShortcut] = useState(row?.shortcut ?? '');
  const [title, setTitle] = useState(row?.title ?? '');
  const [body, setBody] = useState(row?.body ?? '');
  const save = useMutation({
    mutationFn: () => (row ? api.put(`/canned-replies/${row.id}`, { shortcut, title, body }) : api.post('/canned-replies', { shortcut, title, body })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['canned-replies'] });
      onClose();
    },
  });
  return (
    <Modal title={row ? 'Edit canned reply' : 'New canned reply'} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Shortcut" hint="Agents type /shortcut in the inbox. Letters, numbers, - and _ only.">
          <input className={inputCls} value={shortcut} onChange={(e) => setShortcut(e.target.value)} placeholder="greeting" />
        </Field>
        <Field label="Title">
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Friendly greeting" />
        </Field>
        <Field label="Message">
          <textarea className={inputCls} rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>
        <ErrorNote error={save.error} />
        <div className="flex justify-end gap-2">
          <button className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={save.isPending || !shortcut.trim() || !title.trim() || !body.trim()} onClick={() => save.mutate()}>
            Save
          </button>
        </div>
      </div>
    </Modal>
  );
};

export const CannedRepliesPage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Canned | 'new' | null>(null);
  const { data = [], isLoading } = useQuery<Canned[]>({
    queryKey: ['canned-replies', search],
    queryFn: () => api.get(`/canned-replies${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  });
  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/canned-replies/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['canned-replies'] }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<MessageSquareQuote className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />}
        title="Canned Replies"
        subtitle="Saved answers your team can drop into a chat with a /shortcut."
        actions={
          <button className={btnPrimary} onClick={() => setEditing('new')}>
            <Plus className="w-4 h-4" /> New reply
          </button>
        }
      />
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input className={`${inputCls} pl-9`} placeholder="Search shortcut, title or text…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <ErrorNote error={del.error} />
      <Panel>
        {isLoading ? (
          <Empty>Loading…</Empty>
        ) : data.length === 0 ? (
          <Empty>No canned replies yet.</Empty>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {data.map((r) => (
              <div key={r.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 font-bold">/{r.shortcut}</code>
                    <span className="font-semibold text-slate-900 dark:text-white">{r.title}</span>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300 whitespace-pre-wrap line-clamp-3">{r.body}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button className={btnGhost} onClick={() => setEditing(r)} aria-label={`Edit ${r.title}`}>
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button className={btnDanger} aria-label={`Delete ${r.title}`} onClick={() => confirm(`Delete /${r.shortcut}?`) && del.mutate(r.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
      {editing && <Form row={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
};
