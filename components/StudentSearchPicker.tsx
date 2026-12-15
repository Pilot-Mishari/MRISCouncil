"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useFeedback } from "@/components/Feedback"
import ButtonSpinner from "@/components/ButtonSpinner";

type Student = { id: string; school_id: string; full_name: string; class_name: string | null };

export default function StudentSearchPicker({ onSelect }: { onSelect: (s: Student) => void }) {
  const supabase = supabaseBrowser();
  const { notify } = useFeedback();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Student[]>([]);
  const [searched, setSearched] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ school_id: "", full_name: "", class_name: "" });

  const search = async (value: string) => {
    setQ(value);
    setShowAdd(false);
    if (value.trim().length < 2) {
      setResults([]);
      setSearched(false);
      return;
    }

    const term = value.trim();
    const { data, error } = await supabase
      .from("students")
      .select("*")
      .or(`full_name.ilike.%${term}%,school_id.ilike.%${term}%`)
      .limit(10);

    if (error) {
      console.error("Student search failed:", error);
      setResults([]);
      setSearched(true);
      return;
    }

    setResults((data ?? []) as Student[]);
    setSearched(true);
  };

  const pick = (s: Student) => {
    setQ(s.full_name);
    setResults([]);
    setSearched(false);
    onSelect(s);
  };

  const addStudent = async () => {
    if (adding) return;
    const fullName = form.full_name.trim();
    const className = form.class_name.trim();
    if (!fullName) { notify("Full name is required.", "error"); return; }
    if (!className) { notify("Class is required.", "error"); return; }
    // Student ID is optional. Use a temporary code until staff fix it.
    const schoolId = form.school_id.trim() ||
      `TMP-${(globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/-/g, "").slice(0, 8).toUpperCase()}`;
    setAdding(true);
    const { data, error } = await supabase.from("students").insert({
      school_id: schoolId, full_name: fullName,
      class_name: className,
    }).select().single();
    setAdding(false);
    if (error) { notify(error.message, "error"); return; }
    pick(data as Student);
    setShowAdd(false);
  };

  return (
    <div className="relative">
      <input placeholder="Search student by name" value={q} onChange={(e) => search(e.target.value)}
        className="w-full border rounded-xl px-3 py-2 bg-transparent text-blue-900 dark:text-blue-100 placeholder:text-blue-900/40 dark:placeholder:text-blue-100/40" />
      {searched && (
        <div className="mt-2 border rounded-xl divide-y">
          {results.map((s) => (
            <button key={s.id} type="button" onClick={() => pick(s)} className="w-full text-left px-3 py-2 hover:bg-blue-50 dark:hover:bg-blue-900/30">
              <p className="font-bold text-sm">{s.full_name}</p>
              <p className="text-xs text-blue-700/70">{s.school_id}{s.class_name ? ` · ${s.class_name}` : ""}</p>
            </button>
          ))}
          {results.length === 0 && !showAdd && (
            <button type="button" onClick={() => { setShowAdd(true); setForm((f) => ({ ...f, full_name: q })); }}
              className="w-full text-left px-3 py-2 text-blue-600 font-bold text-sm">
              + No match — add &quot;{q}&quot;
            </button>
          )}
        </div>
      )}
      {showAdd && (
        <div className="mt-2 card p-4 space-y-2">
          <input placeholder="Student ID (optional)" value={form.school_id} onChange={(e) => setForm({ ...form, school_id: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-transparent" />
          <input placeholder="Full name" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-transparent" />
          <input placeholder="Class" required value={form.class_name} onChange={(e) => setForm({ ...form, class_name: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-transparent" />
          <button type="button" onClick={addStudent} disabled={adding} className="bg-blue-900 text-white px-4 py-2 rounded-lg text-sm font-bold disabled:opacity-70 inline-flex items-center justify-center gap-2">
            {adding ? <ButtonSpinner label="Adding student…" /> : "Add student"}
          </button>
        </div>
      )}
    </div>
  );
}
