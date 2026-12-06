"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import { createCounter, summaryText, type FormExercise, type FormSummary } from "@/lib/reps";
import { saveFormCheck } from "@/app/app/actions";

// Camera form check. The pose model runs on the phone itself: the video is
// never uploaded, only the counts are sent to the coach.

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm";
const MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

const SETUP: Record<FormExercise, { name: string; tip: string }> = {
  squat: { name: "Squats", tip: "Prop your phone up about 2 metres away, facing you. Your whole body, head to feet, should be on screen." },
  pushup: { name: "Push-ups", tip: "Put your phone on the floor beside you, side-on, about 2 metres away, so it sees you from the side." },
};

let landmarker: Promise<PoseLandmarker> | null = null;
function getLandmarker() {
  landmarker ??= FilesetResolver.forVisionTasks(WASM).then((files) =>
    PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate: "GPU" },
      runningMode: "VIDEO",
      numPoses: 1,
    }),
  );
  landmarker.catch(() => (landmarker = null));
  return landmarker;
}

type Phase = "pick" | "loading" | "live" | "done" | "sent";

export default function FormCheck() {
  const [ex, setEx] = useState<FormExercise>("squat");
  const [phase, setPhase] = useState<Phase>("pick");
  const [reps, setReps] = useState(0);
  const [good, setGood] = useState(0);
  const [cue, setCue] = useState("");
  const [err, setErr] = useState("");
  const [voice, setVoice] = useState(true);
  const [summary, setSummary] = useState<FormSummary | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stopRef = useRef<() => FormSummary | undefined>(() => undefined);
  const voiceRef = useRef(voice);
  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);
  useEffect(() => () => void stopRef.current(), []);

  const say = (text: string) => {
    if (!voiceRef.current || !("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  async function start() {
    setErr("");
    setPhase("loading");
    setReps(0);
    setGood(0);
    setCue("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    } catch {
      setErr("Camera blocked. Allow camera access for this site, then try again.");
      setPhase("pick");
      return;
    }
    let pose: PoseLandmarker;
    try {
      pose = await getLandmarker();
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      setErr("Couldn't load the form checker. Check your internet and try again.");
      setPhase("pick");
      return;
    }
    const v = video.current!;
    v.srcObject = stream;
    await v.play();
    setPhase("live");
    say(`Ready. Start your ${SETUP[ex].name.toLowerCase()}.`);

    const counter = createCounter(ex);
    const began = performance.now();
    let raf = 0;
    let last = -1;
    let lastCue = 0;
    const ctx = canvas.current!.getContext("2d")!;

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (v.readyState < 2 || v.currentTime === last) return;
      last = v.currentTime;
      const c = canvas.current!;
      if (c.width !== v.videoWidth) {
        c.width = v.videoWidth;
        c.height = v.videoHeight;
      }
      const now = performance.now();
      const res = pose.detectForVideo(v, now);
      const lm = res.landmarks?.[0];
      ctx.clearRect(0, 0, c.width, c.height);
      if (!lm) {
        if (now - lastCue > 4000) {
          setCue("I can't see you yet: step into the frame");
          lastCue = now;
        }
        return;
      }
      ctx.strokeStyle = "#c6ff3d";
      ctx.lineWidth = 4;
      for (const { start: a, end: b } of PoseLandmarker.POSE_CONNECTIONS) {
        if ((lm[a].visibility ?? 1) < 0.5 || (lm[b].visibility ?? 1) < 0.5) continue;
        ctx.beginPath();
        ctx.moveTo(lm[a].x * c.width, lm[a].y * c.height);
        ctx.lineTo(lm[b].x * c.width, lm[b].y * c.height);
        ctx.stroke();
      }
      const step = counter.push(lm);
      if (step.rep) {
        const s = counter.summary(0);
        setReps(s.reps);
        setGood(s.good);
        setCue(step.cue ?? "");
        say(step.rep.good ? String(s.reps) : `${s.reps}. ${step.cue}`);
        lastCue = now;
      } else if (step.cue && now - lastCue > 4000) {
        setCue(step.cue);
        lastCue = now;
      }
    };
    raf = requestAnimationFrame(loop);

    stopRef.current = () => {
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((t) => t.stop());
      stopRef.current = () => undefined;
      return counter.summary((performance.now() - began) / 1000);
    };
  }

  function stop() {
    const s = stopRef.current();
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    setSummary(s ?? null);
    setPhase("done");
  }

  async function send() {
    if (!summary) return;
    const r = await saveFormCheck(summary);
    if (r.ok) setPhase("sent");
    else setErr("No reps to send. Try again.");
  }

  return (
    <main className="mx-auto w-full max-w-xl space-y-4 px-4">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">Form check</p>
        <h1 className="font-display text-4xl">Camera coach</h1>
        <p className="text-sm text-muted">Counts your reps and flags your form, live. The video stays on your phone.</p>
      </header>

      {phase === "pick" && (
        <>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Exercise">
            {(Object.keys(SETUP) as FormExercise[]).map((k) => (
              <button
                key={k}
                role="radio"
                aria-checked={ex === k}
                onClick={() => setEx(k)}
                className={`rounded-2xl border p-4 text-left ${ex === k ? "border-accent bg-accent/10" : "border-line bg-surface"}`}
              >
                <span className="text-2xl">{k === "squat" ? "🏋️" : "💪"}</span>
                <span className="mt-1 block font-semibold">{SETUP[k].name}</span>
              </button>
            ))}
          </div>
          <p className="rounded-2xl border border-line bg-surface p-4 text-sm">📱 {SETUP[ex].tip}</p>
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} /> Say the count and cues out loud
          </label>
          {err && <p role="alert" className="text-sm text-warn">{err}</p>}
          <button onClick={start} className="btn w-full text-lg">Start camera</button>
        </>
      )}

      <div className={phase === "loading" || phase === "live" ? "relative overflow-hidden rounded-3xl border border-line bg-black" : "hidden"}>
        <video ref={video} playsInline muted className="block w-full -scale-x-100" />
        <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100" />
        {phase === "loading" && <p className="absolute inset-0 flex items-center justify-center bg-black/60 text-white">Loading the form checker…</p>}
        {phase === "live" && (
          <>
            <div className="absolute left-3 top-3 rounded-2xl bg-black/70 px-4 py-2 text-white">
              <p className="font-display text-5xl leading-none text-accent" aria-live="polite">{reps}</p>
              <p className="text-xs">reps · {good} clean</p>
            </div>
            {cue && <p className="absolute inset-x-3 bottom-3 rounded-xl bg-black/75 p-3 text-center font-semibold text-white" aria-live="polite">{cue}</p>}
          </>
        )}
      </div>
      {phase === "live" && <button onClick={stop} className="btn w-full text-lg">Stop</button>}

      {(phase === "done" || phase === "sent") && summary && (
        <section className="rounded-3xl border border-accent/60 bg-surface p-5">
          <p className="font-display text-5xl text-accent">{summary.reps}</p>
          <p className="text-muted">reps · {summary.good} clean</p>
          <p className="mt-3 text-sm">{summaryText(summary).replace(/^📹 Form check · /, "")}</p>
          {err && <p role="alert" className="mt-2 text-sm text-warn">{err}</p>}
          {phase === "done" ? (
            <div className="mt-4 flex gap-2">
              {summary.reps > 0 && <button onClick={send} className="btn flex-1">Send to my coach</button>}
              <button onClick={() => setPhase("pick")} className="btn btn-ghost flex-1">Go again</button>
            </div>
          ) : (
            <>
              <p className="mt-4 font-semibold">Sent to your coach ✓</p>
              <div className="mt-3 flex gap-2">
                <Link href="/app" className="btn flex-1">Back to today</Link>
                <button onClick={() => setPhase("pick")} className="btn btn-ghost flex-1">Go again</button>
              </div>
            </>
          )}
        </section>
      )}
    </main>
  );
}
