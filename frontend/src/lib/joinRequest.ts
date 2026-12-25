import { signedIn } from '@/components/contact/formHelp'
import { ApiError, contactApi, serviceRequestApi } from '@/lib/api'

export interface Asker { name: string; email: string; fax_number?: string }

/** Ask to join something. It waits in Admin > Pending Approvals either way:
 *  members are known by their sign-in, everyone else by the name and email they
 *  give, and a yes emails those people a link to set a password. */
export async function askToJoin(service: string, message: string, who: Asker): Promise<void> {
    if (signedIn()) {
        await serviceRequestApi.submitRequests([service], message)
        return
    }
    const name = who.name.trim()
    const email = who.email.trim()
    try {
        await serviceRequestApi.askAsVisitor({ name, email, services: [service], message, fax_number: who.fax_number })
    } catch (err) {
        // The server is updated by hand, after the site. Until then the request
        // goes to the church inbox, so that it is never lost.
        if (!(err instanceof ApiError && (err.status === 404 || err.status === 405))) throw err
        await contactApi.send({
            kind: 'message', name, email, subject: `Join: ${service.replace('Youth :: ', '')}`,
            message: message || 'I would like to join.', fax_number: who.fax_number,
        })
    }
}
