import { createContext, useContext, useMemo, useState, type ReactElement, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { epics, stories } from "./data";
import {
  categoryInfo, criteria, createEvaluationSummary, recalculateRecord, scoreBand, suggestedRecords,
  validateStoredRecord, type CategoryId, type CriterionId, type EvaluationRecord, type Records, type Story,
} from "./evaluation";

const storageKey = "team-c11-portal-evaluations-v1";
type EvaluationContextValue = {
  records: Records;
  dirty: Record<string, boolean>;
  persistenceError: string;
  updateCriterion: (storyId: string, id: CriterionId, update: { awarded?: number; comment?: string }) => void;
  save: (storyId: string) => void;
  reset: (storyId: string) => void;
};
const EvaluationContext = createContext<EvaluationContextValue | null>(null);

function readEvaluations(): { records: Records; error: string } {
  const records = { ...suggestedRecords };
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { records, error: "" };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("Stored evaluation data is not a list.");
    for (const value of parsed) {
      const storyId = value && typeof value === "object" && "storyId" in value ? String(value.storyId) : "";
      if (!suggestedRecords[storyId]) throw new Error(`Stored evaluation references unknown story "${storyId}".`);
      const normalized = validateStoredRecord(value, storyId);
      if (!normalized) throw new Error(`Stored evaluation for ${storyId} is invalid.`);
      records[storyId] = normalized;
    }
    return { records, error: "" };
  } catch (error) {
    return {
      records: { ...suggestedRecords },
      error: `Saved evaluations could not be loaded. The AI-suggested scores are shown instead. ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

function writeEvaluations(records: Records): string {
  try {
    localStorage.setItem(storageKey, JSON.stringify(Object.values(records)));
    return "";
  } catch (error) {
    return `Evaluation changes are currently in this page but could not be saved in this browser: ${error instanceof Error ? error.message : String(error)}`;
  }
}

export function EvaluationProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(readEvaluations);
  const [records, setRecords] = useState(initial.records);
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [persistenceError, setPersistenceError] = useState(initial.error);
  const value = useMemo<EvaluationContextValue>(() => ({
    records,
    dirty,
    persistenceError,
    updateCriterion: (storyId, id, update) => {
      setRecords((current) => {
        const record = current[storyId];
        if (!record) return current;
        const next = recalculateRecord({
          ...record,
          criteria: record.criteria.map((item) => item.id === id ? { ...item, ...update } : item),
        });
        return { ...current, [storyId]: next };
      });
      setDirty((current) => ({ ...current, [storyId]: true }));
    },
    save: (storyId) => {
      const record = records[storyId];
      if (!record) return;
      const next = {
        ...records,
        [storyId]: recalculateRecord({
          ...record,
          status: "reviewed" as const,
          evaluatedAt: new Date().toISOString(),
          evaluationSource: "Team-reviewed evaluation",
        }),
      };
      const error = writeEvaluations(next);
      setRecords(next);
      setDirty((current) => ({ ...current, [storyId]: Boolean(error) }));
      setPersistenceError(error);
    },
    reset: (storyId) => {
      const next = { ...records, [storyId]: suggestedRecords[storyId] };
      const error = writeEvaluations(next);
      setRecords(next);
      setDirty((current) => ({ ...current, [storyId]: Boolean(error) }));
      setPersistenceError(error);
    },
  }), [records, dirty, persistenceError]);
  return <EvaluationContext.Provider value={value}>{children}</EvaluationContext.Provider>;
}

function useEvaluations() {
  const value = useContext(EvaluationContext);
  if (!value) throw new Error("Evaluation components must be rendered inside EvaluationProvider.");
  return value;
}

const formatted = (score: number) => score.toFixed(1);
const categoryOrder: CategoryId[] = ["quality", "importance", "acceptance"];

export function EvaluationPanel({ story }: { story: Story }) {
  const { records, dirty, persistenceError, updateCriterion, save, reset } = useEvaluations();
  const record = records[story.id];
  const [validation, setValidation] = useState<Record<string, string>>({});
  const summary = createEvaluationSummary(record);
  const setAward = (id: CriterionId, max: number, raw: string) => {
    const awarded = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(awarded) || awarded < 0 || awarded > max || !Number.isInteger(awarded * 2)) {
      setValidation((current) => ({ ...current, [id]: `Enter a mark from 0 to ${max} in 0.5 increments.` }));
      return;
    }
    setValidation((current) => ({ ...current, [id]: "" }));
    updateCriterion(story.id, id, { awarded });
  };

  return <section className="box my-4" aria-labelledby="evaluation-heading">
    <h2 id="evaluation-heading" className="!mt-0">User Story Evaluation</h2>
    <p className="text-sm text-slate-500">Initial scores are AI suggestions based on the story content, not official marks. Evaluations are saved in this browser only; they are not shared with teammates.</p>
    <p className="mt-3 text-sm font-medium">{dirty[story.id] ? "Unsaved changes" : record.status === "reviewed" ? "Team-reviewed evaluation" : "AI-Suggested Evaluation – Pending Team Review"}</p>
    <div className="mt-3 flex items-center gap-4">
      <strong className="text-3xl tabular-nums">{formatted(record.overallScore)} <span className="text-lg font-normal">/ 10</span></strong>
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-label="Overall score" aria-valuemin={0} aria-valuemax={10} aria-valuenow={record.overallScore}>
        <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${record.overallScore * 10}%` }}/>
      </div>
    </div>
    <div className="mt-3 grid gap-2 sm:grid-cols-3">
      {categoryOrder.map((id) => <div className="rounded-md bg-slate-50 p-3 text-sm dark:bg-slate-800" key={id}>
        <b>{categoryInfo[id].label}</b><div className="tabular-nums">{formatted(record.categoryTotals[id])} / {categoryInfo[id].max}</div>
      </div>)}
    </div>
    <h3 className="mt-5 font-semibold">Detailed evaluation</h3>
    <div className="overflow-x-auto">
      <table className="mt-2 w-full min-w-[680px] border-collapse text-left text-sm">
        <thead><tr className="border-b border-slate-300 dark:border-slate-700"><th className="p-2">Evaluation Criterion</th><th className="p-2">Maximum Marks</th><th className="p-2">Awarded Marks</th><th className="p-2">Evaluator Comments</th></tr></thead>
        <tbody>{criteria.map((criterion) => {
          const score = record.criteria.find((item) => item.id === criterion.id)!;
          const errorId = `${story.id}-${criterion.id}-error`;
          return <tr key={criterion.id} className="border-b border-slate-200 align-top dark:border-slate-800">
            <td className="p-2">{criterion.label}</td>
            <td className="p-2 tabular-nums">{criterion.max}</td>
            <td className="p-2">
              <input className="btn w-20" type="number" min={0} max={criterion.max} step={0.5} value={score.awarded}
                aria-label={`${criterion.label} awarded marks`} aria-invalid={Boolean(validation[criterion.id])} aria-describedby={validation[criterion.id] ? errorId : undefined}
                onChange={(event) => setAward(criterion.id, criterion.max, event.target.value)}/>
              {validation[criterion.id] && <span className="mt-1 block text-xs text-rose-700 dark:text-rose-300" id={errorId}>{validation[criterion.id]}</span>}
            </td>
            <td className="p-2"><textarea className="btn min-h-16 w-full resize-y text-left" aria-label={`${criterion.label} evaluator comments`} value={score.comment}
              onChange={(event) => updateCriterion(story.id, criterion.id, { comment: event.target.value })}/></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <h3 className="mt-5 font-semibold">Evaluation Summary</h3>
    <p>Overall score: <b>{formatted(record.overallScore)} / 10</b> — {scoreBand(record.overallScore)}</p>
    <div className="mt-2 grid gap-3 sm:grid-cols-3">
      <div><b>Strengths</b>{summary.strengths.length ? <ul className="mt-1">{summary.strengths.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="text-sm">No criterion currently has full marks.</p>}</div>
      <div><b>Areas requiring improvement</b>{summary.improvements.length ? <ul className="mt-1">{summary.improvements.slice(0, 4).map((item) => <li key={item.label}>{item.label}</li>)}</ul> : <p className="text-sm">No current gaps.</p>}</div>
      <div><b>Suggestions</b>{summary.suggestions.length ? <ul className="mt-1">{summary.suggestions.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="text-sm">Maintain the documented quality.</p>}</div>
    </div>
    {record.evaluatedAt && <p className="mt-3 text-xs text-slate-500">Last saved: {new Date(record.evaluatedAt).toLocaleString()}</p>}
    {persistenceError && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{persistenceError}</p>}
    <div className="noprint mt-4 flex flex-wrap gap-2">
      <button className="btn" onClick={() => { setValidation({}); save(story.id); }}>Save Evaluation</button>
      <button className="btn" onClick={() => { setValidation({}); reset(story.id); }}>Reset Evaluation</button>
    </div>
  </section>;
}

function currentMetrics(records: Records, dirty: Record<string, boolean>) {
  const scores = Object.values(records);
  const average = scores.reduce((sum, record) => sum + record.overallScore, 0) / (scores.length || 1);
  const ordered = [...stories].sort((a, b) => records[b.id].overallScore - records[a.id].overallScore);
  const reviewed = scores.filter((record) => record.status === "reviewed" && !dirty[record.storyId]).length;
  return { average, ordered, reviewed, pending: scores.length - reviewed };
}

export function EvaluationOverview() {
  const { records, dirty, persistenceError } = useEvaluations();
  const metrics = currentMetrics(records, dirty);
  const chartEpics = epics.map((epic) => {
    const group = stories.filter((story) => story.epic === epic[0]);
    const scores = group.map((story) => records[story.id].overallScore);
    const average = scores.reduce((sum, score) => sum + score, 0) / (scores.length || 1);
    return { id: epic[0], name: `${epic[0]} – ${epic[1]}`, average: Number(average.toFixed(1)) };
  });
  const categoryChart = categoryOrder.map((id) => {
    const average = Object.values(records).reduce((sum, record) => sum + record.categoryTotals[id], 0) / (stories.length || 1);
    return { name: categoryInfo[id].label, average: Number(average.toFixed(1)), max: categoryInfo[id].max };
  });
  const bands = [
    { name: "Needs Improvement (<6)", min: 0, max: 6 },
    { name: "Satisfactory (6–6.9)", min: 6, max: 7 },
    { name: "Good (7–7.9)", min: 7, max: 8 },
    { name: "Very Good (8–8.9)", min: 8, max: 9 },
    { name: "Excellent (9–10)", min: 9, max: 10.1 },
  ].map((band) => ({
    name: band.name,
    stories: Object.values(records).filter((record) => record.overallScore >= band.min && record.overallScore < band.max).length,
  }));
  const needingImprovement = stories.filter((story) => records[story.id].overallScore < 8)
    .sort((a, b) => records[a.id].overallScore - records[b.id].overallScore);
  const [selected, setSelected] = useState([stories[0].id, stories[1].id]);
  const compared = selected.map((id) => stories.find((story) => story.id === id)).filter((story): story is Story => Boolean(story));

  return <><h1>Evaluation Overview</h1>
    <p className="mb-3 text-sm text-slate-500">Scores include AI-suggested evaluations until a team member saves a review. Suggestions are not official marks. Browser-local data is not shared with teammates.</p>
    {persistenceError && <p role="alert" className="box mb-3 text-sm text-rose-700 dark:text-rose-300">{persistenceError}</p>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Metric label="Total User Stories" value={`${stories.length}`}/>
      <Metric label="Evaluated Stories" value={`${metrics.reviewed}`}/>
      <Metric label="Pending Evaluations" value={`${metrics.pending}`}/>
      <Metric label="Average Score" value={`${formatted(metrics.average)} / 10`}/>
      <Metric label="Highest Scoring Story" value={`${metrics.ordered[0].id} – ${formatted(records[metrics.ordered[0].id].overallScore)} / 10`}/>
      <Metric label="Lowest Scoring Story" value={`${metrics.ordered[metrics.ordered.length - 1].id} – ${formatted(records[metrics.ordered[metrics.ordered.length - 1].id].overallScore)} / 10`}/>
    </div>
    <h2>Epic-wise average score</h2><ChartBox><BarChart data={chartEpics} margin={{ left: 0, right: 12, bottom: 8 }}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="id"/><YAxis domain={[0, 10]}/><Tooltip formatter={(value) => [`${formatted(Number(value))} / 10`, "Average"]} labelFormatter={(label) => chartEpics.find((item) => item.id === label)?.name ?? label}/><Bar dataKey="average" fill="#6366f1"/></BarChart></ChartBox>
    <h2>Category-wise performance</h2><div className="mb-2 grid gap-2 sm:grid-cols-3">{categoryChart.map((item) => <Metric key={item.name} label={item.name} value={`${formatted(item.average)} / ${item.max}`}/>)}</div><ChartBox><BarChart data={categoryChart} margin={{ left: 0, right: 12 }}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name" interval={0} angle={-12} textAnchor="end" height={70}/><YAxis/><Tooltip formatter={(value, _name, item) => [`${formatted(Number(value))} / ${item.payload.max}`, "Average"]}/><Bar dataKey="average" fill="#0d9488"/></BarChart></ChartBox>
    <h2>User Story score distribution</h2><ChartBox><BarChart data={bands}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name" interval={0} angle={-12} textAnchor="end" height={70}/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="stories" fill="#6366f1"/></BarChart></ChartBox>
    <h2>Stories requiring improvement (score below 8)</h2>
    {needingImprovement.length ? <div className="grid gap-2">{needingImprovement.map((story) => <Link className="box hover:border-indigo-500" key={story.id} to={`/stories/${story.id}`}><b>{story.id}: {story.title}</b><span className="ml-2">{formatted(records[story.id].overallScore)} / 10</span><p className="text-sm text-slate-500">{createEvaluationSummary(records[story.id]).improvements.slice(0, 2).map((item) => item.label).join("; ")}</p></Link>)}</div> : <p>No stories currently score below 8.</p>}
    <h2>Compare User Stories</h2><p className="text-sm text-slate-500">Select two or more stories (use Ctrl or Command for multiple selection).</p>
    <select className="btn mt-2 w-full" multiple size={7} aria-label="Stories to compare" value={selected} onChange={(event) => setSelected(Array.from(event.target.selectedOptions, (option) => option.value))}>
      {stories.map((story) => <option key={story.id} value={story.id}>{story.id}: {story.title}</option>)}
    </select>
    {compared.length < 2 ? <p className="mt-2 text-sm">Select at least two stories to compare.</p> : <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[620px] border-collapse text-sm">
      <thead><tr className="border-b border-slate-300 dark:border-slate-700"><th className="p-2 text-left">Measure</th>{compared.map((story) => <th className="p-2 text-left" key={story.id}><Link className="underline" to={`/stories/${story.id}`}>{story.id}</Link><div>{story.title}</div></th>)}</tr></thead>
      <tbody>
        <CompareRow label="Total score / 10" values={compared.map((story) => `${formatted(records[story.id].overallScore)} / 10`)}/>
        {categoryOrder.map((id) => <CompareRow key={id} label={`${categoryInfo[id].label} / ${categoryInfo[id].max}`} values={compared.map((story) => `${formatted(records[story.id].categoryTotals[id])} / ${categoryInfo[id].max}`)}/>)}
        <CompareRow label="Improvement areas" values={compared.map((story) => createEvaluationSummary(records[story.id]).improvements.slice(0, 3).map((item) => item.label).join("; ") || "None")}/>
      </tbody>
    </table></div>}
  </>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="box"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 font-semibold tabular-nums">{value}</p></div>;
}

function ChartBox({ children }: { children: ReactElement }) {
  return <div className="box h-72"><ResponsiveContainer>{children}</ResponsiveContainer></div>;
}

function CompareRow({ label, values }: { label: string; values: string[] }) {
  return <tr className="border-b border-slate-200 align-top dark:border-slate-800"><th className="p-2 text-left">{label}</th>{values.map((value, index) => <td className="p-2" key={`${index}-${value}`}>{value}</td>)}</tr>;
}

export function EpicEvaluationSummary({ epicId }: { epicId: string }) {
  const { records, dirty } = useEvaluations();
  const group = stories.filter((story) => story.epic === epicId);
  const scores = group.map((story) => records[story.id]);
  const evaluated = scores.filter((record) => record.status === "reviewed" && !dirty[record.storyId]).length;
  const values = scores.map((record) => record.overallScore);
  const average = values.reduce((sum, value) => sum + value, 0) / (values.length || 1);
  const highest = values.length ? Math.max(...values) : 0;
  const lowest = values.length ? Math.min(...values) : 0;
  return <div className="mt-3 grid gap-1 rounded-md bg-slate-50 p-3 text-sm dark:bg-slate-800">
    <b>Evaluation summary</b>
    <span>Average score: {formatted(average)} / 10</span>
    <span>Highest: {formatted(highest)} / 10 · Lowest: {formatted(lowest)} / 10</span>
    <span>Evaluated: {evaluated} / {group.length} · Pending evaluation: {group.length - evaluated}</span>
  </div>;
}
