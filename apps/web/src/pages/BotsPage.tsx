import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bot, Plus, Trash2, Pencil, FlaskConical } from 'lucide-react';
import { api } from '../services/api';
import { PageHeader, Panel, Tabs, Field, Modal, inputCls, btnPrimary, btnGhost, btnDanger, ErrorNote, Empty, Pill } from '../components/ui';

type BotType = 'MESSAGE' | 'TEMPLATE';

interface KeywordBot {
  id: string;
  botType: BotType;
  name: string;
  keywords: string[];
  matchType: 'EXACT' | 'CONTAINS' | 'STARTS_WITH';
  replyText?: string | null;
  templateId?: string | null;
  template?: { id: string; name: string; language: string } | null;
  isActive: boolean;
  priority: number;
  hitCount: number;
}

const MATCH_LABEL: Record<string, string> = {
  EXACT: 'Exact match',
  CONTAINS: 'Contains',
  STARTS_WITH: 'Starts with',
};

const BotForm: React.FC<{ type: BotType; bot?: KeywordBot; onClose: () => void }> = ({ type, bot, onClose }) => {
  const qc = useQueryClient();
  const [name, setName] = useState(bot?.name ?? '');
  const [keywords, setKeywords] = useState((bot?.keywords ?? []).join(', '));
  const [matchType, setMatchType] = useState(bot?.matchType ?? 'CONTAINS');
  const [replyText, setReplyText] = useState(bot?.replyText ?? '');
  const [templateId, setTemplateId] = useState(bot?.templateId ?? '');
  const [priority, setPriority] = useState(bot?.priority ?? 100);

  const { data: templates = [] } = useQuery<any[]>({
    queryKey: ['templates'],
    queryFn: () => api.get('/templates'),
    enabled: type === 'TEMPLATE',
  });
  const approved = (Array.isArray(templates) ? templates : (templates as any)?.data ?? []).filter((t: any) => t.status === 'APPROVED');

  const save = useMutation({
    mutationFn: () => {
      const body: any = {
        botType: type,
        name,
        keywords: keywords.split(/[,\n]/).map((k) => k.trim()).filter(Boolean),
        matchType,
        priority: Number(priority) || 100,
      };
      if (type === 'MESSAGE') body.replyText = replyText;
      else body.templateId = templateId;
      return bot ? api.put(`/bots/keyword/${bot.id}`, body) : api.post('/bots/keyword', body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keyword-bots'] });
      onClose();
    },
  });

  return (
    <Modal title={`${bot ? 'Edit' : 'New'} ${type === 'MESSAGE' ? 'message bot' : 'template bot'}`} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Bot name">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pricing enquiry" />
        </Field>
        <Field label="Keywords" hint="Separate with commas. Matching ignores upper/lower case.">
          <textarea className={inputCls} rows={2} value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="price, pricing, cost" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Match rule">
            <select className={inputCls} value={matchType} onChange={(e) => setMatchType(e.target.value as any)}>
              {Object.entries(MATCH_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </Field>
          <Field label="Priority" hint="Lower number runs first">
            <input type="number" min={1} max={9999} className={inputCls} value={priority} onChange={(e) => setPriority(Number(e.target.value))} />
          </Field>
        </div>
        {type === 'MESSAGE' ? (
          <Field label="Reply message" hint="You can use {{name}}, {{phone}}, {{company}}. Free-text replies only work inside WhatsApp's 24-hour window, which an inbound message always opens.">
            <textarea className={inputCls} rows={4} value={replyText} onChange={(e) => setReplyText(e.target.value)} />
          </Field>
        ) : (
          <Field label="Approved template" hint="Only APPROVED templates can be used.">
            <select className={inputCls} value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              <option value="">Select a template…</option>
              {approved.map((t: any) => (
                <option key={t.id} value={t.id}>{t.name} ({t.language})</option>
              ))}
            </select>
          </Field>
        )}
        <ErrorNote error={save.error} />
        <div className="flex justify-end gap-2 pt-2">
          <button className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? 'Saving…' : 'Save bot'}
          </button>
        </div>
      </div>
    </Modal>
  );
};

const BotList: React.FC<{ type: BotType }> = ({ type }) => {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<KeywordBot | 'new' | null>(null);
  const { data = [], isLoading } = useQuery<KeywordBot[]>({
    queryKey: ['keyword-bots', type],
    queryFn: () => api.get(`/bots/keyword?type=${type}`),
  });
  const toggle = useMutation({
    mutationFn: (b: KeywordBot) => api.put(`/bots/keyword/${b.id}`, { isActive: !b.isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['keyword-bots'] }),
  });
  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/bots/keyword/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['keyword-bots'] }),
  });

  return (
    <Panel
      title={type === 'MESSAGE' ? 'Message bots' : 'Template bots'}
      hint={
        type === 'MESSAGE'
          ? 'Reply with a text message when a customer writes a matching keyword.'
          : 'Reply with an approved WhatsApp template when a customer writes a matching keyword.'
      }
      actions={
        <button className={btnPrimary} onClick={() => setEditing('new')}>
          <Plus className="w-3.5 h-3.5" /> New bot
        </button>
      }
    >
      <ErrorNote error={toggle.error || del.error} />
      {isLoading ? (
        <Empty>Loading…</Empty>
      ) : data.length === 0 ? (
        <Empty>No {type === 'MESSAGE' ? 'message' : 'template'} bots yet.</Empty>
      ) : (
        <table className="w-full text-left text-xs">
          <thead className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2 px-3">Name</th>
              <th className="py-2 px-3">Keywords</th>
              <th className="py-2 px-3">Rule</th>
              <th className="py-2 px-3">{type === 'MESSAGE' ? 'Reply' : 'Template'}</th>
              <th className="py-2 px-3">Hits</th>
              <th className="py-2 px-3">Active</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {data.map((b) => (
              <tr key={b.id}>
                <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                  {b.name} <span className="text-slate-400 font-normal">#{b.priority}</span>
                </td>
                <td className="py-2 px-3">
                  <div className="flex flex-wrap gap-1">
                    {b.keywords.slice(0, 6).map((k) => (
                      <Pill key={k}>{k}</Pill>
                    ))}
                    {b.keywords.length > 6 && <span className="text-slate-400">+{b.keywords.length - 6}</span>}
                  </div>
                </td>
                <td className="py-2 px-3">{MATCH_LABEL[b.matchType]}</td>
                <td className="py-2 px-3 max-w-xs truncate text-slate-600 dark:text-slate-300">
                  {type === 'MESSAGE' ? b.replyText : b.template?.name ?? '—'}
                </td>
                <td className="py-2 px-3">{b.hitCount}</td>
                <td className="py-2 px-3">
                  <input type="checkbox" checked={b.isActive} onChange={() => toggle.mutate(b)} aria-label={`Toggle ${b.name}`} />
                </td>
                <td className="py-2 px-3 text-right space-x-1 whitespace-nowrap">
                  <button className={btnGhost} onClick={() => setEditing(b)} aria-label={`Edit ${b.name}`}>
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button className={btnDanger} aria-label={`Delete ${b.name}`} onClick={() => confirm(`Delete bot "${b.name}"?`) && del.mutate(b.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {editing && <BotForm type={type} bot={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </Panel>
  );
};

const Tester: React.FC = () => {
  const [text, setText] = useState('');
  const test = useMutation({ mutationFn: () => api.post<any>('/bots/keyword/test', { text }) });
  return (
    <Panel title="Test a message" hint="Dry run only. Nothing is sent to WhatsApp.">
      <div className="flex gap-2">
        <input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a customer message…" />
        <button className={btnGhost} disabled={!text.trim() || test.isPending} onClick={() => test.mutate()}>
          <FlaskConical className="w-3.5 h-3.5" /> Test
        </button>
      </div>
      <ErrorNote error={test.error} />
      {test.data && (
        <div className="mt-3 text-xs text-slate-700 dark:text-slate-300">
          {test.data.matched ? (
            <>
              Matched <b>{test.data.name}</b> ({test.data.botType === 'MESSAGE' ? 'message' : 'template'} bot)
              {test.data.replyText && <div className="mt-1 p-2 rounded-lg bg-slate-100 dark:bg-slate-800 whitespace-pre-wrap">{test.data.replyText}</div>}
              {test.data.template && <div className="mt-1">Would send template <b>{test.data.template}</b></div>}
            </>
          ) : (
            'No keyword bot matches. The message would fall through to your Bot Flow automations.'
          )}
        </div>
      )}
    </Panel>
  );
};

export const BotsPage: React.FC = () => {
  const [tab, setTab] = useState('MESSAGE');
  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Bot className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />}
        title="Keyword Bots"
        subtitle="Instant replies to keywords. They run before Bot Flow automations; the first matching bot (lowest priority number) answers."
      />
      <Tabs
        tabs={[
          { id: 'MESSAGE', label: 'Message Bots' },
          { id: 'TEMPLATE', label: 'Template Bots' },
          { id: 'TEST', label: 'Test' },
        ]}
        active={tab}
        onChange={setTab}
      />
      {tab === 'TEST' ? <Tester /> : <BotList key={tab} type={tab as BotType} />}
    </div>
  );
};
