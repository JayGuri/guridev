import { useEffect, useState } from 'react';

// Whether ref's element is on screen (within `margin`, at least `amount` of it
// showing). `once`: stays true after the first time. All this site used
// framer-motion for.
export function useInView(ref, { once = false, margin = '0px', amount = 0 } = {}) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver((entries) => {
      const e = entries.at(-1);
      // The ratio too: the first report counts any overlap as intersecting.
      const on = e.isIntersecting && e.intersectionRatio >= amount - 0.001;
      setInView(on);
      if (on && once) io.disconnect();
    }, { rootMargin: margin, threshold: amount });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, once, margin, amount]);
  return inView;
}
