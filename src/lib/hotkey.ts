export const DEFAULT_SUMMON_HOTKEY = "Alt+Shift+T";

const modifierKeys = new Set(["Control", "Alt", "Shift", "Meta"]);

const namedKeys: Record<string, string> = {
  Space: "Space",
  Enter: "Enter",
  Tab: "Tab",
  Backspace: "Backspace",
  Delete: "Delete",
  Insert: "Insert",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
};

export function isModifierKey(key: string) {
  return modifierKeys.has(key);
}

function keyFromKeyboardEvent(event: KeyboardEvent): string | null {
  const { code } = event;

  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) return code;
  if (code in namedKeys) return namedKeys[code];
  return null;
}

/** Turns a browser keydown event into a Tauri-style accelerator. */
export function hotkeyFromKeyboardEvent(event: KeyboardEvent): string | null {
  const modifiers: string[] = [];
  if (event.ctrlKey) modifiers.push("Ctrl");
  if (event.altKey) modifiers.push("Alt");
  if (event.shiftKey) modifiers.push("Shift");
  if (event.metaKey) modifiers.push("Super");

  if (modifiers.length === 0) return null;

  const key = keyFromKeyboardEvent(event);
  if (!key) return null;
  return [...modifiers, key].join("+");
}

/** True when a live keyboard event exactly matches a stored accelerator. */
export function eventMatchesHotkey(event: KeyboardEvent, hotkey: string) {
  const parts = hotkey.split("+").map((part) => part.trim());
  const expectedKey = parts[parts.length - 1];
  if (!expectedKey) return false;

  const modifiers = new Set(
    parts
      .slice(0, -1)
      .map((part) =>
        part === "Control" ? "Ctrl" : part === "Meta" ? "Super" : part,
      ),
  );

  if (event.ctrlKey !== modifiers.has("Ctrl")) return false;
  if (event.altKey !== modifiers.has("Alt")) return false;
  if (event.shiftKey !== modifiers.has("Shift")) return false;
  if (event.metaKey !== modifiers.has("Super")) return false;

  return keyFromKeyboardEvent(event) === expectedKey;
}

export function formatHotkey(hotkey: string) {
  return hotkey.split("+").join(" + ");
}
