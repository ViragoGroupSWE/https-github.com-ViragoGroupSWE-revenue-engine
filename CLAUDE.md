@AGENTS.md

# Revenue Engine — Project State

## Tech Stack
- **Framework:** Next.js 16.2.2 (App Router, Turbopack)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4
- **Database:** Supabase (Postgres via `@supabase/ssr` + `@supabase/supabase-js`)
- **AI:** Anthropic API (`claude-sonnet-4-20250514`) via raw `fetch`
- **Email:** Resend API via raw `fetch`
- **Runtime:** Node.js / Vercel-compatible server actions

## Environment Variables (in .env.local)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ANTHROPIC_API_KEY`
- `RESEND_API_KEY`

## Database Tables Used
- `leads` — core lead record (id, name, company, role, email, company_url, pain_point, trigger, specific_note, product_fit, enrichment_block, status, requeue_date, requeue_notes, created_at, updated_at)
- `sequence_states` — per-lead sequence tracking (lead_id, current_step)
- `messages` — outbound emails (id, lead_id, type, direction, subject, body, status, quality_check_passed, quality_check_notes, quality_check_attempts, sent_at, resend_message_id, created_at, updated_at)
- `interactions` — log of actions (lead_id, message_id, type)

## Lead Statuses
NEW → ENRICHED → DRAFT → CONTACTED → REPLIED / INTERESTED / NOT_NOW / HARD_NO / NO_RESPONSE / MEETING_BOOKED / ARCHIVED / ESCALATED

## Message Types
OUTREACH, FOLLOWUP_1, FOLLOWUP_2, BREAKUP

## All Files Created

### App Actions (server-only)
- `app/actions/leads.ts` — createLead, getLeads, getLatestDraftMessageId, getLatestDraft, getLatestDraftMessage, getLastOutboundMessage, saveMessage, getLeadsReadyForFollowUp, updateSequenceStep, getAllContactedLeads, simulateDaysElapsed
- `app/actions/generate.ts` — generateEnrichmentAndEmail (2-call Anthropic pipeline with quality check), generateFollowUp (3 variants: FOLLOWUP_1, FOLLOWUP_2, BREAKUP)
- `app/actions/send.ts` — sendEmail (validates DRAFT status + quality check for OUTREACH only, calls Resend, marks SENT, updates lead to CONTACTED, logs interaction)

### Pages
- `app/page.tsx` — redirects to /leads
- `app/leads/page.tsx` — server component, 3-col grid (LeadForm + LeadsList), nav tabs
- `app/uppfoljning/page.tsx` — server component, fetches ready follow-up items + all contacted leads, nav tabs

### Components
- `components/LeadForm.tsx` — client component, Swedish labels, creates lead via server action
- `components/LeadsList.tsx` — client component, shows all leads, generate email button, inline editable preview panel (subject input + body textarea + Spara/Skicka buttons), auto-opens after generation
- `components/FollowUpList.tsx` — client component, two sections: "Redo för uppföljning" (with generate + inline panel) and "Alla kontaktade leads" (with Simulera dag 3 button)

### Lib
- `lib/supabase/client.ts` — browser client
- `lib/supabase/server.ts` — async server client with cookie handling
- `lib/supabase/admin.ts` — service role admin client
- `lib/types.ts` — LeadStatus, Lead, NewLeadInput, MessageType, MessageDirection, MessageStatus, Message

## UI Language
Swedish throughout — all labels, buttons, status messages.

## Key Flows
1. Add lead via form → creates lead (NEW) + sequence_state record
2. Generate email → 2 Anthropic calls (email + quality check) → stores DRAFT message → opens inline panel
3. Edit subject/body in panel → Spara ändringar → saves to DB
4. Skicka e-post → saves edits → calls Resend → marks SENT → lead → CONTACTED
5. Uppföljning page → shows leads where sequence threshold met (3/7/14 days) → generate follow-up → edit → send → updateSequenceStep
6. Simulera dag 3 → backdates sent_at of last SENT message to 4 days ago → triggers follow-up eligibility

## Known Issues

### simulateDaysElapsed may not work
The simulate button calls `simulateDaysElapsed(leadId, 4)` which finds the most recent OUTBOUND SENT message and sets `sent_at` to 4 days ago. If the button returns "Inget skickat meddelande hittades", it means either:
- The message was never marked `status = 'SENT'` after sending (Supabase update failed)
- The `sent_at` column does not exist or has a different name in the messages table

Debugging added:
- `simulateDaysElapsed` logs ALL messages for the lead before filtering (server terminal)
- `sendEmail` logs the result of the Supabase update after Resend returns OK (server terminal)

Check terminal output after sending + simulating to diagnose.

## Next Tasks
1. **Fix simulate button** — diagnose why SENT messages aren't being found. Check if `sent_at` column exists in messages table. Check terminal logs added to `sendEmail` and `simulateDaysElapsed`.
2. **Module 6 — Reply classification + dashboard**
   - Webhook or polling to detect inbound replies
   - Classify reply intent with Anthropic (INTERESTED / NOT_NOW / HARD_NO / QUESTION)
   - Update lead status based on classification
   - Dashboard view showing pipeline metrics: leads by status, emails sent, reply rate, meetings booked
