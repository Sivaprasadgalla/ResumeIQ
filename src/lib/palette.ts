export const palettes = ["neutral", "botanical", "warm", "lavender"] as const;
export const paletteKey = "resumeiq-palette";
export function paletteValue(value: string | null) {
  return palettes.find((item) => item === value) ?? "neutral";
}
export const paletteScript = `try{const p=localStorage.getItem("${paletteKey}");if(${JSON.stringify(palettes)}.includes(p))document.documentElement.dataset.palette=p}catch{}`;
