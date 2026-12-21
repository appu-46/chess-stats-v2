// A knight logo that can carry the designer's signature: the plain logo,
// or its pencil sketch once signed, plus the handwritten note that
// appears beside it on a toggle. The click itself belongs to the link
// around it (signature.onLogoClick), so the link's own role is kept.
import { useEffect, useRef, useState } from 'react'
import { Portal } from '@mantine/core'
import classes from '../css/DesignerSignature.module.css'
import KnightSketch from './KnightSketch'
import type { DesignerSignature } from '../hooks/useDesignerSignature'

type Props = {
  signature: DesignerSignature
  src: string
  // Sizes the logo, plain or sketched.
  className?: string
  // Right of the logo in the sidebar; below it where text sits to the right.
  notePlacement?: 'right' | 'below'
}

function SignatureLogo({
  signature,
  src,
  className = '',
  notePlacement = 'right',
}: Props) {
  const slotRef = useRef<HTMLSpanElement>(null)
  // Measured when a note appears, and drawn in a portal: the sidebar clips
  // anything that overflows it.
  const [noteAt, setNoteAt] = useState<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const box = slotRef.current?.getBoundingClientRect()
    if (!signature.note || !box) return setNoteAt(null)
    setNoteAt(
      notePlacement === 'right'
        ? { x: box.right + 12, y: box.top + box.height / 2 }
        : { x: box.left + box.width / 2, y: box.bottom + 10 },
    )
  }, [signature.note, notePlacement])

  return (
    <>
      <span
        ref={slotRef}
        className={classes.slot}
        data-sketched={signature.sketched || undefined}
      >
        {signature.sketched ? (
          <KnightSketch
            className={`${className} ${classes.sketch}`}
            fallbackSrc={src}
            animate={signature.justToggled}
          />
        ) : (
          <img className={className} src={src} alt="" />
        )}
      </span>
      {/* Read out once; the visible note below is for the eyes. */}
      <span role="status" className={classes.visuallyHidden}>
        {signature.note}
      </span>
      {signature.note && noteAt && (
        <Portal>
          <span
            className={classes.note}
            data-placement={notePlacement}
            style={{ left: noteAt.x, top: noteAt.y }}
            aria-hidden="true"
          >
            {signature.note}
          </span>
        </Portal>
      )}
    </>
  )
}

export default SignatureLogo
