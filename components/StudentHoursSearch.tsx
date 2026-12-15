"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type StudentHit = {
  student_id: string;
  full_name: string;
  school_id: string;
  class_name: string | null;
  total_hours: number | string;
};

type HourRow = {
  activity: string;
  served_on: string | null;
  department_slug: string | null;
  hours: number | string;
};

const num = (value: number | string) => Number(value) || 0;

export default function StudentHoursSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StudentHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<StudentHit | null>(null);
  const [hours, setHours] = useState<HourRow[]>([]);
  const [loadingHours, setLoadingHours] = useState(false);
  const [error, setError] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [addClass, setAddClass] = useState("");
  const [addStudentId, setAddStudentId] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState("");

  // Only the newest request is allowed to write results.
  const requestId = useRef(0);

  const runSearch = useCallback(async (term: string) => {
    const id = ++requestId.current;
    setSearching(true);

    const { data, error } = await supabaseBrowser().rpc("search_volunteer_students", { p_query: term });
    if (id !== requestId.current) return;

    if (error) {
      console.error("Student hours search failed:", error);
      setResults([]);
      setError(
        error.code === "PGRST202"
          ? "Hours search isn't set up yet — run supabase/volunteer-hours-lookup.sql in Supabase."
          : "Couldn't search right now. Please try again.",
      );
    } else {
      setResults((data ?? []) as StudentHit[]);
      setError("");
    }
    setSearching(false);
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2 || (selected && term === selected.full_name)) return;

    const timer = setTimeout(() => { runSearch(term); }, 300);
    return () => clearTimeout(timer);
  }, [query, selected, runSearch]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const term = query.trim();
    if (term.length < 2) {
      setError("Type at least 2 characters.");
      return;
    }
    if (selected) return;
    setError("");
    runSearch(term);
  };

  const pick = async (student: StudentHit) => {
    setSelected(student);
    setResults([]);
    setQuery(student.full_name);
    setError("");
    setHours([]);
    setLoadingHours(true);

    const { data, error } = await supabaseBrowser().rpc("volunteer_student_hours", {
      p_student_id: student.student_id,
    });

    setLoadingHours(false);
    if (error) {
      console.error("Failed to load student hours:", error);
      setError("Couldn't load hours for that student. Please try again.");
      return;
    }
    setHours((data ?? []) as HourRow[]);
  };

  const reset = () => {
    setQuery("");
    setSelected(null);
    setHours([]);
    setResults([]);
    setError("");
  };

  const openAdd = () => {
    setAddName("");
    setAddClass("");
    setAddStudentId("");
    setAddError("");
    setAddOpen(true);
  };

  const closeAdd = () => {
    if (adding) return;
    setAddOpen(false);
  };

  const submitAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = addName.trim();
    const className = addClass.trim();
    if (name.length < 2) {
      setAddError("Enter your full name.");
      return;
    }
    if (!className) {
      setAddError("Enter your class.");
      return;
    }

    setAdding(true);
    setAddError("");
    const { data, error } = await supabaseBrowser().rpc("add_volunteer_student", {
      p_full_name: name,
      p_class_name: className,
      p_school_id: addStudentId.trim() || null,
    });
    setAdding(false);

    if (error) {
      console.error("Add student failed:", error);
      setAddError(
        error.code === "PGRST202"
          ? "Adding students isn't set up yet — run supabase/volunteer-hours-lookup.sql in Supabase."
          : error.code === "23514"
            ? "The database rejected the student details — run supabase/volunteer-hours-lookup.sql in Supabase again."
            : "Couldn't add the student right now. Please try again.",
      );
      return;
    }

    const created = ((data ?? []) as StudentHit[])[0];
    if (!created) {
      setAddError("Couldn't add the student right now. Please try again.");
      return;
    }
    setAddOpen(false);
    await pick(created);
  };

  const total = selected ? num(selected.total_hours) : 0;

  return (
    <div className="card p-6">
      <h3 className="font-black uppercase text-sm text-blue-900 dark:text-blue-100">Find your hours</h3>
      <p className="text-xs text-blue-700/70 dark:text-blue-300/70 mt-1 mb-4">
        Search by your name, student ID or user ID to see your verified volunteer hours.
      </p>

      <form onSubmit={submit} className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <input
            type="search"
            placeholder="Your name, student ID or user ID"
            aria-label="Search volunteers by name, student ID or user ID"
            autoComplete="off"
            value={query}
            onChange={(e) => {
              const value = e.target.value;
              setSelected(null);
              setHours([]);
              setError("");
              setQuery(value);
              if (value.trim().length < 2) {
                setResults([]);
                setSearching(false);
              }
            }}
            className="w-full border rounded-xl px-3 py-2.5 bg-transparent text-blue-900 dark:text-blue-100 placeholder:text-blue-900/40 dark:placeholder:text-blue-100/40"
          />

          {selected && (
            <button
              type="button"
              onClick={reset}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-blue-700/70 dark:text-blue-300/70 px-2 py-1"
            >
              Clear
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={searching || query.trim().length < 2}
          className="bg-blue-900 text-white px-5 py-2.5 rounded-xl font-bold text-sm uppercase tracking-wider hover:bg-blue-800 disabled:opacity-70 flex items-center justify-center gap-2"
        >
          {searching ? (
            <>
              <span aria-hidden="true" className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              Searching…
            </>
          ) : (
            "Search"
          )}
        </button>
      </form>

      <div>
        {!selected && results.length > 0 && (
          <div className="mt-2 border rounded-xl divide-y overflow-hidden">
            {results.map((s) => (
              <button
                key={s.student_id}
                type="button"
                onClick={() => pick(s)}
                className="w-full text-left px-3 py-2.5 hover:bg-blue-50 dark:hover:bg-blue-900/30"
              >
                <p className="font-bold text-sm text-blue-900 dark:text-blue-100">{s.full_name}</p>
                <p className="text-xs text-blue-700/70 dark:text-blue-300/70">
                  {s.school_id}
                  {s.class_name ? ` · ${s.class_name}` : ""} · {num(s.total_hours)}h
                </p>
              </button>
            ))}
          </div>
        )}

        {!selected && searching && !results.length && (
          <p className="mt-2 text-xs text-blue-700/70 dark:text-blue-300/70">Searching…</p>
        )}

        {!selected && !searching && query.trim().length >= 2 && !results.length && !error && (
          <p className="mt-2 text-xs text-blue-700/70 dark:text-blue-300/70">No volunteer matches that search.</p>
        )}

        {!selected && query.trim().length >= 2 && !error && (
          <button
            type="button"
            onClick={openAdd}
            className="mt-2 w-full border border-dashed rounded-xl px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-blue-900 dark:text-blue-100 hover:bg-blue-50 dark:hover:bg-blue-900/30"
          >
            + Add a new student
          </button>
        )}
      </div>

      {error && <p className="mt-3 text-xs text-bad">{error}</p>}

      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add a new student"
          onClick={closeAdd}
        >
          <form
            onSubmit={submitAdd}
            onClick={(e) => e.stopPropagation()}
            className="card w-full max-w-sm p-6 space-y-3"
          >
            <h4 className="font-black uppercase text-sm text-blue-900 dark:text-blue-100">Add a new student</h4>
            <p className="text-xs text-blue-700/70 dark:text-blue-300/70">
              Add your details so staff can find your record. Full name and class are required. Student ID is optional.
            </p>

            <label className="block text-xs font-bold text-blue-900 dark:text-blue-100">
              Full name
              <input
                type="text"
                required
                autoFocus
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
                placeholder="e.g. Sara Ali"
                className="mt-1 w-full border rounded-xl px-3 py-2.5 bg-transparent font-normal text-blue-900 dark:text-blue-100 placeholder:text-blue-900/40 dark:placeholder:text-blue-100/40"
              />
            </label>

            <label className="block text-xs font-bold text-blue-900 dark:text-blue-100">
              Class
              <input
                type="text"
                required
                value={addClass}
                onChange={(e) => setAddClass(e.target.value)}
                placeholder="e.g. 10-B"
                className="mt-1 w-full border rounded-xl px-3 py-2.5 bg-transparent font-normal text-blue-900 dark:text-blue-100 placeholder:text-blue-900/40 dark:placeholder:text-blue-100/40"
              />
            </label>

            <label className="block text-xs font-bold text-blue-900 dark:text-blue-100">
              Student ID <span className="font-normal normal-case text-blue-700/70 dark:text-blue-300/70">(optional)</span>
              <input
                type="text"
                value={addStudentId}
                onChange={(e) => setAddStudentId(e.target.value)}
                placeholder="e.g. MRIS-1234"
                autoComplete="off"
                className="mt-1 w-full border rounded-xl px-3 py-2.5 bg-transparent font-normal text-blue-900 dark:text-blue-100 placeholder:text-blue-900/40 dark:placeholder:text-blue-100/40"
              />
            </label>

            {addError && <p className="text-xs text-bad">{addError}</p>}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={closeAdd}
                disabled={adding}
                className="flex-1 border rounded-xl px-4 py-2.5 font-bold text-sm uppercase tracking-wider text-blue-900 dark:text-blue-100 hover:bg-blue-50 dark:hover:bg-blue-900/30 disabled:opacity-70"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adding}
                className="flex-1 bg-blue-900 text-white px-4 py-2.5 rounded-xl font-bold text-sm uppercase tracking-wider hover:bg-blue-800 disabled:opacity-70 flex items-center justify-center gap-2"
              >
                {adding ? (
                  <>
                    <span aria-hidden="true" className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                    Adding…
                  </>
                ) : (
                  "Add student"
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {selected && (
        <div className="mt-5">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline gap-1">
            <div>
              <p className="font-black text-lg text-blue-900 dark:text-blue-100">{selected.full_name}</p>
              <p className="text-xs text-blue-700/70 dark:text-blue-300/70">
                {selected.school_id}
                {selected.class_name ? ` · ${selected.class_name}` : ""}
              </p>
            </div>
            <p className="text-sm font-bold text-blue-900 dark:text-blue-100">
              <span className="text-blue-600 text-2xl font-black">{total}</span> total hours
            </p>
          </div>

          {loadingHours ? (
            <p className="mt-4 text-xs text-blue-700/70 dark:text-blue-300/70">Loading hours…</p>
          ) : hours.length ? (
            <div className="mt-4 overflow-x-auto -mx-4 px-4">
              <table className="w-full text-xs min-w-[420px]">
                <thead>
                  <tr className="text-left text-blue-700/60 dark:text-blue-300/60 uppercase tracking-widest border-t border-blue-100 dark:border-blue-900">
                    <th className="py-2">Activity</th>
                    <th>Date</th>
                    <th>Department</th>
                    <th>Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {hours.map((h, i) => (
                    <tr key={`${h.activity}-${h.served_on ?? ""}-${i}`} className="border-t border-blue-100 dark:border-blue-900">
                      <td className="py-2 font-bold text-blue-900 dark:text-blue-100">{h.activity}</td>
                      <td className="text-blue-700/80 dark:text-blue-300/80">{h.served_on ?? "—"}</td>
                      <td className="text-blue-700/80 dark:text-blue-300/80 capitalize">{h.department_slug ?? "—"}</td>
                      <td className="font-black text-blue-600">{num(h.hours)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-xs text-blue-700/70 dark:text-blue-300/70">No hours logged yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
