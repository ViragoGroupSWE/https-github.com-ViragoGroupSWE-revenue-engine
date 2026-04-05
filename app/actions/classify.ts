'use server'

import { createAdminClient } from '@/lib/supabase/admin'

type Classification = 'INTERESTED' | 'NOT_NOW' | 'HARD_NO' | 'REFERRAL' | 'UNCLEAR'

type ClassifyResult = {
  classification: Classification
  confidence: number
  reasoning: string
  error?: string
}

export async function classifyReply(
  leadId: string,
  replyText: string
): Promise<ClassifyResult> {
  const supabase = createAdminClient()

  const { data: lead, error: leadError } = await supabase
    .from('leads')
    .select('id, name, company')
    .eq('id', leadId)
    .single()

  if (leadError || !lead) return { classification: 'UNCLEAR', confidence: 0, reasoning: '', error: 'Lead hittades inte.' }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 200,
      system: 'Du är ett system som klassificerar svar på cold emails. Du svarar ENDAST med ett JSON-objekt, inget annat.',
      messages: [
        {
          role: 'user',
          content:
            'Klassificera detta svar på en cold email. Svara med EXAKT detta JSON-format utan markdown: {"classification": "INTERESTED" | "NOT_NOW" | "HARD_NO" | "REFERRAL" | "UNCLEAR", "confidence": 0.0-1.0, "reasoning": "kort förklaring"}\n\nSvaret att klassificera: ' +
            replyText,
        },
      ],
    }),
  })

  if (!res.ok) {
    return { classification: 'UNCLEAR', confidence: 0, reasoning: '', error: `Anthropic-fel: ${res.status}` }
  }

  const data = await res.json()
  const text: string = data.content[0].text

  let parsed: { classification: Classification; confidence: number; reasoning: string }
  try {
    parsed = JSON.parse(text)
  } catch {
    return { classification: 'UNCLEAR', confidence: 0, reasoning: text, error: 'Kunde inte tolka svar från AI.' }
  }

  const { classification, confidence, reasoning } = parsed

  await supabase.from('interactions').insert({
    lead_id: leadId,
    type: 'CLASSIFIED',
    content: replyText,
    classification,
    confidence,
    classification_notes: reasoning,
  })

  const now = new Date()

  if (classification === 'INTERESTED') {
    const responseRequiredBy = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString()
    await supabase
      .from('leads')
      .update({ status: 'INTERESTED', response_required_by: responseRequiredBy })
      .eq('id', leadId)
  } else if (classification === 'NOT_NOW') {
    const requeueDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
    await supabase
      .from('leads')
      .update({ status: 'NOT_NOW', requeue_date: requeueDate })
      .eq('id', leadId)
  } else if (classification === 'HARD_NO') {
    await supabase.from('leads').update({ status: 'HARD_NO' }).eq('id', leadId)
  } else if (classification === 'UNCLEAR') {
    await supabase.from('leads').update({ status: 'ESCALATED' }).eq('id', leadId)
  } else if (classification === 'REFERRAL') {
    await supabase.from('leads').update({ status: 'REPLIED' }).eq('id', leadId)
  }

  return { classification, confidence, reasoning }
}
