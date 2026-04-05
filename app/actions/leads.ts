'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import type { NewLeadInput, Lead, Message } from '@/lib/types'

export async function createLead(input: NewLeadInput): Promise<{ error?: string }> {
  const supabase = createAdminClient()

  const { data: existing } = await supabase
    .from('leads')
    .select('id')
    .eq('email', input.email)
    .single()

  if (existing) {
    return { error: 'A lead with this email already exists.' }
  }

  const { data: lead, error: insertError } = await supabase
    .from('leads')
    .insert({ ...input, status: 'NEW' })
    .select('id')
    .single()

  if (insertError || !lead) {
    return { error: insertError?.message ?? 'Failed to create lead.' }
  }

  const { error: seqError } = await supabase
    .from('sequence_states')
    .insert({ lead_id: lead.id })

  if (seqError) {
    return { error: seqError.message }
  }

  revalidatePath('/leads')
  return {}
}

export async function getLeads(): Promise<Lead[]> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  return data ?? []
}

export async function getLeadsForReplyClassification(): Promise<Lead[]> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .in('status', ['CONTACTED', 'INTERESTED'])
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  return data ?? []
}

export async function getDashboardStats() {
  const supabase = createAdminClient()

  const { data: leads } = await supabase.from('leads').select('status')
  const allLeads = leads ?? []

  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString()
  const { count: sentThisWeek } = await supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'SENT')
    .gte('sent_at', weekAgo)

  const byStatus = allLeads.reduce<Record<string, number>>((acc, lead) => {
    acc[lead.status] = (acc[lead.status] ?? 0) + 1
    return acc
  }, {})

  const contactedCount = allLeads.filter((l) =>
    ['CONTACTED', 'REPLIED', 'INTERESTED', 'NOT_NOW', 'HARD_NO', 'NO_RESPONSE', 'MEETING_BOOKED'].includes(l.status)
  ).length
  const repliedCount = allLeads.filter((l) =>
    ['REPLIED', 'INTERESTED', 'NOT_NOW', 'HARD_NO'].includes(l.status)
  ).length
  const responseRate = contactedCount > 0 ? Math.round((repliedCount / contactedCount) * 100) : 0

  return {
    total: allLeads.length,
    byStatus,
    sentThisWeek: sentThisWeek ?? 0,
    responseRate,
    meetingsBooked: byStatus['MEETING_BOOKED'] ?? 0,
  }
}

export async function getLatestDraftMessageId(leadId: string): Promise<string | null> {
  const supabase = createAdminClient()

  const { data } = await supabase
    .from('messages')
    .select('id')
    .eq('lead_id', leadId)
    .eq('status', 'DRAFT')
    .eq('direction', 'OUTBOUND')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  return data?.id ?? null
}

export async function getLatestDraft(leadId: string): Promise<Message | null> {
  const supabase = createAdminClient()

  const { data } = await supabase
    .from('messages')
    .select('*')
    .eq('lead_id', leadId)
    .eq('status', 'DRAFT')
    .eq('direction', 'OUTBOUND')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  return data ?? null
}

export async function getLatestDraftMessage(
  leadId: string
): Promise<{ id: string; subject: string; body: string } | null> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('messages')
    .select('id, subject, body')
    .eq('lead_id', leadId)
    .eq('status', 'DRAFT')
    .eq('direction', 'OUTBOUND')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  console.log('[getLatestDraftMessage] leadId:', leadId, '| data:', data, '| error:', error)
  return data ?? null
}

export async function getLastOutboundMessage(
  leadId: string
): Promise<{ subject: string; body: string } | null> {
  const supabase = createAdminClient()

  const { data } = await supabase
    .from('messages')
    .select('subject, body')
    .eq('lead_id', leadId)
    .eq('direction', 'OUTBOUND')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  return data ?? null
}

export async function saveMessage(
  messageId: string,
  subject: string,
  body: string
): Promise<{ error?: string }> {
  const supabase = createAdminClient()

  const { error } = await supabase
    .from('messages')
    .update({ subject, body })
    .eq('id', messageId)

  if (error) return { error: error.message }
  return {}
}

export type FollowUpItem = {
  lead: Lead
  nextStep: 1 | 2 | 3
  daysSinceContact: number
}

export async function getLeadsReadyForFollowUp(): Promise<FollowUpItem[]> {
  const supabase = createAdminClient()

  const { data: leads } = await supabase
    .from('leads')
    .select('*')
    .eq('status', 'CONTACTED')

  if (!leads?.length) return []

  const now = Date.now()
  const results: FollowUpItem[] = []

  for (const lead of leads) {
    const { data: seq } = await supabase
      .from('sequence_states')
      .select('current_step')
      .eq('lead_id', lead.id)
      .single()

    const step = seq?.current_step ?? 0
    if (step > 2) continue

    const { data: lastMsg } = await supabase
      .from('messages')
      .select('sent_at')
      .eq('lead_id', lead.id)
      .eq('direction', 'OUTBOUND')
      .eq('status', 'SENT')
      .order('sent_at', { ascending: false })
      .limit(1)
      .single()

    if (!lastMsg?.sent_at) continue

    const daysSince = Math.floor((now - new Date(lastMsg.sent_at).getTime()) / 86_400_000)
    const thresholds: Record<number, number> = { 0: 3, 1: 7, 2: 14 }

    if (daysSince >= thresholds[step]) {
      results.push({
        lead: lead as Lead,
        nextStep: (step + 1) as 1 | 2 | 3,
        daysSinceContact: daysSince,
      })
    }
  }

  return results
}

export async function updateSequenceStep(
  leadId: string,
  newStep: number
): Promise<{ error?: string }> {
  const supabase = createAdminClient()

  const { error } = await supabase
    .from('sequence_states')
    .update({ current_step: newStep })
    .eq('lead_id', leadId)

  if (error) return { error: error.message }

  await supabase.from('leads').update({ status: 'CONTACTED' }).eq('id', leadId)

  revalidatePath('/uppfoljning')
  return {}
}

export type ContactedLead = {
  lead: Lead
  currentStep: number
  daysSinceContact: number
}

export async function getAllContactedLeads(): Promise<ContactedLead[]> {
  const supabase = createAdminClient()

  const { data: leads } = await supabase
    .from('leads')
    .select('*')
    .eq('status', 'CONTACTED')
    .order('created_at', { ascending: false })

  if (!leads?.length) return []

  const now = Date.now()
  const results: ContactedLead[] = []

  for (const lead of leads) {
    const { data: seq } = await supabase
      .from('sequence_states')
      .select('current_step')
      .eq('lead_id', lead.id)
      .single()

    const { data: lastMsg } = await supabase
      .from('messages')
      .select('sent_at')
      .eq('lead_id', lead.id)
      .eq('direction', 'OUTBOUND')
      .eq('status', 'SENT')
      .order('sent_at', { ascending: false })
      .limit(1)
      .single()

    const daysSince = lastMsg?.sent_at
      ? Math.floor((now - new Date(lastMsg.sent_at).getTime()) / 86_400_000)
      : 0

    results.push({
      lead: lead as Lead,
      currentStep: seq?.current_step ?? 0,
      daysSinceContact: daysSince,
    })
  }

  return results
}

export async function simulateDaysElapsed(
  leadId: string,
  days: number
): Promise<{ success?: boolean; error?: string }> {
  const supabase = createAdminClient()

  const { data: lastMsg, error: findError } = await supabase
    .from('messages')
    .select('id')
    .eq('lead_id', leadId)
    .eq('direction', 'OUTBOUND')
    .eq('status', 'SENT')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  console.log('[simulateDaysElapsed] found message:', lastMsg, '| findError:', findError)

  if (!lastMsg?.id) return { error: 'Inget skickat meddelande hittades.' }

  const simulatedDate = new Date(Date.now() - days * 86_400_000).toISOString()

  const { error: msgUpdateError } = await supabase
    .from('messages')
    .update({ sent_at: simulatedDate })
    .eq('id', lastMsg.id)

  console.log('[simulateDaysElapsed] message update result:', msgUpdateError ?? 'ok')

  if (msgUpdateError) return { error: msgUpdateError.message }

  const { error: seqUpdateError } = await supabase
    .from('sequence_states')
    .update({ next_action_at: simulatedDate })
    .eq('lead_id', leadId)

  console.log('[simulateDaysElapsed] sequence_states update result:', seqUpdateError ?? 'ok')

  revalidatePath('/uppfoljning')
  return { success: true }
}

export async function resetLead(leadId: string): Promise<{ success?: boolean; error?: string }> {
  const supabase = createAdminClient()

  const { error: msgError } = await supabase
    .from('messages')
    .delete()
    .eq('lead_id', leadId)
  if (msgError) return { error: msgError.message }

  await supabase.from('outcomes').delete().eq('lead_id', leadId)

  const { error: seqError } = await supabase
    .from('sequence_states')
    .update({ current_step: 0, next_action_at: null })
    .eq('lead_id', leadId)
  if (seqError) return { error: seqError.message }

  const { error: leadError } = await supabase
    .from('leads')
    .update({ status: 'NEW' })
    .eq('id', leadId)
  if (leadError) return { error: leadError.message }

  return { success: true }
}
