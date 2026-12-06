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
  // Shown in the privacy notice. Fill in before going live.
  legal: {
    controller: "PEAKFORM Coaching (sole trader)",
    contactEmail: "hello@example.com",
  },
} as const;
