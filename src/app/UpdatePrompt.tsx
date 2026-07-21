import { useRegisterSW } from "virtual:pwa-register/react";
import { useLocation } from "react-router-dom";

export function isEditorRoute(pathname: string) {
  return pathname.startsWith("/editor/");
}

export function UpdatePrompt() {
  const { pathname } = useLocation();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh || isEditorRoute(pathname)) return null;

  return (
    <div className="update-prompt" role="status">
      <span>A new version of Exc is ready.</span>
      <button className="primary-button" type="button" onClick={() => void updateServiceWorker(true)}>
        Refresh safely
      </button>
      <button className="icon-button" type="button" aria-label="Dismiss update" onClick={() => setNeedRefresh(false)}>
        ×
      </button>
    </div>
  );
}
