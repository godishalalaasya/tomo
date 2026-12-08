import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { initializeAppStorage } from "./lib/fileStorage";

async function boot() {
  try {
    await initializeAppStorage();
  } catch (error) {
    console.error("Tomo could not initialize local storage.", error);
  }

  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void boot();
