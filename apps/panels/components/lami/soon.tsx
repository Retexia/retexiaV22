import { Check } from "lucide-react";
import { Say } from "./face";

/** For what waits on Meta's approval. Says so, and shows no invented messages or numbers. */
export function Soon({ say, sub, tag, points, empty }: { say: string; sub: string; tag: string; points: string[]; empty: string }) {
  return (
    <div className="grid max-w-[720px] gap-5">
      <Say title={say} mood="think">{sub}</Say>
      <div className="l-card grid gap-5">
        <p className="l-tag w-fit">{tag}</p>
        <ul className="grid gap-3 text-[18px]">
          {points.map((p) => <li key={p} className="flex items-start gap-3"><Check size={24} className="mt-0.5 flex-none text-[var(--l-blue)]" strokeWidth={3} aria-hidden />{p}</li>)}
        </ul>
      </div>
      <p className="l-note text-center">{empty}</p>
    </div>
  );
}
