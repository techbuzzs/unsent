export const themes = {
  "paper-light": "Paper Light",
  "terminal-dark": "Terminal Dark",
  "tactile-pop": "Tactile Pop",
  "editorial-warm": "Editorial Warm",
  "midnight-indigo": "Midnight Indigo",
} as const;

export type Theme = keyof typeof themes;

export const APP_CONFIG = {
  APP_ID: "93",
  APP_SLUG: "unsent",
  APP_NAME: "Unsent Letters & Release Pad",
  APP_SHORT_NAME: "Unsent",
  APP_TAGLINE: "A serene, 100% offline space to write unsent letters, seal them in an encrypted local vault, or burn them away.",
  CATEGORY: "lifestyle",
  DEFAULT_THEME: "editorial-warm" as Theme,
};
