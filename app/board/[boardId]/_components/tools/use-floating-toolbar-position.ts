"use client";

import { useLayoutEffect, useRef, useState } from "react";

export function useFloatingToolbarPosition(anchor: { left: number; top: number; bottom: number }, gap = 8) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: anchor.left, top: anchor.top - gap });

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;

    const update = () => {
      const bounds = node.getBoundingClientRect();
      const margin = 8;
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const left = Math.max(margin, Math.min(anchor.left, viewportWidth - bounds.width - margin));
      const topAbove = anchor.top - bounds.height - gap;
      const topBelow = anchor.bottom + gap;
      let top = topAbove >= margin
        ? topAbove
        : topBelow + bounds.height <= viewportHeight - margin
          ? topBelow
          : anchor.top - margin > viewportHeight - anchor.bottom
            ? Math.max(margin, topAbove)
            : Math.min(viewportHeight - bounds.height - margin, topBelow);

      if (bounds.height > viewportHeight - margin * 2) top = margin;
      setPosition((current) => current.left === left && current.top === top ? current : { left, top });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [anchor.left, anchor.top, anchor.bottom, gap]);

  return { ref, position };
}
