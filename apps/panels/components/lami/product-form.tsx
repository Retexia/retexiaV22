"use client";

import { Camera } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { addProduct } from "@/app/lami/actions";
import { shrink } from "@/lib/lami/shrink";
import { problemText } from "@/lib/lami/text";
import { useText } from "./lang";

/** One product: real photo, name, price, true facts. */
export function ProductForm({ onDone, button, words }: { onDone: (id: string) => void; button?: string; words?: { name?: string; price?: string; hint?: string } }) {
  const t = useText();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, begin] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!file) return setProblem(t.product.photoFirst);
    const data = new FormData(e.currentTarget);
    setProblem("");
    begin(async () => {
      try {
        data.set("file", await shrink(file));
        const r = await addProduct(data);
        if (!r.ok) return setProblem(problemText(t, r.problem));
        form.current?.reset();
        setFile(null);
        setPreview("");
        onDone(r.id);
      } catch {
        setProblem(t.common.offline);
      }
    });
  };

  return (
    <form ref={form} onSubmit={submit} className="grid gap-5 md:grid-cols-[240px_1fr] md:gap-7">
      <label className="l-pic grid cursor-pointer place-items-center text-center max-md:mx-auto max-md:w-[210px]" style={{ aspectRatio: "1", height: "fit-content" }}>
        <input
          className="l-hide" type="file" accept="image/jpeg,image/png,image/webp" aria-label={t.product.photoPick}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return setProblem(t.problem.photo);
            setProblem("");
            setFile(f);
            setPreview(URL.createObjectURL(f));
          }}
        />
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- the photo just chosen
          <img src={preview} alt="" />
        ) : (
          <span className="grid justify-items-center gap-3 p-5 font-semibold"><Camera size={40} color="var(--l-blue)" aria-hidden />{t.product.photoPick}</span>
        )}
      </label>
      <div className="grid gap-4">
        <label className="l-field"><span>{words?.name ?? t.product.name}</span><input className="l-input" name="name" maxLength={80} required /></label>
        <label className="l-field"><span>{words?.price ?? t.product.price}</span><input className="l-input" name="price" inputMode="decimal" maxLength={20} placeholder="1,650" /></label>
        <label className="l-field"><span>{t.product.facts}</span><textarea className="l-input" name="facts" maxLength={400} placeholder={words?.hint ?? t.product.factsHint} /><small>{t.product.factsNote}</small></label>
        {problem ? <p className="l-problem" role="alert">{problem}</p> : null}
        <button className="l-main" disabled={busy}>{busy ? t.make.sending : (button ?? t.product.save)}</button>
      </div>
    </form>
  );
}
