'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Message } from '@/lib/types'

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages'

function anthropicHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-api-key': process.env.ANTHROPIC_API_KEY!,
    'anthropic-version': '2023-06-01',
  }
}

async function callAnthropic(params: {
  system?: string
  userMessage: string
  maxTokens: number
}): Promise<string> {
  const body: Record<string, unknown> = {
    model: 'claude-sonnet-4-20250514',
    max_tokens: params.maxTokens,
    messages: [{ role: 'user', content: params.userMessage }],
  }
  if (params.system) body.system = params.system

  const res = await fetch(ANTHROPIC_URL, {
    method: 'POST',
    headers: anthropicHeaders(),
    body: JSON.stringify(body),
  })

  if (!res.ok) throw new Error(`Anthropic API error: ${res.status} ${await res.text()}`)
  const data = await res.json()
  return data.content[0].text as string
}

function parseSubjectBody(text: string): { subject: string; body: string } {
  const subjectMatch = text.match(/SUBJECT:\s*(.+)/)
  const bodyMatch = text.match(/BODY:\s*([\s\S]+)/)
  return {
    subject: subjectMatch?.[1]?.trim() ?? '',
    body: bodyMatch?.[1]?.trim() ?? '',
  }
}

export async function generateEnrichmentAndEmail(
  leadId: string
): Promise<{ error?: string; message?: Message }> {
  const supabase = createAdminClient()

  const { data: lead, error: leadError } = await supabase
    .from('leads')
    .select('*')
    .eq('id', leadId)
    .single()

  if (leadError || !lead) return { error: 'Lead not found' }

  const emailText = await callAnthropic({
    system:
      'Du är en expert på B2B-försäljning och affärskommunikation i Sverige. Du skriver koncisa, personliga och relevanta cold emails på svenska. Du använder aldrig generiska inledningar. Du börjar aldrig med Jag eller Vi. Du inleder alltid med något specifikt om mottagaren eller deras verksamhet. Tonen ska vara professionell men mänsklig — inte säljig.',
    maxTokens: 1000,
    userMessage:
      `Baserat på följande information om en prospekt, skriv ett cold email på svenska för vår produkt.\n\n` +
      `Prospektinformation:\n` +
      `Namn: ${lead.name}\n` +
      `Roll: ${lead.role}\n` +
      `Företag: ${lead.company}\n` +
      `Webbplats: ${lead.company_url}\n` +
      `Trolig smärtpunkt: ${lead.pain_point}\n` +
      `Anledning till kontakt just nu: ${lead.trigger}\n` +
      `Specifikt vi vet om dem: ${lead.specific_note}\n` +
      `Produkt och varför den passar: ${lead.product_fit}\n\n` +
      `Skriv ett cold email med:\n` +
      `- Ämnesrad (max 8 ord, ingen clickbait)\n` +
      `- Inledning som refererar något specifikt om deras verksamhet\n` +
      `- En mening om vad produkten gör\n` +
      `- En mening om varför den passar deras situation\n` +
      `- En mjuk CTA som ber om ett 20-minuters samtal\n` +
      `- Avslutning från grundaren\n` +
      `- Max 120 ord i brödtexten\n\n` +
      `Svara i exakt detta format:\n` +
      `SUBJECT: [ämnesrad]\n` +
      `BODY: [hela e-postbrödtexten]`,
  })

  const { subject, body } = parseSubjectBody(emailText)

  const qcText = await callAnthropic({
    maxTokens: 200,
    userMessage:
      `Kontrollera detta cold email mot dessa 4 kriterier och svara med endast ett JSON-objekt, ingen annan text: ` +
      `{"specificity": true/false, "opener_good": true/false, "single_cta": true/false, "under_150_words": true/false, "all_pass": true/false}. ` +
      `Kriterier: 1) specificity: nämner något konkret om företaget eller rollen, ` +
      `2) opener_good: börjar INTE med Jag, Vi, Vår, eller generiskt beröm, ` +
      `3) single_cta: har exakt en tydlig uppmaning till handling, ` +
      `4) under_150_words: brödtexten är under 150 ord. ` +
      `E-post att kontrollera: ` + body,
  })

  let qcResult = {
    specificity: false,
    opener_good: false,
    single_cta: false,
    under_150_words: false,
    all_pass: false,
  }
  try {
    qcResult = JSON.parse(qcText)
  } catch {}

  const { data: message, error: msgError } = await supabase
    .from('messages')
    .insert({
      lead_id: leadId,
      type: 'OUTREACH',
      direction: 'OUTBOUND',
      subject,
      body,
      status: 'DRAFT',
      quality_check_passed: qcResult.all_pass,
      quality_check_notes: JSON.stringify(qcResult),
      quality_check_attempts: 1,
    })
    .select('*')
    .single()

  if (msgError) return { error: msgError.message }

  await supabase.from('leads').update({ status: 'DRAFT' }).eq('id', leadId)

  revalidatePath('/leads')
  return { message: message as Message }
}

export async function generateFollowUp(
  leadId: string,
  followUpNumber: 1 | 2 | 3
): Promise<{ error?: string; message?: Message }> {
  const supabase = createAdminClient()

  const { data: lead, error: leadError } = await supabase
    .from('leads')
    .select('*')
    .eq('id', leadId)
    .single()

  if (leadError || !lead) return { error: 'Lead not found' }

  const { data: prevMessages } = await supabase
    .from('messages')
    .select('subject, body')
    .eq('lead_id', leadId)
    .eq('direction', 'OUTBOUND')
    .order('created_at', { ascending: true })

  const prevEmailsText = (prevMessages ?? [])
    .map((m) => `Subject: ${m.subject}\n${m.body}`)
    .join('\n\n---\n\n')

  const promptByNumber: Record<number, string> = {
    1: `Skriv ett uppföljningsmejl på svenska under 80 ord med en annan vinkel än originalet. Nämn inte det tidigare mejlet direkt. Var specifik om deras verksamhet.`,
    2: `Skriv ett uppföljningsmejl på svenska under 80 ord med mild urgency. Bekräfta kort att du hört av dig tidigare och ge en ny anledning att svara.`,
    3: `Skriv ett varmt avslutsmejl på svenska under 60 ord. Var tacksam, lämna dörren öppen, inget tryck.`,
  }

  const typeByNumber: Record<number, string> = {
    1: 'FOLLOWUP_1',
    2: 'FOLLOWUP_2',
    3: 'BREAKUP',
  }

  const emailText = await callAnthropic({
    system:
      'Du är en expert på B2B-försäljning och affärskommunikation i Sverige. Du skriver koncisa, personliga och relevanta cold emails på svenska. Du använder aldrig generiska inledningar. Du börjar aldrig med Jag eller Vi. Tonen ska vara professionell men mänsklig — inte säljig.',
    maxTokens: 500,
    userMessage:
      `Prospekt: ${lead.name}, ${lead.role} på ${lead.company}.\n\n` +
      `Tidigare utgående mejl:\n${prevEmailsText}\n\n` +
      `${promptByNumber[followUpNumber]}\n\n` +
      `Svara i exakt detta format:\n` +
      `SUBJECT: [ämnesrad]\n` +
      `BODY: [hela e-postbrödtexten]`,
  })

  const { subject, body } = parseSubjectBody(emailText)

  const { data: message, error: msgError } = await supabase
    .from('messages')
    .insert({
      lead_id: leadId,
      type: typeByNumber[followUpNumber],
      direction: 'OUTBOUND',
      subject,
      body,
      status: 'DRAFT',
    })
    .select('*')
    .single()

  if (msgError) return { error: msgError.message }

  revalidatePath('/leads')
  return { message: message as Message }
}
