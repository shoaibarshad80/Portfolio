/* Primary + gradient hues per journey milestone — shared by TimelineItem
   (badges, year gradient, card tint) and Journey (nodes, connectors).
   Separate file: react-refresh/only-export-components forbids non-component
   exports alongside components. */

export const TAG_COLORS = {
  Education: "#22c55e",
  Desktop: "#10b981",
  "Full-Stack": "#22c55e",
  Internship: "#f59e0b",
  "Client Work": "#2dd4bf",
  Next: "#10b981",
};

export const TAG_GRADIENTS = {
  Education: ["#22c55e", "#10b981"],
  Desktop: ["#10b981", "#2dd4bf"],
  "Full-Stack": ["#22c55e", "#2dd4bf"],
  Internship: ["#f59e0b", "#f97316"],
  "Client Work": ["#2dd4bf", "#10b981"],
  Next: ["#10b981", "#ec4899"],
};
