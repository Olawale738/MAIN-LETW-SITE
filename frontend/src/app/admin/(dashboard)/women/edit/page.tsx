'use client'

import MinistryContentEditor from '@/components/admin/MinistryContentEditor'
import { WOMEN } from '@/lib/ministryPages'

export default function WomenContentEditorPage() {
    return <MinistryContentEditor ministryKey="women" label="Women's Ministry" livePath="/women" first={WOMEN} />
}
