import { useEffect } from "react";

/**
 * Dynamically updates the <meta name="theme-color"> tag (browser chrome / iOS status bar tint)
 * and the iOS status bar style. Falls back gracefully when not in a browser.
 */
export function useThemeColor(color: string, statusBarStyle?: "default" | "black-translucent") {
  useEffect(() => {
    if (typeof document === "undefined") return;

    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const previous = meta?.getAttribute("content") ?? null;
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", color);

    let prevStatusBar: string | null = null;
    if (statusBarStyle) {
      let sb = document.querySelector<HTMLMetaElement>(
        'meta[name="apple-mobile-web-app-status-bar-style"]',
      );
      prevStatusBar = sb?.getAttribute("content") ?? null;
      if (!sb) {
        sb = document.createElement("meta");
        sb.name = "apple-mobile-web-app-status-bar-style";
        document.head.appendChild(sb);
      }
      sb.setAttribute("content", statusBarStyle);
    }

    return () => {
      if (previous && meta) meta.setAttribute("content", previous);
      if (statusBarStyle && prevStatusBar) {
        const sb = document.querySelector<HTMLMetaElement>(
          'meta[name="apple-mobile-web-app-status-bar-style"]',
        );
        sb?.setAttribute("content", prevStatusBar);
      }
    };
  }, [color, statusBarStyle]);
}
