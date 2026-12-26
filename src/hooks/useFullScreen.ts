// Whether the game viewer fills the screen. It covers the page by itself;
// where the browser allows (not on iPhones), the browser's own bars go too.
import { useCallback, useEffect, useState } from 'react'

function leaveBrowserFullScreen() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
}

function useFullScreen(onChange?: (full: boolean) => void) {
  const [full, setFull] = useState(false)

  const toggle = useCallback(() => {
    if (full) {
      leaveBrowserFullScreen()
      setFull(false)
      return
    }
    setFull(true)
    // The whole page, not just the viewer, so hover cards still show.
    // Missing on iPhones, whatever its type says.
    const page = document.documentElement as Partial<HTMLElement>
    void page.requestFullscreen?.call(document.documentElement).catch(() => {})
  }, [full])

  useEffect(() => {
    onChange?.(full)
  }, [full, onChange])

  // Esc: the browser leaves its own full screen and only then tells us;
  // without that, the key itself is the signal.
  useEffect(() => {
    if (!full) return
    const onLeave = () => {
      if (!document.fullscreenElement) setFull(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      leaveBrowserFullScreen()
      setFull(false)
    }
    document.addEventListener('fullscreenchange', onLeave)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('fullscreenchange', onLeave)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [full])

  // Closing the game leaves full screen with it.
  useEffect(() => leaveBrowserFullScreen, [])

  return { full, toggle }
}

export default useFullScreen
