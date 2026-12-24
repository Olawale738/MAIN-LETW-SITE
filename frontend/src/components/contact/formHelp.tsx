import { ApiError } from '@/lib/api'

export const CHURCH_EMAIL = 'info@letw.org'

export type NotSentReason = 'details' | 'wait' | 'failed'

/** Signed in, and still within the week a sign-in lasts. Service requests need
 *  this: without it lib/api sends the visitor to the login page and what they
 *  typed is lost, so everyone else's request goes through contactApi. */
export function signedIn(): boolean {
  try {
    const [, body] = localStorage.getItem('refresh_token')!.split('.')
    return JSON.parse(atob(body.replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 > Date.now()
  } catch {
    return false
  }
}

/** Why a message to the church did not go. */
export function whyNotSent(err: unknown): NotSentReason {
  const status = err instanceof ApiError ? err.status : 0
  return status === 429 ? 'wait' : status === 400 || status === 422 ? 'details' : 'failed'
}

/** The box that says a message has not been sent. If our server is down,
 *  everything they typed is ready in their own email app instead. */
export function NotSent({ reason, subject, lines }: { reason: NotSentReason | ''; subject: string; lines: (string | false | undefined)[] }) {
  const mailto = `mailto:${CHURCH_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.filter(Boolean).join('\n\n'))}`

  return (
    <div role="alert" className="empty:hidden">
      {reason && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900">
          {reason === 'details' && <p>Please check your email address and try again.</p>}
          {reason === 'wait' && <p>You have sent several messages in a short time. Please wait ten minutes, then try again.</p>}
          {reason === 'failed' && (
            <p>
              <strong>This has not been sent.</strong> Your words are still here. Try again, or{' '}
              <a href={mailto} className="font-bold underline underline-offset-4">send it from your own email</a> to {CHURCH_EMAIL}.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/** For robots only. People never see it and screen readers skip it. */
export function RobotTrap({ value, onChange }: { value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label htmlFor="fax_number">Leave this empty</label>
      <input id="fax_number" name="fax_number" tabIndex={-1} autoComplete="off" value={value} onChange={onChange} />
    </div>
  )
}

/** The thank you is shorter than the form it replaces, so on a phone it would
 *  otherwise land off screen. Use it as a ref. */
export const showThanks = (el: HTMLElement | null) => {
  el?.scrollIntoView({ block: 'center' })
  el?.focus({ preventScroll: true })
}
