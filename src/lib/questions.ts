// The whole self-assessment, as data. The form (client) and the API (server)
// both read this file, so a question added here is shown, validated and saved.
//
// Body numbers are always stored in metric (cm, kg); the form converts.

export type Option = { value: string; label: string };
type ShowIf = { field: string; in: string[] };

type Base = {
  id: string;
  label: string;
  help?: string;
  required?: boolean;
  showIf?: ShowIf;
};

export type Field =
  | (Base & { type: "text" | "email" | "tel"; placeholder?: string; maxLength?: number })
  | (Base & { type: "textarea"; placeholder?: string; maxLength?: number })
  | (Base & { type: "number"; min: number; max: number; suffix?: string })
  | (Base & { type: "choice"; options: Option[] })
  | (Base & { type: "multi"; options: Option[] })
  | (Base & { type: "scale"; min: number; max: number; minLabel: string; maxLabel: string })
  | (Base & { type: "height" | "weight" | "length" })
  | (Base & { type: "yesno"; flag?: boolean })
  | (Base & { type: "consent" });

export type Step = { id: string; title: string; intro?: string; fields: Field[] };

export type Answers = Record<string, string | number | boolean | string[] | undefined>;

const opts = (...pairs: [string, string][]): Option[] =>
  pairs.map(([value, label]) => ({ value, label }));

export const RANGES = {
  height: { min: 100, max: 250 }, // cm
  weight: { min: 30, max: 300 }, // kg
  length: { min: 30, max: 250 }, // cm (waist, hips, chest)
} as const;

// PAR-Q+ (2023) general health questions, official wording.
// © PAR-Q+ Collaboration. Free to use; keep the wording unchanged.
const PARQ: [string, string, boolean][] = [
  ["parq1", "Has your doctor ever said that you have a heart condition OR high blood pressure?", false],
  ["parq2", "Do you feel pain in your chest at rest, during your daily activities of living, OR when you do physical activity?", false],
  ["parq3", "Do you lose balance because of dizziness OR have you lost consciousness in the last 12 months? Please answer NO if your dizziness was associated with over-breathing (including during vigorous exercise).", false],
  ["parq4", "Have you ever been diagnosed with another chronic medical condition (other than heart disease or high blood pressure)?", true],
  ["parq5", "Are you currently taking prescribed medications for a chronic medical condition?", true],
  ["parq6", "Do you currently have (or have had within the past 12 months) a bone, joint, or soft tissue (muscle, ligament, or tendon) problem that could be made worse by becoming more physically active? Please answer NO if you had a problem in the past, but it does not limit your current ability to be physically active.", true],
  ["parq7", "Has your doctor ever said that you should only do medically supervised physical activity?", false],
];

const parqFields: Field[] = PARQ.flatMap(([id, label, detail]): Field[] => {
  const q: Field = { id, label, type: "yesno", required: true, flag: true };
  if (!detail) return [q];
  return [
    q,
    {
      id: `${id}Detail`,
      type: "textarea",
      label: id === "parq5" ? "Please list the condition(s) and medications" : "Please list the condition(s)",
      required: true,
      maxLength: 600,
      showIf: { field: id, in: ["yes"] },
    },
  ];
});

export const STEPS: Step[] = [
  {
    id: "about",
    title: "About you",
    intro: "So your coach knows who they're talking to.",
    fields: [
      { id: "firstName", type: "text", label: "First name", required: true, maxLength: 60 },
      { id: "lastName", type: "text", label: "Last name", required: true, maxLength: 60 },
      { id: "email", type: "email", label: "Email", required: true, maxLength: 120, placeholder: "you@email.com" },
      { id: "phone", type: "tel", label: "WhatsApp / mobile", required: true, maxLength: 25, placeholder: "07…" },
      { id: "age", type: "number", label: "Age", required: true, min: 16, max: 90, help: "You need to be 16 or over." },
      {
        id: "gender", type: "choice", label: "Gender", required: true,
        options: opts(["female", "Female"], ["male", "Male"], ["other", "Other"], ["na", "Prefer not to say"]),
      },
      { id: "instagram", type: "text", label: "Instagram handle", maxLength: 40, placeholder: "@yourname" },
    ],
  },
  {
    id: "goal",
    title: "Your goal",
    intro: "What do you want to change?",
    fields: [
      {
        id: "goal", type: "choice", label: "Main goal", required: true,
        options: opts(
          ["lose_fat", "Lose fat"],
          ["build_muscle", "Build muscle"],
          ["tone", "Tone up & get fit"],
          ["strength", "Get stronger"],
          ["performance", "Sport performance"],
          ["health", "Health & energy"],
          ["other", "Something else"],
        ),
      },
      { id: "goalOther", type: "text", label: "Tell us your goal", required: true, maxLength: 120, showIf: { field: "goal", in: ["other"] } },
      { id: "targetWeight", type: "weight", label: "Target weight (if you have one)" },
      {
        id: "timeframe", type: "choice", label: "When would you like to get there?", required: true,
        options: opts(["8w", "In 8 weeks"], ["3m", "3 months"], ["6m", "6 months"], ["12m", "A year"], ["none", "No deadline"]),
      },
      { id: "why", type: "textarea", label: "Why now?", help: "What would reaching this goal change for you?", maxLength: 600 },
    ],
  },
  {
    id: "body",
    title: "Your body",
    intro: "Your starting point. Only your coach sees this.",
    fields: [
      { id: "height", type: "height", label: "Height", required: true },
      { id: "weight", type: "weight", label: "Current weight", required: true },
      { id: "waist", type: "length", label: "Waist", help: "Measure around your belly button." },
      { id: "hips", type: "length", label: "Hips", help: "Widest point." },
      { id: "chest", type: "length", label: "Chest" },
    ],
  },
  {
    id: "training",
    title: "Training",
    intro: "So the plan fits your life.",
    fields: [
      {
        id: "level", type: "choice", label: "Experience", required: true,
        options: opts(
          ["beginner", "Beginner: new or coming back"],
          ["some", "Some: train on and off"],
          ["regular", "Regular: train most weeks"],
          ["advanced", "Advanced: years of training"],
        ),
      },
      {
        id: "days", type: "choice", label: "Days per week you can train", required: true,
        options: opts(["2", "1–2"], ["3", "3"], ["4", "4"], ["5", "5"], ["6", "6+"]),
      },
      {
        id: "sessionLength", type: "choice", label: "Time per session", required: true,
        options: opts(["30", "30 min"], ["45", "45 min"], ["60", "1 hour"], ["90", "90 min+"]),
      },
      {
        id: "place", type: "choice", label: "Where will you train?", required: true,
        options: opts(["gym", "Gym"], ["home", "Home"], ["both", "Both"], ["outdoors", "Outdoors"]),
      },
      {
        id: "equipment", type: "multi", label: "What equipment do you have?",
        showIf: { field: "place", in: ["home", "both", "outdoors"] },
        options: opts(
          ["none", "Nothing yet"],
          ["dumbbells", "Dumbbells"],
          ["kettlebells", "Kettlebells"],
          ["bands", "Resistance bands"],
          ["barbell", "Barbell & rack"],
          ["bench", "Bench"],
          ["pullup", "Pull-up bar"],
          ["cardio", "Bike / treadmill / rower"],
        ),
      },
      {
        id: "likes", type: "multi", label: "What do you enjoy?",
        options: opts(
          ["weights", "Weights"], ["hiit", "HIIT"], ["running", "Running"], ["classes", "Classes"],
          ["mobility", "Yoga / mobility"], ["sport", "Sport"], ["walking", "Walking"],
        ),
      },
    ],
  },
  {
    id: "lifestyle",
    title: "Lifestyle",
    intro: "Training is one hour. These are the other 23.",
    fields: [
      {
        id: "job", type: "choice", label: "Your day job is mostly…", required: true,
        options: opts(["desk", "Sitting at a desk"], ["mixed", "A mix"], ["feet", "On my feet"], ["physical", "Physical work"]),
      },
      {
        id: "sleep", type: "choice", label: "Sleep per night", required: true,
        options: opts(["lt5", "Under 5 h"], ["5-6", "5–6 h"], ["7-8", "7–8 h"], ["9", "9 h+"]),
      },
      { id: "stress", type: "scale", label: "Stress level", required: true, min: 1, max: 5, minLabel: "Chilled", maxLabel: "Very high" },
      {
        id: "steps", type: "choice", label: "Daily steps", required: true,
        options: opts(["lt5k", "Under 5,000"], ["5-8k", "5–8,000"], ["8-12k", "8–12,000"], ["12k", "12,000+"], ["unknown", "Not sure"]),
      },
      {
        id: "eating", type: "choice", label: "How do you eat now?", required: true,
        options: opts(
          ["home", "Mostly home-cooked"],
          ["mix", "Mix of home & takeaway"],
          ["takeaway", "Mostly takeaway / on the go"],
          ["irregular", "Irregular, skip meals"],
        ),
      },
      {
        id: "diet", type: "multi", label: "Diet preferences",
        options: opts(
          ["none", "No preference"], ["vegetarian", "Vegetarian"], ["vegan", "Vegan"], ["pescatarian", "Pescatarian"],
          ["halal", "Halal"], ["gluten_free", "Gluten-free"], ["dairy_free", "Dairy-free"],
        ),
      },
      { id: "allergies", type: "textarea", label: "Food allergies or foods you won't eat", maxLength: 400 },
    ],
  },
  {
    id: "health",
    title: "Health check",
    intro: "The standard pre-exercise questions (PAR-Q+). Answer honestly: a 'yes' doesn't stop you, it just means we check with your GP first.",
    fields: [
      ...parqFields,
      {
        id: "pregnant", type: "choice", label: "Are you pregnant, or have you given birth in the last 6 months?", required: true,
        options: opts(["no", "No"], ["yes", "Yes"], ["na", "Not applicable"]),
      },
      { id: "injuries", type: "textarea", label: "Any injuries, pain or surgery your coach should know about?", maxLength: 600 },
    ],
  },
  {
    id: "coaching",
    title: "Coaching",
    intro: "Last bit: what kind of help suits you?",
    fields: [
      {
        id: "want", type: "choice", label: "What are you looking for?", required: true,
        options: opts(
          ["plan", "A plan I follow on my own"],
          ["checkins", "Plan + weekly check-ins"],
          ["live", "Plan + check-ins + live sessions"],
          ["unsure", "Not sure yet, advise me"],
        ),
      },
      {
        id: "budget", type: "choice", label: "Monthly budget", required: true,
        options: opts(["lt50", "Under £50"], ["50-100", "£50–£100"], ["100-200", "£100–£200"], ["200", "£200+"], ["discuss", "Let's talk"]),
      },
      {
        id: "contact", type: "choice", label: "Best way to reach you", required: true,
        options: opts(["whatsapp", "WhatsApp"], ["email", "Email"], ["instagram", "Instagram DM"], ["call", "Phone call"]),
      },
      {
        id: "heard", type: "choice", label: "How did you find us?",
        options: opts(["instagram", "Instagram"], ["tiktok", "TikTok"], ["friend", "A friend"], ["google", "Google"], ["other", "Other"]),
      },
      { id: "anythingElse", type: "textarea", label: "Anything else?", maxLength: 800 },
    ],
  },
  {
    id: "consent",
    title: "Almost done",
    intro: "Your answers include health information, so UK law needs your clear OK before we keep them.",
    fields: [
      {
        id: "consentHealth", type: "consent", required: true,
        label: "I agree that my coach may store and use my health and body information to assess and coach me.",
      },
      {
        id: "consentPrivacy", type: "consent", required: true,
        label: "I've read the privacy notice and I'm 16 or over.",
      },
      {
        id: "consentMarketing", type: "consent",
        label: "Send me tips and offers by email (optional, unsubscribe any time).",
      },
    ],
  },
];

export const ALL_FIELDS: Field[] = STEPS.flatMap((s) => s.fields);

export function isShown(field: Field, a: Answers): boolean {
  if (!field.showIf) return true;
  const v = a[field.showIf.field];
  if (Array.isArray(v)) return v.some((x) => field.showIf!.in.includes(x));
  return typeof v === "string" && field.showIf.in.includes(v);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function rangeFor(f: Field): { min: number; max: number } | null {
  if (f.type === "number" || f.type === "scale") return { min: f.min, max: f.max };
  if (f.type === "height" || f.type === "weight" || f.type === "length") return RANGES[f.type];
  return null;
}

/** Checks one field. Returns an error message, or null when it is fine. */
export function checkField(f: Field, a: Answers): string | null {
  if (!isShown(f, a)) return null;
  const v = a[f.id];
  const empty =
    v === undefined || v === null || v === "" || v === false || (Array.isArray(v) && v.length === 0);
  if (empty) return f.required ? (f.type === "consent" ? "Please tick to continue" : "Required") : null;

  switch (f.type) {
    case "text":
    case "tel":
    case "textarea":
    case "email": {
      if (typeof v !== "string") return "Invalid";
      if (f.maxLength && v.length > f.maxLength) return `Max ${f.maxLength} characters`;
      if (f.type === "email" && !EMAIL_RE.test(v)) return "Check your email address";
      if (f.type === "tel" && v.replace(/\D/g, "").length < 7) return "Check your number";
      return null;
    }
    case "number":
    case "scale":
    case "height":
    case "weight":
    case "length": {
      const r = rangeFor(f)!;
      if (typeof v !== "number" || !Number.isFinite(v)) return "Enter a number";
      if (v < r.min || v > r.max) return "That doesn't look right";
      return null;
    }
    case "choice":
      return typeof v === "string" && f.options.some((o) => o.value === v) ? null : "Pick one";
    case "yesno":
      return v === "yes" || v === "no" ? null : "Pick one";
    case "multi":
      return Array.isArray(v) && v.every((x) => f.options.some((o) => o.value === x)) ? null : "Invalid";
    case "consent":
      return v === true ? null : "Please tick to continue";
  }
}

export function checkStep(step: Step, a: Answers): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of step.fields) {
    const e = checkField(f, a);
    if (e) errors[f.id] = e;
  }
  return errors;
}

/**
 * Server-side clean-up: keeps only known, shown fields with the right types,
 * trims text, and reports any error. Never trust what the browser sent.
 */
export function cleanAnswers(raw: unknown): { answers: Answers; errors: Record<string, string> } {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const answers: Answers = {};
  for (const f of ALL_FIELDS) {
    const v = src[f.id];
    if (typeof v === "string") answers[f.id] = v.trim().slice(0, 2000);
    else if (typeof v === "number" && Number.isFinite(v)) answers[f.id] = Math.round(v * 10) / 10;
    else if (typeof v === "boolean") answers[f.id] = v;
    else if (Array.isArray(v)) answers[f.id] = v.filter((x): x is string => typeof x === "string").slice(0, 20);
  }
  // Drop answers to questions the person never saw (e.g. detail boxes after a "no").
  for (const f of ALL_FIELDS) if (!isShown(f, answers)) delete answers[f.id];

  const errors: Record<string, string> = {};
  for (const f of ALL_FIELDS) {
    const e = checkField(f, answers);
    if (e) errors[f.id] = e;
  }
  return { answers, errors };
}

/** True when any health answer means "check with a GP before training". */
export function healthFlag(a: Answers): boolean {
  return ALL_FIELDS.some((f) => f.type === "yesno" && f.flag && a[f.id] === "yes") || a.pregnant === "yes";
}

export function labelFor(f: Field, value: Answers[string]): string {
  if (value === undefined || value === "") return "—";
  if (f.type === "choice") return f.options.find((o) => o.value === value)?.label ?? String(value);
  if (f.type === "multi" && Array.isArray(value))
    return value.map((v) => f.options.find((o) => o.value === v)?.label ?? v).join(", ") || "—";
  if (f.type === "yesno") return value === "yes" ? "YES" : "No";
  if (f.type === "consent") return value ? "Yes" : "No";
  return String(value);
}
