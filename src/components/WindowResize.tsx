import { getCurrentWindow } from "@tauri-apps/api/window";
import { inTauri } from "../lib/tauri";

type ResizeDirection =
  | "East"
  | "North"
  | "NorthEast"
  | "NorthWest"
  | "South"
  | "SouthEast"
  | "SouthWest"
  | "West";

const handles: { direction: ResizeDirection; className: string }[] = [
  { direction: "North", className: "north" },
  { direction: "South", className: "south" },
  { direction: "East", className: "east" },
  { direction: "West", className: "west" },
  { direction: "NorthEast", className: "north-east" },
  { direction: "NorthWest", className: "north-west" },
  { direction: "SouthEast", className: "south-east" },
  { direction: "SouthWest", className: "south-west" },
];

export function WindowResize() {
  return (
    <div className="window-resize" aria-hidden="true">
      {handles.map(({ direction, className }) => (
        <div
          key={direction}
          className={`window-resize__handle window-resize__handle--${className}`}
          onPointerDown={(event) => {
            if (event.button !== 0 || !inTauri()) return;
            void getCurrentWindow()
              .startResizeDragging(direction)
              .catch((error) => console.error(error));
          }}
        />
      ))}
    </div>
  );
}
