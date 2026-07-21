import { useCallback, useEffect } from "react";
import { useBlocker } from "react-router-dom";

interface NavigationSaveGuardProps {
  shouldBlock: boolean;
  flush: () => Promise<void>;
}

export function NavigationSaveGuard({
  shouldBlock,
  flush,
}: NavigationSaveGuardProps) {
  const blocker = useBlocker(
    useCallback(() => shouldBlock, [shouldBlock]),
  );

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    let active = true;
    const { proceed, reset } = blocker;

    void flush().then(
      () => {
        if (active) proceed();
      },
      () => {
        if (active) reset();
      },
    );

    return () => {
      active = false;
    };
  }, [blocker, flush]);

  return null;
}
