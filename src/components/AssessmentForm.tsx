"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  STEPS,
  checkStep,
  isShown,
  type Answers,
  type Field,
} from "@/lib/questions";
import { cmToFtIn, cmToIn, ftInToCm, inToCm, kgToStLb, stLbToKg } from "@/lib/units";

type Units = "metric" | "imperial";
type Slot = "front" | "side" | "back";
type Photos = Partial<Record<Slot, Blob>>;

const SAVE_KEY = "assessment-v1";
const SLOTS: Slot[] = ["front", "side", "back"];

type Saved = { answers: Answers; step: number; units: Units };

function loadSaved(): Saved {
  const fresh: Saved = { answers: {}, step: 0, units: "metric" };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null") as Saved | null;
    if (!s || typeof s !== "object") return fresh;
    return {
      answers: s.answers && typeof s.answers === "object" ? s.answers : {},
      step: Math.min(Math.max(0, Number(s.step) || 0), STEPS.length - 1),
      units: s.units === "imperial" ? "imperial" : "metric",
    };
  } catch {
    return fresh;
  }
}

const AUTOCOMPLETE: Record<string, string> = {
  firstName: "given-name",
  lastName: "family-name",
  email: "email",
  phone: "tel",
};

export default function AssessmentForm() {
  const router = useRouter();
  const [initial] = useState(loadSaved);
  const [answers, setAnswers] = useState<Answers>(initial.answers);
  const [step, setStep] = useState(initial.step);
  const [units, setUnits] = useState<Units>(initial.units);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<Photos>({});
  const [sending, setSending] = useState(false);
  const [serverError, setServerError] = useState("");
  const honeypot = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ answers, step, units }));
  }, [answers, step, units]);

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;
  const hasBodyNumbers = current.fields.some((f) => ["height", "weight", "length"].includes(f.type));
  const healthYes =
    current.id === "health" && current.fields.some((f) => f.type === "yesno" && answers[f.id] === "yes");

  function set(id: string, value: Answers[string]) {
    setAnswers((a) => ({ ...a, [id]: value }));
    setErrors((e) => {
      if (!e[id]) return e;
      const next = { ...e };
      delete next[id];
      return next;
    });
  }

  function goTo(i: number) {
    setStep(i);
    setErrors({});
    setServerError("");
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function showErrors(errs: Record<string, string>) {
    setErrors(errs);
    const first = Object.keys(errs)[0];
    requestAnimationFrame(() =>
      document.getElementById(`f-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  }

  async function next() {
    const errs = checkStep(current, answers);
    if (Object.keys(errs).length) return showErrors(errs);
    if (!isLast) return goTo(step + 1);

    setSending(true);
    setServerError("");
    try {
      const body = new FormData();
      body.set("answers", JSON.stringify(answers));
      body.set("website", honeypot.current?.value ?? "");
      for (const s of SLOTS) if (photos[s]) body.set(`photo_${s}`, photos[s]!, `${s}.jpg`);
      const res = await fetch("/api/submit", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        next?: string;
        message?: string;
        errors?: Record<string, string>;
      };
      if (res.ok && data.ok) {
        localStorage.removeItem(SAVE_KEY);
        sessionStorage.setItem("assessment-name", String(answers.firstName ?? ""));
        router.push(data.next && data.next.startsWith("/plan/") ? data.next : "/thanks");
        return;
      }
      if (data.errors && Object.keys(data.errors).length) {
        const bad = STEPS.findIndex((s) => s.fields.some((f) => data.errors![f.id]));
        if (bad >= 0) {
          goTo(bad);
          setTimeout(() => showErrors(data.errors!), 50);
        }
      }
      setServerError(data.message || "Something went wrong. Please try again.");
    } catch {
      setServerError("No connection. Check your signal and try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div ref={top} className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 scroll-mt-4">
      {/* progress */}
      <div className="sticky top-0 z-10 -mx-5 bg-bg/95 px-5 pb-3 pt-4 backdrop-blur">
        <div className="flex items-center justify-between text-sm text-muted">
          <Link href="/" className="hover:text-ink">
            ✕ Close
          </Link>
          <span>
            Step {step + 1} of {STEPS.length}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      <form
        className="flex flex-1 flex-col"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void next();
        }}
      >
        <h1 className="font-display mt-4 text-4xl">{current.title}</h1>
        {current.intro && <p className="mt-1 text-muted">{current.intro}</p>}

        {hasBodyNumbers && <UnitToggle units={units} onChange={setUnits} />}

        <div className="mt-6 space-y-6">
          {current.fields
            .filter((f) => isShown(f, answers))
            .map((f) => (
              <FieldView
                key={`${f.id}-${units}`}
                field={f}
                value={answers[f.id]}
                error={errors[f.id]}
                units={units}
                onChange={(v) => set(f.id, v)}
              />
            ))}
        </div>

        {current.id === "body" && <PhotoPicker photos={photos} onChange={setPhotos} />}

        {healthYes && (
          <div className="mt-6 rounded-2xl border border-warn/50 bg-warn/10 p-4 text-sm">
            <p className="font-semibold text-warn">Thanks for being honest.</p>
            <p className="mt-1">
              A &ldquo;yes&rdquo; doesn&rsquo;t rule you out. Your coach will ask you to check with your GP before
              you start, so your plan is safe for you.
            </p>
          </div>
        )}

        {current.id === "consent" && (
          <p className="mt-4 text-sm text-muted">
            Read the{" "}
            <Link href="/privacy" target="_blank" className="underline">
              privacy notice
            </Link>
            . You can ask us to delete your answers at any time.
          </p>
        )}

        {/* Honeypot for bots: hidden from people and screen readers. */}
        <input
          ref={honeypot}
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
        />

        {serverError && (
          <p role="alert" className="mt-6 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">
            {serverError}
          </p>
        )}

        <div className="sticky bottom-0 -mx-5 mt-auto flex gap-3 bg-bg/95 px-5 pb-5 pt-6 backdrop-blur">
          {step > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => goTo(step - 1)} disabled={sending}>
              ← Back
            </button>
          )}
          <button type="submit" className="btn flex-1" disabled={sending}>
            {sending ? "Sending…" : isLast ? "Send to my coach" : "Next →"}
          </button>
        </div>
      </form>
    </div>
  );
}

function UnitToggle({ units, onChange }: { units: Units; onChange: (u: Units) => void }) {
  return (
    <div className="mt-4 inline-flex self-start rounded-full border border-line bg-surface p-1 text-sm" role="group" aria-label="Units">
      {(["metric", "imperial"] as const).map((u) => (
        <button
          key={u}
          type="button"
          aria-pressed={units === u}
          onClick={() => onChange(u)}
          className={`rounded-full px-4 py-1.5 ${units === u ? "bg-accent font-semibold text-on-accent" : "text-muted"}`}
        >
          {u === "metric" ? "kg · cm" : "st · ft"}
        </button>
      ))}
    </div>
  );
}

type FieldProps = {
  field: Field;
  value: Answers[string];
  error?: string;
  units: Units;
  onChange: (v: Answers[string]) => void;
};

function FieldView({ field: f, value, error, units, onChange }: FieldProps) {
  const id = `f-${f.id}`;
  const label =
    f.type === "consent" ? null : (
      <label htmlFor={id} className="block font-medium">
        {f.label}
        {!f.required && <span className="ml-1 text-sm font-normal text-muted">(optional)</span>}
      </label>
    );

  let control: React.ReactNode;
  switch (f.type) {
    case "text":
    case "email":
    case "tel":
      control = (
        <input
          id={id}
          className="field"
          type={f.type}
          inputMode={f.type === "tel" ? "tel" : f.type === "email" ? "email" : undefined}
          autoComplete={AUTOCOMPLETE[f.id] ?? "off"}
          placeholder={f.placeholder}
          maxLength={f.maxLength}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
      break;
    case "textarea":
      control = (
        <textarea
          id={id}
          className="field min-h-24"
          placeholder={f.placeholder}
          maxLength={f.maxLength}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
      break;
    case "number":
      control = (
        <NumberBox id={id} value={value} onChange={onChange} suffix={f.suffix} />
      );
      break;
    case "choice":
      control = (
        <div id={id} role="radiogroup" className={`grid gap-2 ${f.options.length > 4 || f.options.some((o) => o.label.length > 16) ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2"}`}>
          {f.options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={value === o.value}
              className="chip"
              onClick={() => onChange(o.value)}
            >
              {o.label}
            </button>
          ))}
        </div>
      );
      break;
    case "multi": {
      const list = Array.isArray(value) ? value : [];
      const toggle = (v: string) => {
        if (list.includes(v)) return onChange(list.filter((x) => x !== v));
        // "Nothing yet" / "No preference" can't sit with other picks.
        if (v === "none") return onChange(["none"]);
        onChange([...list.filter((x) => x !== "none"), v]);
      };
      control = (
        <div id={id} className="flex flex-wrap gap-2">
          {f.options.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={list.includes(o.value)}
              className="chip"
              onClick={() => toggle(o.value)}
            >
              {o.label}
            </button>
          ))}
        </div>
      );
      break;
    }
    case "scale": {
      const nums = Array.from({ length: f.max - f.min + 1 }, (_, i) => f.min + i);
      control = (
        <div id={id}>
          <div role="radiogroup" className="grid grid-cols-5 gap-2">
            {nums.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={value === n}
                className="chip text-center text-lg font-semibold"
                onClick={() => onChange(n)}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-muted">
            <span>{f.minLabel}</span>
            <span>{f.maxLabel}</span>
          </div>
        </div>
      );
      break;
    }
    case "yesno":
      control = (
        <div id={id} role="radiogroup" className="grid grid-cols-2 gap-2">
          {(["no", "yes"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={value === v}
              className="chip text-center font-semibold"
              onClick={() => onChange(v)}
            >
              {v === "yes" ? "Yes" : "No"}
            </button>
          ))}
        </div>
      );
      break;
    case "consent":
      control = (
        <label htmlFor={id} className="flex cursor-pointer gap-3 rounded-xl border border-line bg-surface p-4">
          <input
            id={id}
            type="checkbox"
            className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand-accent)]"
            checked={value === true}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span>
            {f.label}
            {!f.required && <span className="ml-1 text-sm text-muted">(optional)</span>}
          </span>
        </label>
      );
      break;
    case "height":
      control =
        units === "metric" ? (
          <NumberBox id={id} value={value} onChange={onChange} suffix="cm" />
        ) : (
          <PairBox
            id={id}
            value={value}
            onChange={onChange}
            split={(cm) => {
              const { ft, inch } = cmToFtIn(cm);
              return [ft, inch];
            }}
            join={ftInToCm}
            suffixes={["ft", "in"]}
          />
        );
      break;
    case "weight":
      control =
        units === "metric" ? (
          <NumberBox id={id} value={value} onChange={onChange} suffix="kg" />
        ) : (
          <PairBox
            id={id}
            value={value}
            onChange={onChange}
            split={(kg) => {
              const { st, lb } = kgToStLb(kg);
              return [st, lb];
            }}
            join={stLbToKg}
            suffixes={["st", "lb"]}
          />
        );
      break;
    case "length":
      control =
        units === "metric" ? (
          <NumberBox id={id} value={value} onChange={onChange} suffix="cm" />
        ) : (
          <NumberBox
            id={id}
            value={value}
            onChange={onChange}
            suffix="in"
            toShow={cmToIn}
            fromShow={inToCm}
          />
        );
      break;
  }

  return (
    <div className="space-y-2">
      {label}
      {f.help && <p className="-mt-1 text-sm text-muted">{f.help}</p>}
      {control}
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

function parseNum(s: string): number | undefined {
  if (s.trim() === "") return undefined;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

/** One number box. Keeps what the person typed; stores the converted value. */
function NumberBox({
  id,
  value,
  onChange,
  suffix,
  toShow = (n) => n,
  fromShow = (n) => n,
}: {
  id: string;
  value: Answers[string];
  onChange: (v: Answers[string]) => void;
  suffix?: string;
  toShow?: (n: number) => number;
  fromShow?: (n: number) => number;
}) {
  const [text, setText] = useState(typeof value === "number" ? String(toShow(value)) : "");
  return (
    <div className="relative">
      <input
        id={id}
        className="field pr-12"
        inputMode="decimal"
        value={text}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.,]/g, "");
          setText(t);
          const n = parseNum(t);
          onChange(n === undefined ? undefined : Number.isNaN(n) ? NaN : fromShow(n));
        }}
      />
      {suffix && <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted">{suffix}</span>}
    </div>
  );
}

/** Two boxes (ft + in, st + lb) that make one stored number. */
function PairBox({
  id,
  value,
  onChange,
  split,
  join,
  suffixes,
}: {
  id: string;
  value: Answers[string];
  onChange: (v: Answers[string]) => void;
  split: (n: number) => [number, number];
  join: (a: number, b: number) => number;
  suffixes: [string, string];
}) {
  const start = typeof value === "number" ? split(value).map(String) : ["", ""];
  const [a, setA] = useState(start[0]);
  const [b, setB] = useState(start[1]);

  function update(na: string, nb: string) {
    setA(na);
    setB(nb);
    const x = parseNum(na);
    const y = parseNum(nb) ?? 0;
    if (x === undefined && nb.trim() === "") return onChange(undefined);
    if (x === undefined || Number.isNaN(x) || Number.isNaN(y)) return onChange(NaN);
    onChange(join(x, y));
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      {[0, 1].map((i) => (
        <div key={i} className="relative">
          <input
            id={i === 0 ? id : `${id}-2`}
            aria-label={suffixes[i]}
            className="field pr-12"
            inputMode="decimal"
            value={i === 0 ? a : b}
            onChange={(e) => {
              const t = e.target.value.replace(/[^\d.,]/g, "");
              if (i === 0) update(t, b);
              else update(a, t);
            }}
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted">{suffixes[i]}</span>
        </div>
      ))}
    </div>
  );
}

/** Shrinks a phone photo to a small JPEG before upload (fast on mobile data). */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.82),
  );
}

function PhotoPicker({ photos, onChange }: { photos: Photos; onChange: (p: Photos) => void }) {
  const [urls, setUrls] = useState<Partial<Record<Slot, string>>>({});
  const [err, setErr] = useState("");

  useEffect(() => () => Object.values(urls).forEach((u) => u && URL.revokeObjectURL(u)), [urls]);

  async function pick(slot: Slot, file?: File) {
    if (!file) return;
    setErr("");
    try {
      const blob = await shrink(file);
      onChange({ ...photos, [slot]: blob });
      setUrls((u) => ({ ...u, [slot]: URL.createObjectURL(blob) }));
    } catch {
      setErr("That photo couldn't be opened. Try a different one.");
    }
  }

  function clear(slot: Slot) {
    const next = { ...photos };
    delete next[slot];
    onChange(next);
    setUrls((u) => ({ ...u, [slot]: undefined }));
  }

  return (
    <div className="mt-8 space-y-2">
      <p className="font-medium">
        Progress photos <span className="text-sm font-normal text-muted">(optional)</span>
      </p>
      <p className="text-sm text-muted">
        Front, side and back help your coach see where you&rsquo;re starting. Private: only your coach sees them.
      </p>
      <div className="grid grid-cols-3 gap-2">
        {SLOTS.map((slot) => (
          <div key={slot} className="relative aspect-[3/4] overflow-hidden rounded-xl border border-dashed border-line bg-surface">
            {urls[slot] ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urls[slot]} alt={`${slot} photo`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => clear(slot)}
                  className="absolute right-1 top-1 rounded-full bg-black/70 px-2 py-0.5 text-xs"
                  aria-label={`Remove ${slot} photo`}
                >
                  ✕
                </button>
              </>
            ) : (
              <label className="flex h-full cursor-pointer flex-col items-center justify-center gap-1 text-sm text-muted">
                <span className="text-2xl">＋</span>
                <span className="capitalize">{slot}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => void pick(slot, e.target.files?.[0])}
                />
              </label>
            )}
          </div>
        ))}
      </div>
      {err && <p className="text-sm text-red-400">{err}</p>}
      {Object.keys(photos).length > 0 && (
        <p className="text-xs text-muted">Photos aren&rsquo;t saved if you close this page. Add them again before sending.</p>
      )}
    </div>
  );
}
