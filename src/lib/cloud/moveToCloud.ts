import type { Auth } from '../auth.js'
import { emptyData } from '../data.js'
import { loadLocalData } from '../store.js'
import { supabase } from '../supabase.js'
import { diffClubData } from './rows.js'
import { applyClubDiff } from './supabaseData.js'

/** Creates a new cloud club holding a copy of this browser's data, then opens it. The local copy is kept. */
export async function moveLocalToCloud(auth: Auth, name: string): Promise<string> {
  if (!supabase) throw new Error('Cloud sign-in is not configured.')
  const local = loadLocalData()
  const clubName = name.trim() || local.clubName || 'My club'
  const id = await auth.createClub(clubName)
  await applyClubDiff(supabase, id, diffClubData(emptyData(), { ...local, clubName }))
  auth.setWorkspace(id)
  return id
}
