import { useEffect, useState } from 'react';
import { BookOpen, Search, ThumbsUp, Eye, Plus, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { KbArticle, User } from '../types';
import { Button, Card, EmptyState, PageHeader, inputClassName, selectClassName } from './ui';

interface Props {
  currentUser?: User | null;
  onNotify?: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const KB_CATEGORIES = [
  'General',
  'Network & Wi-Fi',
  'Account & SSO',
  'LMS & Portal',
  'Hardware & Lab',
  'Software & Email',
];

export function KnowledgeBaseView({ currentUser, onNotify }: Props) {
  const [articles, setArticles] = useState<KbArticle[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [votedIds, setVotedIds] = useState<Set<number>>(new Set());
  const [showCreate, setShowCreate] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState(KB_CATEGORIES[0]);
  const [newSummary, setNewSummary] = useState('');
  const [newContent, setNewContent] = useState('');
  const [saving, setSaving] = useState(false);

  const isStaffOrAdmin = currentUser?.role === 'staff' || currentUser?.role === 'admin';

  function loadArticles() {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category !== 'All') params.set('category', category);
    apiFetch<{ articles: KbArticle[] }>(`/api/kb?${params.toString()}`).then((d) =>
      setArticles(d.articles)
    );
  }

  useEffect(() => {
    const timer = setTimeout(loadArticles, 150);
    return () => clearTimeout(timer);
  }, [search, category]);

  async function handleHelpful(id: number) {
    if (votedIds.has(id)) return;
    const res = await apiFetch<{ article: KbArticle }>(`/api/kb/${id}/helpful`, {
      method: 'POST',
    });
    setArticles((prev) => prev.map((a) => (a.id === id ? { ...a, ...res.article } : a)));
    setVotedIds((prev) => new Set(prev).add(id));
    onNotify?.('success', 'Thanks! Feedback recorded for Knowledge Base guide.');
  }

  async function handleCreateArticle(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch<{ article: KbArticle }>('/api/kb', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          category: newCategory,
          summary: newSummary,
          content: newContent,
        }),
      });
      setShowCreate(false);
      setNewTitle('');
      setNewSummary('');
      setNewContent('');
      loadArticles();
      onNotify?.('success', 'Knowledge Base guide published.');
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'Failed to publish guide');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Self-Service Knowledge Base"
        actions={
          isStaffOrAdmin && (
            <Button type="button" variant="accent" onClick={() => setShowCreate(true)}>
              <Plus className="w-4 h-4" />
              Publish KB Guide
            </Button>
          )
        }
      />

      <Card className="p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guides (e.g. PresUniv Wi-Fi, PUIS, eCampus, Projector)..."
            className={`${inputClassName} pl-9`}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {['All', ...KB_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                category === cat
                  ? 'bg-[#142B4F] text-[#E4D4AE]'
                  : 'bg-[#F7F8FA] border border-[#E5E9EF] text-[#718096] hover:text-[#1C293A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </Card>

      <div className="space-y-4">
        {articles.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-8 h-8" />}
            title="No Knowledge Base articles match your search"
            description="Try a different keyword or select another category."
          />
        ) : (
          articles.map((art) => {
            const isOpen = expandedId === art.id;
            return (
              <Card key={art.id} className="p-5 hover:border-[#244B78]/40 transition">
                <div
                  onClick={() => setExpandedId(isOpen ? null : art.id)}
                  className="cursor-pointer flex items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <span className="inline-block px-2 py-0.5 rounded bg-[#F7F8FA] border border-[#E5E9EF] text-[#142B4F] text-[11px] font-medium">
                      {art.category}
                    </span>
                    <h3 className="text-sm font-semibold text-[#1C293A] flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#244B78] shrink-0" />
                      {art.title}
                    </h3>
                    <p className="text-xs text-[#718096]">{art.summary}</p>
                  </div>
                  <div className="text-xs text-[#718096] shrink-0 flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" /> {art.views}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <ThumbsUp className="w-3.5 h-3.5" /> {art.helpful_count}
                    </span>
                  </div>
                </div>

                {isOpen && (
                  <div className="mt-4 pt-4 border-t border-[#E5E9EF] space-y-4">
                    <div className="text-sm text-[#1C293A] whitespace-pre-line leading-relaxed bg-[#F7F8FA] p-4 rounded-lg border border-[#E5E9EF]">
                      {art.content}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[#718096]">
                        Maintained by {art.author_name || 'Campus IT Helpdesk'}
                      </span>
                      <button
                        type="button"
                        disabled={votedIds.has(art.id)}
                        onClick={() => handleHelpful(art.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition ${
                          votedIds.has(art.id)
                            ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                            : 'bg-[#F7F8FA] border border-[#E5E9EF] hover:border-[#244B78]/40 text-[#142B4F]'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        {votedIds.has(art.id) ? 'Marked Helpful!' : 'Was this helpful?'}
                      </button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>

      {/* Create KB Article Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Publish Knowledge Base Guide</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateArticle} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Guide Title *
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. How to Configure Campus Email on Outlook Mobile"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category *
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {KB_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Short Summary *
                </label>
                <input
                  type="text"
                  required
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="One-line overview shown in search results"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Step-by-Step Instructions *
                </label>
                <textarea
                  required
                  rows={5}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="1. Step one...&#10;2. Step two..."
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Publishing...' : 'Publish Guide'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
