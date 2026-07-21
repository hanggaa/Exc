import React from "react";
import ReactDOM from "react-dom/client";
import "@excalidraw/excalidraw/index.css";
import { App } from "./app/App";
import "./styles.css";

window.EXCALIDRAW_ASSET_PATH = `${window.location.origin}${import.meta.env.BASE_URL}excalidraw-assets/`;

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
