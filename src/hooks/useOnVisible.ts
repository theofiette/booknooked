import { useEffect, useRef, type RefObject } from 'react'

/**
 * useOnVisible
 * In: onVisible, the function to call; enabled, false to stop watching.
 * Out: a ref to put on an element (e.g. an empty div at the end of a list).
 * onVisible is called each time that element scrolls into view, which is
 * how the next page of results is loaded on scroll.
 * Effects: watches the element with an IntersectionObserver (a browser
 * service that reports when an element becomes visible); stops on unmount
 * or when disabled.
 */
export function useOnVisible<T extends Element>(
  onVisible: () => void,
  enabled: boolean,
): RefObject<T | null> {
  const ref = useRef<T | null>(null)
  const callback = useRef(onVisible)

  // Keeps the latest callback without restarting the observer.
  useEffect(() => {
    callback.current = onVisible
  }, [onVisible])

  useEffect(() => {
    const element = ref.current
    if (!enabled || !element) {
      return
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        callback.current()
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [enabled])

  return ref
}
