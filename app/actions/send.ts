'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'

export async function sendEmail(messageId: string): Promise<{ success?: boolean; error?: string }> {
  const supabase = createAdminClient()

  const { data: message, error: msgError } = await supabase
    .from('messages')
    .select('*, leads(*)')
    .eq('id', messageId)
    .single()

  if (msgError || !message) return { error: 'Meddelandet hittades inte.' }
  if (message.status !== 'DRAFT') return { error: 'Meddelandet är inte ett utkast.' }

  const lead = message.leads
  if (!lead?.email) return { error: 'Leadets e-postadress saknas.' }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: 'Revenue Engine <onboarding@resend.dev>',
      to: lead.email,
      subject: message.subject,
      text: message.body,
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    return { error: `Resend-fel: ${err}` }
  }

  const resendData = await res.json()

  const { error: updateError } = await supabase
    .from('messages')
    .update({
      status: 'SENT',
      sent_at: new Date().toISOString(),
      resend_message_id: resendData.id,
    })
    .eq('id', messageId)
  console.log('[sendEmail] message update result — messageId:', messageId, '| error:', updateError)

  await supabase
    .from('leads')
    .update({ status: 'CONTACTED' })
    .eq('id', lead.id)

  await supabase
    .from('interactions')
    .insert({ lead_id: lead.id, message_id: messageId, type: 'SENT' })

  revalidatePath('/leads')
  return { success: true }
}
