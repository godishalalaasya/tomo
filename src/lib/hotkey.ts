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

/** Turns a browser keydown event into a Tauri-style accelerator. */
export function hotkeyFromKeyboardEvent(event: KeyboardEvent): string | null {
  const modifiers: string[] = [];
  if (event.ctrlKey) modifiers.push("Ctrl");
  if (event.altKey) modifiers.push("Alt");
  if (event.shiftKey) modifiers.push("Shift");
  if (event.metaKey) modifiers.push("Super");

  if (modifiers.length === 0) return null;

  const { code } = event;
  let key: string | null = null;

  if (/^Key[A-Z]$/.test(code)) {
    key = code.slice(3);
  } else if (/^Digit[0-9]$/.test(code)) {
    key = code.slice(5);
  } else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) {
    key = code;
  } else if (code in namedKeys) {
    key = namedKeys[code];
  }

  if (!key) return null;
  return [...modifiers, key].join("+");
}

export function formatHotkey(hotkey: string) {
  return hotkey.split("+").join(" + ");
}
