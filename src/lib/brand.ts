// Everything the coach will want to rebrand lives here.
// Change the name, tagline and colours, and the whole site follows.
// The colours are read in globals.css through CSS variables set in layout.tsx.

export const brand = {
  name: "PEAKFORM",
  coachName: "Coach",
  tagline: "Online coaching built around you.",
  promise: ["Personal plan", "Video workouts", "Real coaching"],
  replyTime: "within 24 hours",
  instagram: "", // e.g. "peakform.coach" (no @)
  colors: {
    bg: "#0e0f11",
    surface: "#17191d",
    line: "#2a2d33",
    text: "#f3f4f6",
    muted: "#9aa0a8",
    accent: "#c6ff3d", // energetic lime
    accentText: "#0e0f11",
    warn: "#ffb547",
  },
  // Monthly packages shown after the assessment. PLACEHOLDER prices: set the coach's real ones.
  // `for` = the assessment's "What are you looking for?" answers this package suits best.
  packages: [
    {
      id: "plan",
      name: "Plan",
      price: 39,
      blurb: "Your own plan, updated monthly.",
      features: ["Personal training plan", "Video demo for every exercise", "Calorie & protein targets", "Monthly plan update"],
      for: ["plan"],
    },
    {
      id: "coached",
      name: "Coached",
      price: 89,
      blurb: "The plan plus a coach in your corner every week.",
      features: ["Everything in Plan", "Weekly check-in & adjustments", "Form checks on your videos", "Chat with your coach"],
      for: ["checkins", "unsure"],
    },
    {
      id: "elite",
      name: "Elite",
      price: 179,
      blurb: "Full coaching with live sessions.",
      features: ["Everything in Coached", "2 live sessions a month", "Priority replies", "Nutrition deep-dive"],
      for: ["live"],
    },
  ],
  // Shown in the privacy notice. Fill in before going live.
  legal: {
    controller: "PEAKFORM Coaching (sole trader)",
    contactEmail: "hello@example.com",
  },
} as const;
