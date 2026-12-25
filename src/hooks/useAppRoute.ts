import { useCallback, useEffect, useState } from "react";
import { buildRouteUrl, parseRoute, type AppRoute } from "@/lib/router/routes";

export function useAppRoute() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined"
      ? parseRoute(window.location.pathname, window.location.search)
      : { kind: "home", query: "", filter: "All", scope: "all", view: "category" }
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname, window.location.search));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const pushRoute = useCallback(
    (target: Parameters<typeof buildRouteUrl>[0]) => {
      const url = buildRouteUrl(target);
      const current = `${window.location.pathname}${window.location.search}`;
      if (url !== current) {
        window.history.pushState({}, "", url);
      }
    },
    []
  );

  const replaceRoute = useCallback(
    (target: Parameters<typeof buildRouteUrl>[0]) => {
      const url = buildRouteUrl(target);
      const current = `${window.location.pathname}${window.location.search}`;
      if (url !== current) {
        window.history.replaceState({}, "", url);
      }
    },
    []
  );

  const navigateTo = useCallback((url: string) => {
    const current = `${window.location.pathname}${window.location.search}`;
    if (url !== current) {
      window.history.pushState({}, "", url);
    }
    const [pathname, qs = ""] = url.split("?");
    setRoute(parseRoute(pathname || "/", qs ? `?${qs}` : ""));
  }, []);

  return { route, pushRoute, replaceRoute, navigateTo };
}
