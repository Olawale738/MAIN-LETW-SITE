import type { Metadata } from 'next'
import CertificateDownload from './CertificateDownload'

// The address is private to one family: keep it out of search results and out
// of the address other websites are told about.
export const metadata: Metadata = {
    title: 'Certificate of dedication',
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
}

export default async function CertificatePage({ params }: { params: Promise<{ token: string }> }) {
    return <CertificateDownload token={(await params).token} />
}
