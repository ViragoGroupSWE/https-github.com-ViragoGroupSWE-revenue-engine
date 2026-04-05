'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { generateEnrichmentAndEmail } from '@/app/actions/generate'
import {
  getLatestDraftMessage,
  getLastOutboundMessage,
  saveMessage,
} from '@/app/actions/leads'
import { sendEmail } from '@/app/actions/send'
import type { Lead } from '@/lib/types'

const STATUS_COLORS: Record<string, string> = {
  NEW: 'bg-blue-100 text-blue-800',
  ENRICHED: 'bg-purple-100 text-purple-800',
  DRAFT: 'bg-yellow-100 text-yellow-800',
  CONTACTED: 'bg-indigo-100 text-indigo-800',
  REPLIED: 'bg-cyan-100 text-cyan-800',
  INTERESTED: 'bg-green-100 text-green-800',
  NOT_NOW: 'bg-orange-100 text-orange-800',
  HARD_NO: 'bg-red-100 text-red-800',
  NO_RESPONSE: 'bg-gray-100 text-gray-500',
  MEETING_BOOKED: 'bg-green-200 text-green-900',
  ARCHIVED: 'bg-gray-50 text-gray-400',
  ESCALATED: 'bg-pink-100 text-pink-800',
}

const READ_ONLY_STATUSES = new Set([
  'CONTACTED', 'REPLIED', 'INTERESTED', 'NOT_NOW',
  'HARD_NO', 'NO_RESPONSE', 'MEETING_BOOKED', 'ARCHIVED', 'ESCALATED',
])

type PanelState = {
  messageId: string | null
  subject: string
  body: string
  loading: boolean
  saving: boolean
  saveConfirmed: boolean
  sending: boolean
  readonly: boolean
}

const EMPTY_PANEL: PanelState = {
  messageId: null,
  subject: '',
  body: '',
  loading: false,
  saving: false,
  saveConfirmed: false,
  sending: false,
  readonly: false,
}

export default function LeadsList({ leads }: { leads: Lead[] }) {
  const router = useRouter()
  const [generatingId, setGeneratingId] = useState<string | null>(null)
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null)
  const [panel, setPanel] = useState<PanelState>(EMPTY_PANEL)
  const [error, setError] = useState<string | null>(null)

  function updatePanel(patch: Partial<PanelState>) {
    setPanel((prev) => ({ ...prev, ...patch }))
  }

  async function openPanel(lead: Lead) {
    if (expandedLeadId === lead.id) {
      setExpandedLeadId(null)
      setPanel(EMPTY_PANEL)
      return
    }

    console.log('[openPanel] lead.id:', lead.id, '| status:', lead.status)

    setExpandedLeadId(lead.id)
    setError(null)
    setPanel({ ...EMPTY_PANEL, loading: true })

    if (lead.status === 'DRAFT') {
      const msg = await getLatestDraftMessage(lead.id)
      console.log('[openPanel] getLatestDraftMessage result:', msg)
      setPanel({
        ...EMPTY_PANEL,
        messageId: msg?.id ?? null,
        subject: msg?.subject ?? '',
        body: msg?.body ?? '',
        readonly: false,
      })
    } else if (READ_ONLY_STATUSES.has(lead.status)) {
      const msg = await getLastOutboundMessage(lead.id)
      setPanel({
        ...EMPTY_PANEL,
        messageId: null,
        subject: msg?.subject ?? '',
        body: msg?.body ?? '',
        readonly: true,
      })
    }
  }

  function closePanel() {
    setExpandedLeadId(null)
    setPanel(EMPTY_PANEL)
  }

  async function handleSave() {
    if (!panel.messageId) return
    updatePanel({ saving: true, saveConfirmed: false })
    const result = await saveMessage(panel.messageId, panel.subject, panel.body)
    if (result.error) {
      setError(result.error)
      updatePanel({ saving: false })
    } else {
      updatePanel({ saving: false, saveConfirmed: true })
      setTimeout(() => updatePanel({ saveConfirmed: false }), 2000)
    }
  }

  async function handleSend() {
    if (!panel.messageId) return
    updatePanel({ sending: true })
    setError(null)
    await saveMessage(panel.messageId, panel.subject, panel.body)
    const result = await sendEmail(panel.messageId)
    updatePanel({ sending: false })
    if (result.error) {
      setError(result.error)
    } else {
      closePanel()
      router.refresh()
    }
  }

  async function handleGenerate(e: React.MouseEvent, leadId: string) {
    e.stopPropagation()
    setGeneratingId(leadId)
    setError(null)
    try {
      const result = await generateEnrichmentAndEmail(leadId)
      if (result.error) {
        setError(result.error)
      } else if (result.message) {
        // Open panel immediately with the generated message — no refresh needed
        setExpandedLeadId(leadId)
        setPanel({
          ...EMPTY_PANEL,
          messageId: result.message.id,
          subject: result.message.subject,
          body: result.message.body,
          readonly: false,
        })
        router.refresh()
      } else {
        router.refresh()
      }
    } catch {
      setError('Kunde inte generera e-post.')
    } finally {
      setGeneratingId(null)
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-900">Leads</h2>
        <span className="text-xs text-gray-400">{leads.length} totalt</span>
      </div>

      {error && (
        <div className="px-6 py-3 bg-red-50 text-sm text-red-600 border-b border-red-100">{error}</div>
      )}

      {leads.length === 0 ? (
        <div className="px-6 py-16 text-center text-sm text-gray-400">Inga leads än. Lägg till ditt första.</div>
      ) : (
        <div className="divide-y divide-gray-100">
          {leads.map((lead) => {
            const isExpanded = expandedLeadId === lead.id
            const isClickable = lead.status === 'DRAFT' || READ_ONLY_STATUSES.has(lead.status)

            return (
              <div key={lead.id}>
                {/* Lead row */}
                <div
                  className={`px-6 py-4 transition-colors ${isClickable ? 'cursor-pointer hover:bg-gray-50' : ''} ${isExpanded ? 'bg-gray-50' : ''}`}
                  onClick={() => isClickable && openPanel(lead)}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">{lead.name}</span>
                    <span className="text-xs text-gray-400">·</span>
                    <span className="text-sm text-gray-600">{lead.role}</span>
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">{lead.company} · {lead.email}</div>
                  {lead.pain_point && (
                    <div className="text-xs text-gray-400 mt-1 truncate">{lead.pain_point}</div>
                  )}
                  <div className="mt-2 flex items-center gap-2">
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_COLORS[lead.status] || 'bg-gray-100 text-gray-600'}`}>
                      {lead.status.replace(/_/g, ' ')}
                    </span>
                    {isClickable && (
                      <span className="text-xs text-gray-400">{isExpanded ? '▲' : '▼'}</span>
                    )}
                  </div>
                  <button
                    onClick={(e) => handleGenerate(e, lead.id)}
                    disabled={generatingId === lead.id}
                    className="mt-2 w-full text-xs px-3 py-1.5 rounded-lg bg-gray-900 text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {generatingId === lead.id ? 'Genererar...' : 'Generera e-post'}
                  </button>
                </div>

                {/* Inline panel */}
                {isExpanded && (
                  <div className="px-6 py-5 bg-gray-50 border-t border-gray-100">
                    {panel.loading ? (
                      <p className="text-sm text-gray-400">Laddar...</p>
                    ) : (
                      <>
                        {/* Stäng — top right */}
                        <div className="flex justify-end mb-3">
                          <button
                            onClick={closePanel}
                            className="text-xs text-gray-400 hover:text-gray-600"
                          >
                            Stäng
                          </button>
                        </div>

                        {/* Subject */}
                        <div className="mb-3">
                          <label className="block text-xs font-medium text-gray-500 mb-1">Ämne</label>
                          {panel.readonly ? (
                            <p className="text-sm text-gray-800 font-medium">{panel.subject}</p>
                          ) : (
                            <input
                              type="text"
                              value={panel.subject}
                              onChange={(e) => updatePanel({ subject: e.target.value })}
                              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            />
                          )}
                        </div>

                        {/* Body */}
                        <div className="mb-4">
                          <label className="block text-xs font-medium text-gray-500 mb-1">Brödtext</label>
                          {panel.readonly ? (
                            <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{panel.body}</p>
                          ) : (
                            <textarea
                              rows={10}
                              value={panel.body}
                              onChange={(e) => updatePanel({ body: e.target.value })}
                              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y bg-white"
                            />
                          )}
                        </div>

                        {/* Action buttons (editable only) */}
                        {!panel.readonly && (
                          <div className="flex items-center gap-3">
                            <button
                              onClick={handleSave}
                              disabled={panel.saving || panel.sending}
                              className="text-xs px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                              {panel.saving ? 'Sparar...' : panel.saveConfirmed ? 'Sparat ✓' : 'Spara ändringar'}
                            </button>
                            <button
                              onClick={handleSend}
                              disabled={panel.saving || panel.sending}
                              className="text-xs px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                              {panel.sending ? 'Skickar...' : 'Skicka e-post'}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
