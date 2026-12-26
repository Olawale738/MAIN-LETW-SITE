'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { signedIn } from '@/components/contact/formHelp'
import JoinForm from '@/components/join/JoinForm'
import joinCss from '@/components/join/join.module.css'
import { bibleStudyApi } from '@/lib/api'
import type { Group } from '@/lib/bibleStudyPage'
import css from './bibleStudy.module.css'

const QUESTIONS = [
    { label: 'Phone number', kind: 'tel' as const },
    { label: 'Message', kind: 'area' as const },
]

/** Members join a group by themselves. A visitor asks, and the church's yes
 *  puts them in the group. Without groups, they ask to join the Bible study. */
export default function JoinGroup({ groups }: { groups: Group[] }) {
    const [chosen, setChosen] = useState(groups.find(g => g.is_open)?.id ?? groups[0]?.id)
    const [member, setMember] = useState(false)
    const [mine, setMine] = useState<string[]>([])
    const [busy, setBusy] = useState(false)
    const [failed, setFailed] = useState(false)
    const group = groups.find(g => g.id === chosen)

    useEffect(() => {
        if (!signedIn()) return
        setMember(true)
        let gone = false
        bibleStudyApi.getMyGroups().then(({ group_ids }) => { if (!gone) setMine(group_ids) }).catch(() => { /* they can still join */ })
        return () => { gone = true }
    }, [])

    if (!group) return <JoinForm service="Bible Study" to="the Bible study" page="/bible-study" heading="Join the Bible study" questions={QUESTIONS} />

    const change = async (join: boolean) => {
        if (!signedIn()) return setMember(false) // their sign-in ran out while the page was open
        setBusy(true)
        setFailed(false)
        try {
            await (join ? bibleStudyApi.joinGroup(group.id) : bibleStudyApi.leaveGroup(group.id))
            setMine(m => (join ? [...m, group.id] : m.filter(id => id !== group.id)))
        } catch {
            setFailed(true)
        } finally {
            setBusy(false)
        }
    }

    const choice = groups.length > 1 && (
        <fieldset className={css.choice}>
            <legend>Which group?</legend>
            {groups.map(g => (
                <label key={g.id}>
                    <input type="radio" name="group" checked={g.id === chosen} onChange={() => { setChosen(g.id); setFailed(false) }} />
                    {g.name}
                </label>
            ))}
        </fieldset>
    )

    if (!member || !(group.is_open || mine.includes(group.id))) return (
        <>
            {choice}
            <JoinForm key={group.id} service={`Bible Study: ${group.name}`} to={`the ${group.name} group`} page="/bible-study"
                heading={`Join the ${group.name} group`} questions={QUESTIONS} closed={!group.is_open} />
        </>
    )

    const inside = mine.includes(group.id)
    return (
        <>
            {choice}
            <div className={joinCss.note} role="status">
                <h2>{inside ? `You are in the ${group.name} group` : `Join the ${group.name} group`}</h2>
                <p>{inside ? 'Talk with your group and see who is in it.' : 'You can talk with the others in the group as soon as you join.'}</p>
                {inside
                    ? <Link href={`/bible-study/groups/${encodeURIComponent(group.id)}?name=${encodeURIComponent(group.name)}`} className={joinCss.button}>Open the group chat</Link>
                    : <button type="button" className={joinCss.button} disabled={busy} onClick={() => change(true)}>{busy ? 'Joining…' : 'Join the group'}</button>}
                {inside && <button type="button" className={css.leave} disabled={busy} onClick={() => change(false)}>Leave the group</button>}
                {failed && <p>That did not work. Please try again in a minute.</p>}
            </div>
        </>
    )
}
