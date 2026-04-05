export type LeadStatus =
  | 'NEW'
  | 'ENRICHED'
  | 'DRAFT'
  | 'CONTACTED'
  | 'REPLIED'
  | 'INTERESTED'
  | 'NOT_NOW'
  | 'HARD_NO'
  | 'NO_RESPONSE'
  | 'MEETING_BOOKED'
  | 'ARCHIVED'
  | 'ESCALATED'

export interface Lead {
  id: string
  name: string
  company: string
  role: string
  email: string
  company_url: string | null
  pain_point: string | null
  trigger: string | null
  specific_note: string | null
  product_fit: string | null
  enrichment_block: string | null
  status: LeadStatus
  requeue_date: string | null
  requeue_notes: string | null
  created_at: string
  updated_at: string
}

export type MessageType = 'OUTREACH' | 'FOLLOWUP_1' | 'FOLLOWUP_2' | 'BREAKUP'
export type MessageDirection = 'OUTBOUND' | 'INBOUND'
export type MessageStatus = 'DRAFT' | 'SENT' | 'FAILED'

export interface Message {
  id: string
  lead_id: string
  type: MessageType
  direction: MessageDirection
  subject: string
  body: string
  status: MessageStatus
  quality_check_passed: boolean | null
  quality_check_notes: string | null
  quality_check_attempts: number | null
  sent_at: string | null
  resend_message_id: string | null
  created_at: string
  updated_at: string
}

export interface NewLeadInput {
  name: string
  company: string
  role: string
  email: string
  company_url?: string
  pain_point?: string
  trigger?: string
  specific_note?: string
  product_fit?: string
}
