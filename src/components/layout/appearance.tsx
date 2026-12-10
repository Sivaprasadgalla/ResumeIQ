"use client";
import { ThemeProvider, useTheme } from "next-themes";
import { Check, Monitor, Sun, Moon, SlidersHorizontal } from "lucide-react";
import { useCallback, useSyncExternalStore, type ReactNode } from "react";
import {
  Dropdown,
  MenuIndicator,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
} from "@/components/ui/menus";
import { palettes, paletteKey as key, paletteValue } from "@/lib/palette";
function applyPalette(value: string) {
  document.documentElement.dataset.palette = paletteValue(value);
}
export function resetPalette() {
  applyPalette("neutral");
  try {
    localStorage.removeItem(key);
  } catch {}
  window.dispatchEvent(new Event(key));
}
function sync(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) {
      applyPalette(event.newValue ?? "neutral");
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(key, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(key, listener);
  };
}
function snapshot() {
  return paletteValue(document.documentElement.dataset.palette ?? null);
}

export function AppearanceProvider({
  children,
  nonce,
}: {
  children: ReactNode;
  nonce?: string;
}) {
  return (
    <ThemeProvider
      nonce={nonce}
      attribute="class"
      defaultTheme="system"
      enableSystem
      storageKey="resumeiq-appearance"
    >
      {children}
    </ThemeProvider>
  );
}
export function Appearance() {
  const { theme, setTheme } = useTheme();
  const palette = useSyncExternalStore(
    sync,
    snapshot,
    () => "neutral" as const,
  );
  const selectPalette = useCallback((value: string) => {
    applyPalette(value);
    try {
      localStorage.setItem(key, value);
    } catch {}
    window.dispatchEvent(new Event(key));
  }, []);
  return (
    <Dropdown
      label="Appearance"
      trigger={
        <button className="appearance" aria-label="Appearance preferences">
          <SlidersHorizontal size={16} />
          <span>Appearance</span>
        </button>
      }
    >
      <MenuLabel className="menu-label">Appearance</MenuLabel>
      <MenuRadioGroup value={theme} onValueChange={setTheme}>
        {(
          [
            [Sun, "light"],
            [Moon, "dark"],
            [Monitor, "system"],
          ] as const
        ).map(([Icon, mode]) => (
          <MenuRadioItem className="menu-item" key={mode} value={mode}>
            <Icon size={16} />
            {mode}
            <MenuIndicator>
              <Check size={15} />
            </MenuIndicator>
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
      <MenuLabel className="menu-label divided">Colour palette</MenuLabel>
      <MenuRadioGroup value={palette} onValueChange={selectPalette}>
        {palettes.map((p) => (
          <MenuRadioItem className="menu-item" value={p} key={p}>
            <span className="palette-dot" data-palette={p} />
            {p}
            <MenuIndicator>
              <Check size={15} />
            </MenuIndicator>
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </Dropdown>
  );
}
