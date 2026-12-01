/**
 * Reads and writes one club's data in Supabase. Takes the client as a parameter,
 * so the browser (signed-in officer) and the server (agent tools, scoped to the
 * same officer) use the same code and the same row-level security.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ClubData } from '../../types.js'
import { accessToRow, accountToRow, rowsToClubData, taskToRow, type AccessRow, type AccountRow, type ClubDiff, type TaskRow } from './rows.js'

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

export async function loadClubData(sb: SupabaseClient, clubId: string): Promise<ClubData> {
  const [club, accounts, access, tasks] = await Promise.all([
    sb.from('clubs').select('name').eq('id', clubId).single(),
    sb.from('accounts').select('*').eq('club_id', clubId).order('service_name'),
    sb.from('access_entries').select('*').eq('club_id', clubId).order('created_at').order('id'),
    sb.from('tasks').select('*').eq('club_id', clubId),
  ])
  const name = must(club as { data: { name: string } | null; error: { message: string } | null }).name
  return rowsToClubData(name, must<AccountRow[]>(accounts), must<AccessRow[]>(access), must<TaskRow[]>(tasks))
}

/** Writes a diff. Parents are saved before children and deleted after them. */
export async function applyClubDiff(sb: SupabaseClient, clubId: string, diff: ClubDiff): Promise<void> {
  if (diff.clubName !== undefined) must(await sb.from('clubs').update({ name: diff.clubName }).eq('id', clubId))
  if (diff.upsert.accounts.length)
    must(await sb.from('accounts').upsert(diff.upsert.accounts.map((a) => accountToRow(clubId, a))))
  if (diff.upsert.accessEntries.length)
    must(await sb.from('access_entries').upsert(diff.upsert.accessEntries.map((e) => accessToRow(clubId, e))))
  if (diff.upsert.tasks.length) must(await sb.from('tasks').upsert(diff.upsert.tasks.map((t) => taskToRow(clubId, t))))
  if (diff.remove.tasks.length) must(await sb.from('tasks').delete().eq('club_id', clubId).in('id', diff.remove.tasks))
  if (diff.remove.accessEntries.length)
    must(await sb.from('access_entries').delete().eq('club_id', clubId).in('id', diff.remove.accessEntries))
  if (diff.remove.accounts.length) must(await sb.from('accounts').delete().eq('club_id', clubId).in('id', diff.remove.accounts))
}
