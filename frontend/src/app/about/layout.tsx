import { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'About Us | Light Encounter Tabernacle',
    description: 'Light Encounter Tabernacle is a Bible-believing church in Abuja, with family in other cities and nations. Read our story and what we believe.',
}

export default function AboutMetadata({ children }: { children: React.ReactNode }) {
    return <>{children}</>
}
