/** A page of this site to go back to, or `otherwise`. A full address here would
 *  let a link send people to another site after they sign in. */
export const sameSitePath = (asked: string | null | undefined, otherwise: string): string =>
    asked && /^\/(?![/\\])/.test(asked) ? asked : otherwise

/** Where someone was when they began to sign up. The email that lets them finish
 *  opens in a new tab and does not know, so the browser remembers. */
export const PLACE_KEY = 'letw_after_signup'
