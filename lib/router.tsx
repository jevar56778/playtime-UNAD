import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent } from "react";

export function currentLocation(): string {
  const raw = window.location.hash.replace(/^#/, "");
  return raw.startsWith("/") ? raw : "/";
}

export function navigate(to: string, options: { replace?: boolean; scroll?: boolean } = {}): void {
  const target = to.startsWith("/") ? to : `/${to}`;
  const next = `#${target}`;
  if (options.replace) {
    window.history.replaceState(null, "", next);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else if (window.location.hash !== next) {
    window.location.hash = target;
  }
  if (options.scroll !== false) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
}

export function useLocation(): string {
  const [location, setLocation] = useState(currentLocation);
  useEffect(() => {
    const update = () => setLocation(currentLocation());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return location;
}

export interface ParsedLocation {
  path: string;
  query: URLSearchParams;
}

export function parseLocation(location: string): ParsedLocation {
  const [pathPart, queryPart] = location.split("?");
  return {
    path: pathPart || "/",
    query: new URLSearchParams(queryPart ?? ""),
  };
}

export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const patternParts = pattern.split("/").filter(Boolean);
  const pathParts = path.split("/").filter(Boolean);
  if (patternParts.length !== pathParts.length) return null;
  const params: Record<string, string> = {};
  for (let index = 0; index < patternParts.length; index += 1) {
    const expected = patternParts[index];
    const actual = pathParts[index];
    if (expected.startsWith(":")) {
      params[expected.slice(1)] = decodeURIComponent(actual);
    } else if (expected !== actual) {
      return null;
    }
  }
  return params;
}

interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  to: string;
  replace?: boolean;
}

export function Link({ to, replace = false, onClick, children, ...rest }: LinkProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    navigate(to, { replace });
  };
  return (
    <a href={`#${to}`} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
