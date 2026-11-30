// Turns a recap story card into a PNG, sized for a phone story (1080 px
// wide), and hands it over: the device's share sheet where it takes files
// (phones), otherwise a download.
import { toBlob } from 'html-to-image'

const STORY_WIDTH = 1080

// Parts of a card that only make sense on the page (its links to games)
// are marked data-capture="skip" and left out of the picture.
function keep(node: HTMLElement) {
  return !(node instanceof HTMLElement && node.dataset.capture === 'skip')
}

export async function cardImage(card: HTMLElement): Promise<Blob> {
  const blob = await toBlob(card, {
    pixelRatio: STORY_WIDTH / card.offsetWidth,
    filter: keep,
    // The card's own corners and shadow are drawn; nothing behind them.
    backgroundColor: 'transparent',
  })
  if (!blob) throw new Error("The card couldn't be turned into an image.")
  return blob
}

// 'shared' when the share sheet took it, 'downloaded' otherwise.
export async function shareOrDownload(
  blob: Blob,
  fileName: string,
  title: string,
): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], fileName, { type: 'image/png' })
  if (
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file], title })
      return 'shared'
    } catch (error) {
      // Closing the sheet rejects too: that's still a share, not a failure.
      if (error instanceof DOMException && error.name === 'AbortError')
        return 'shared'
    }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
