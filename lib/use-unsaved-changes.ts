"use client";
import { useEffect } from "react";
export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    function unload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    function navigate(event: MouseEvent) {
      const target =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(target instanceof HTMLAnchorElement) ||
        target.target === "_blank" ||
        target.download ||
        target.href === window.location.href ||
        (target.hash && target.pathname === window.location.pathname)
      )
        return;
      if (!window.confirm("Leave without saving your changes?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    const currentUrl = window.location.href;
    const currentState = window.history.state;
    function traverse(event: PopStateEvent) {
      if (!window.confirm("Leave without saving your changes?")) {
        event.stopImmediatePropagation();
        window.history.pushState(currentState, "", currentUrl);
      }
    }
    window.addEventListener("popstate", traverse, true);
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", navigate, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener("popstate", traverse, true);
      document.removeEventListener("click", navigate, true);
    };
  }, [dirty]);
}
