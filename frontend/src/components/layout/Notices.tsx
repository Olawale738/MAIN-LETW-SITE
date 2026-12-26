import CookieConsent from '@/components/CookieConsent'
import FloatingLiveBanner from '@/components/FloatingLiveBanner'
import InstallPrompt from '@/components/InstallPrompt'

/** Small messages at the bottom of the screen, one at a time: the first one here
 *  that has something to say hides the others until it is closed. On a phone
 *  they sit above a member's chat button. */
export default function Notices() {
    return (
        <div className="pointer-events-none fixed inset-x-3 bottom-3 z-50 max-sm:[body:has([data-chat])_&]:bottom-24 sm:right-auto sm:bottom-6 sm:left-6 sm:w-[25rem] [&>*]:pointer-events-auto [&>*~*]:hidden">
            <CookieConsent />
            <FloatingLiveBanner />
            <InstallPrompt />
        </div>
    )
}
