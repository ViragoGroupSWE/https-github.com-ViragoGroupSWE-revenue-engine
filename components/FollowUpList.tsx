'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { generateFollowUp } from '@/app/actions/generate'
import { saveMessage, updateSequenceStep, simulateDaysElapsed, resetLead } from '@/app/actions/leads'
import { sendEmail } from '@/app/actions/send'
import type { FollowUpItem, ContactedLead } from '@/app/actions/leads'

const STEP_LABELS: Record<number, string> = {
  1: 'Uppföljning 1',
  2: 'Uppföljning 2',
  3: 'Avslutningsmail',
}

type PanelState = {
  messageId: string | null
  subject: string
  body: string
  loading: boolean
  saving: boolean
  saveConfirmed: boolean
  sending: boolean
}

const EMPTY_PANEL: PanelState = {
  messageId: null,
  subject: '',
  body: '',
  loading: false,
  saving: false,
  saveConfirmed: false,
  sending: false,
}

export default function FollowUpList({
  items,
  contactedLeads,
}: {
  items: FollowUpItem[]
  contactedLeads: ContactedLead[]
}) {
  const router = useRouter()
  const [generatingId, setGeneratingId] = useState<string | null>(null)
  const [simulatingId, setSimulatingId] = useState<string | null>(null)
  const [resettingId, setResettingId] = useState<string | null>(null)
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null)
  const [panel, setPanel] = useState<PanelState>(EMPTY_PANEL)
  const [error, setError] = useState<string | null>(null)

  function updatePanel(patch: Partial<PanelState>) {
    setPanel((prev) => ({ ...prev, ...patch }))
  }

  function closePanel() {
    setExpandedLeadId(null)
    setPanel(EMPTY_PANEL)
  }

  async function handleGenerate(leadId: string, nextStep: 1 | 2 | 3) {
    setGeneratingId(leadId)
    setError(null)
    setExpandedLeadId(leadId)
    setPanel({ ...EMPTY_PANEL, loading: true })

    try {
      const result = await generateFollowUp(leadId, nextStep)
      if (result.error || !result.message) {
        setError(result.error ?? 'Okänt fel vid generering.')
        setPanel(EMPTY_PANEL)
        setExpandedLeadId(null)
      } else {
        setPanel({
          ...EMPTY_PANEL,
          messageId: result.message.id,
          subject: result.message.subject,
          body: result.message.body,
        })
      }
    } catch {
      setError('Kunde inte generera uppföljning.')
      setPanel(EMPTY_PANEL)
      setExpandedLeadId(null)
    } finally {
      setGeneratingId(null)
    }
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

  async function handleSend(leadId: string, nextStep: 1 | 2 | 3) {
    if (!panel.messageId) return
    updatePanel({ sending: true })
    setError(null)
    await saveMessage(panel.messageId, panel.subject, panel.body)
    const sendResult = await sendEmail(panel.messageId)
    if (sendResult.error) {
      setError(sendResult.error)
      updatePanel({ sending: false })
      return
    }
    await updateSequenceStep(leadId, nextStep)
    closePanel()
    window.location.reload()
  }

  const SIMULATE_DAYS: Record<number, number> = { 0: 4, 1: 8, 2: 15 }
  const SIMULATE_LABELS: Record<number, string> = { 0: 'Simulera dag 3', 1: 'Simulera dag 7', 2: 'Simulera dag 14' }

  async function handleSimulate(leadId: string, currentStep: number) {
    const days = SIMULATE_DAYS[currentStep] ?? 4
    console.log('[handleSimulate] called with leadId:', leadId, '| currentStep:', currentStep, '| days:', days)
    setSimulatingId(leadId)
    setError(null)
    const result = await simulateDaysElapsed(leadId, days)
    console.log('[handleSimulate] result:', result)
    setSimulatingId(null)
    if (result.error) {
      setError(result.error)
    } else {
      window.location.reload()
    }
  }

  async function handleReset(leadId: string) {
    setResettingId(leadId)
    setError(null)
    const result = await resetLead(leadId)
    setResettingId(null)
    if (result.error) {
      setError(result.error)
    } else {
      window.location.reload()
    }
  }

  return (
    <div className="space-y-8">
      {error && (
        <div className="px-4 py-3 bg-red-50 text-sm text-red-600 rounded-lg border border-red-100">{error}</div>
      )}

      {/* Section 1: Ready for follow-up */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-gray-800">Redo för uppföljning</h2>
          <span className="text-xs text-gray-400">{items.length} leads</span>
        </div>
        {items.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 px-6 py-10 text-center text-sm text-gray-400">
            Inga leads redo för uppföljning just nu.
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
            {items.map(({ lead, nextStep, daysSinceContact }) => {
              const isExpanded = expandedLeadId === lead.id
              return (
                <div key={lead.id}>
                  <div className="px-6 py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-gray-900">{lead.name}</span>
                          <span className="text-xs text-gray-400">·</span>
                          <span className="text-sm text-gray-600">{lead.role}</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-0.5">{lead.company} · {lead.email}</div>
                        <div className="mt-2 flex items-center gap-2 flex-wrap">
                          <span className="text-xs px-2 py-1 rounded-full font-medium bg-orange-100 text-orange-800">
                            {STEP_LABELS[nextStep]}
                          </span>
                          <span className="text-xs text-gray-400">{daysSinceContact} dagar sedan senaste kontakt</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 shrink-0">
                        <button
                          onClick={() => handleGenerate(lead.id, nextStep)}
                          disabled={generatingId === lead.id}
                          className="text-xs px-3 py-1.5 rounded-lg bg-gray-900 text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                        >
                          {generatingId === lead.id ? 'Genererar...' : 'Generera uppföljning'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-6 py-5 bg-gray-50 border-t border-gray-100">
                      {panel.loading ? (
                        <p className="text-sm text-gray-400">Genererar e-post...</p>
                      ) : (
                        <>
                          <div className="flex justify-end mb-3">
                            <button onClick={closePanel} className="text-xs text-gray-400 hover:text-gray-600">Stäng</button>
                          </div>
                          <div className="mb-3">
                            <label className="block text-xs font-medium text-gray-500 mb-1">Ämne</label>
                            <input
                              type="text"
                              value={panel.subject}
                              onChange={(e) => updatePanel({ subject: e.target.value })}
                              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            />
                          </div>
                          <div className="mb-4">
                            <label className="block text-xs font-medium text-gray-500 mb-1">Brödtext</label>
                            <textarea
                              rows={10}
                              value={panel.body}
                              onChange={(e) => updatePanel({ body: e.target.value })}
                              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y bg-white"
                            />
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              onClick={handleSave}
                              disabled={panel.saving || panel.sending}
                              className="text-xs px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                              {panel.saving ? 'Sparar...' : panel.saveConfirmed ? 'Sparat ✓' : 'Spara ändringar'}
                            </button>
                            <button
                              onClick={() => handleSend(lead.id, nextStep)}
                              disabled={panel.saving || panel.sending}
                              className="text-xs px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                              {panel.sending ? 'Skickar...' : 'Skicka e-post'}
                            </button>
                          </div>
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

      {/* Section 2: All contacted leads (for testing) */}
      {contactedLeads.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-gray-800">Alla kontaktade leads</h2>
            <span className="text-xs text-gray-400">{contactedLeads.length} leads</span>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
            {contactedLeads.map(({ lead, currentStep, daysSinceContact }) => (
              <div key={lead.id} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">{lead.name}</span>
                    <span className="text-xs text-gray-400">·</span>
                    <span className="text-sm text-gray-600">{lead.role}</span>
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">{lead.company}</div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-xs text-gray-400">Steg {currentStep} · {daysSinceContact} dagar sedan kontakt</span>
                  </div>
                </div>
                <button
                  onClick={() => handleSimulate(lead.id, currentStep)}
                  disabled={simulatingId === lead.id}
                  className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                >
                  {simulatingId === lead.id ? 'Simulerar...' : (SIMULATE_LABELS[currentStep] ?? 'Simulera')}
                </button>
                <button
                  onClick={() => handleReset(lead.id)}
                  disabled={resettingId === lead.id}
                  className="text-xs px-3 py-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                >
                  {resettingId === lead.id ? 'Återställer...' : 'Återställ lead'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
