"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import ButtonSpinner from "@/components/ButtonSpinner";

export default function NewsPanel() {
  const supabase = supabaseBrowser();
  const [papers, setPapers] = useState<any[]>([]);
  const [newPaper, setNewPaper] = useState({ title: "", due_date: "" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [creating, setCreating] = useState(false);
  const [savingContent, setSavingContent] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const refresh = async () => {
    const { data } = await supabase.from("news_papers").select("*").order("due_date", { ascending: false });
    setPapers(data ?? []);
  };
  useEffect(() => { refresh(); }, []);

  const addDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setMsg("");
    setCreating(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("news_papers").insert({
      title: newPaper.title.trim(),
      due_date: newPaper.due_date || null,
      status: "draft",
      created_by: user?.id ?? null,
    });
    setCreating(false);

    if (error) {
      setMsg(error.message);
      return;
    }

    setMsg("Draft created.");
    setNewPaper({ title: "", due_date: "" });
    refresh();
  };

  const openEditor = (p: any) => { setEditingId(p.id); setContent(p.content ?? ""); };

  const saveContent = async () => {
    if (savingContent) return;
    setSavingContent(true);
    const { error } = await supabase.from("news_papers").update({ content }).eq("id", editingId);
    setSavingContent(false);
    if (error) {
      setMsg(error.message);
      return;
    }

    setMsg("Saved.");
    refresh();
  };

  const finalize = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    const { error } = await supabase.from("news_papers").update({ status: "published", published_at: new Date().toISOString() }).eq("id", id);
    setBusyId(null);
    if (error) {
      setMsg(error.message);
      return;
    }
    refresh();
  };

  const remove = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    await supabase.from("news_papers").delete().eq("id", id);
    setBusyId(null);
    refresh();
  };

  const uploadFile = async (file: File) => {
    setExtracting(true);
    setMsg("");
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/news/extract", { method: "POST", body: form });
    const json = await res.json();
    setExtracting(false);
    if (json.error) { setMsg(json.error); return; }
    setContent(content ? content + "\n\n" + json.text : json.text); // appends so it doesn't wipe existing edits
  };

  const drafts = papers.filter((p) => p.status === "draft");
  const archives = papers.filter((p) => p.status === "published");

  return (
    <div className="space-y-8">
      <form onSubmit={addDraft} className="card p-6 space-y-3">
        <h3 className="font-black uppercase text-sm">Start a new draft</h3>
        <input placeholder="Issue title" value={newPaper.title} onChange={(e) => setNewPaper({ ...newPaper, title: e.target.value })} className="w-full border rounded-xl px-3 py-2 bg-transparent" />
        <input type="date" value={newPaper.due_date} onChange={(e) => setNewPaper({ ...newPaper, due_date: e.target.value })} className="w-full border rounded-xl px-3 py-2 bg-transparent" />
        <button disabled={creating} className="bg-blue-900 text-white px-5 py-2.5 rounded-xl font-bold text-sm disabled:opacity-70 inline-flex items-center justify-center gap-2 min-w-[110px]">
          {creating ? <ButtonSpinner label="Creating draft…" /> : "Create draft"}
        </button>
      </form>

      <div className="card p-6">
        <h3 className="font-black uppercase text-sm mb-4">Drafts</h3>
        <div className="divide-y">
          {drafts.map((p) => (
            <div key={p.id} className="py-3">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <p className="font-bold">{p.title}</p>
                  <p className="text-xs font-bold text-bad">Due {p.due_date} · Not finalized</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openEditor(p)} className="text-xs font-bold border rounded-lg px-3 py-1.5">Continue draft</button>
                  <button onClick={() => finalize(p.id)} disabled={busyId === p.id} className="text-xs font-bold bg-ok text-white rounded-lg px-3 py-1.5 disabled:opacity-70 inline-flex items-center gap-1.5">
                    {busyId === p.id ? <ButtonSpinner label="Publishing…" /> : "Finalize & publish"}
                  </button>
                  <button onClick={() => remove(p.id)} disabled={busyId === p.id} className="text-xs font-bold text-bad disabled:opacity-60 inline-flex items-center gap-1">
                    {busyId === p.id ? <ButtonSpinner label="Deleting…" /> : "Delete"}
                  </button>
                </div>
              </div>

              {editingId === p.id && (
                <div className="mt-3 space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-blue-700 dark:text-blue-300">
                    Upload a Word or PDF to pull text from
                  </label>
                  <input type="file" accept=".docx,.pdf" onChange={(e) => e.target.files?.[0] && uploadFile(e.target.files[0])}
                    className="block text-xs" />
                  {extracting && <p className="text-xs text-blue-700/70">Reading file...</p>}
                  <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={12}
                    className="w-full border rounded-xl px-3 py-2 text-sm bg-transparent" placeholder="Paper content..." />
                  <button onClick={saveContent} disabled={savingContent} className="bg-blue-900 text-white px-4 py-2 rounded-lg text-sm font-bold disabled:opacity-70 inline-flex items-center justify-center gap-2 min-w-[110px]">
                    {savingContent ? <ButtonSpinner label="Saving…" /> : "Save draft"}
                  </button>
                  {msg && <p className="text-xs text-blue-700 dark:text-blue-300">{msg}</p>}
                </div>
              )}
            </div>
          ))}
          {!drafts.length && <p className="text-sm text-blue-700/70">No drafts right now.</p>}
        </div>
      </div>

      <div className="card p-6">
        <h3 className="font-black uppercase text-sm mb-4">Archives</h3>
        <div className="divide-y">
          {archives.map((p) => (
            <div key={p.id} className="py-3 flex justify-between items-center">
              <p className="font-bold">{p.title}</p>
              <p className="text-xs font-bold text-ok">Published {p.published_at?.slice(0, 10)}</p>
            </div>
          ))}
          {!archives.length && <p className="text-sm text-blue-700/70">Nothing published yet.</p>}
        </div>
      </div>
    </div>
  );
}