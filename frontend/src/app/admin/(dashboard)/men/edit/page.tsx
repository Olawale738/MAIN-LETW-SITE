'use client'

import MinistryContentEditor from '@/components/admin/MinistryContentEditor'
import { MEN } from '@/lib/ministryPages'

export default function MenContentEditorPage() {
    return <MinistryContentEditor ministryKey="men" label="Men's Ministry" livePath="/men" first={MEN} />
}
