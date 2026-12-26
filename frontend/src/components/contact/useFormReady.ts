'use client'

import { useLayoutEffect, useRef, useState } from 'react'

const TICKED = /^(checkbox|radio)$/

/** If someone has already answered this box: a way to hand React the answer,
 *  as if it had just been given. */
function early(box: Element): (() => void) | null {
  if (box instanceof HTMLSelectElement) {
    const chosen = box.value
    return box.selectedOptions[0]?.defaultSelected || box.selectedIndex < 1 ? null : () => {
      box.value = chosen
      box.dispatchEvent(new Event('change', { bubbles: true }))
    }
  }
  if (box instanceof HTMLInputElement && TICKED.test(box.type)) {
    return box.checked === box.defaultChecked ? null : () => {
      box.checked = box.defaultChecked
      box.click()
    }
  }
  if (box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement) {
    const typed = box.value
    return typed === box.defaultValue ? null : () => {
      box.value = box.defaultValue
      // React watches `value` on the box itself, so it only notices a change made underneath it.
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box), 'value')!.set!.call(box, typed)
      box.dispatchEvent(new Event('input', { bubbles: true }))
    }
  }
  return null
}

/** A form can be seen, and typed in, a little before its scripts arrive. Pressing
 *  the button then would lose the words and put them in the web address. So:
 *
 *    const { form, buttonType } = useFormReady()
 *    <form ref={form}> … <button type={buttonType}>
 *
 *  The button does nothing until the form can send, and what was typed is kept.
 *  It keeps early choices in a <fieldset> of its own too. */
export function useFormReady<T extends HTMLFormElement | HTMLFieldSetElement = HTMLFormElement>() {
  const form = useRef<T>(null)
  const [ready, setReady] = useState(false)

  useLayoutEffect(() => {
    // Read every box now: the first time React draws the form again, it empties them.
    const answers = [...(form.current?.elements ?? [])].map(box => ({ box, tell: early(box) }))
    // Each has to be handed over on its own, after React has finished.
    const soon = setTimeout(() => {
      for (const { box, tell } of answers) if (box.isConnected) tell?.()
      setReady(true)
    })
    return () => clearTimeout(soon)
  }, [])

  return { form, buttonType: ready ? 'submit' as const : 'button' as const }
}
