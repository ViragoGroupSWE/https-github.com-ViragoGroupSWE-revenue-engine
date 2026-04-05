'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { classifyReply } from '@/app/actions/classify'
import type { Lead } from '@/lib/types'

type ClassificationResult = {
  classification: string
  confidence: number
  reasoning: string
}

const CLASSIFICATION_COLORS: Record<string, string> = {
  INTERESTED: 'bg-green-100 text-green-800',
  NOT_NOW: 'bg-orange-100 text-orange-800',
  HARD_NO: 'bg-red-100 text-red-800',
  REFERRAL: 'bg-blue-100 text-blue-800',
  UNCLEAR: 'bg-gray-100 text-gray-700',
}

const CLASSIFICATION_LABELS: Record<string, string> = {
  INTERESTED: 'Intresserad',
  NOT_NOW: 'Inte just nu',
  HARD_NO: 'Nej tack',
  REFERRAL: 'Vidarebefordrad',
  UNCLEAR: 'Oklar — eskalerad',
}

const STATUS_RESULT: Record<string, string> = {
  INTERESTED: 'Status → INTERESTED · Påminnelse om 2 timmar',
  NOT_NOW: 'Status → NOT_NOW · Återkontakt om 30 dagar',
  HARD_NO: 'Status → HARD_NO',
  REFERRAL: 'Status → REPLIED',
  UNCLEAR: 'Status → ESCALATED',
}

type LeadRow = {
  lead: Lead
  replyText: string
  classifying: boolean
  result: ClassificationResult | null
  error: string | null
}

export default function ReplyClassifier({ leads }: { leads: Lead[] }) {
  const router = useRouter()
  const [rows, setRows] = useState<LeadRow[]>(
    leads.map((lead) => ({
      lead,
      replyText: '',
      classifying: false,
      result: null,
      error: null,
    }))
  )

  function updateRow(leadId: string, patch: Partial<LeadRow>) {
    setRows((prev) => prev.map((r) => (r.lead.id === leadId ? { ...r, ...patch } : r)))
  }

  async function handleClassify(leadId: string, replyText: string) {
    if (!replyText.trim()) return
    updateRow(leadId, { classifying: true, result: null, error: null })
    const result = await classifyReply(leadId, replyText)
    if (result.error) {
      updateRow(leadId, { classifying: false, error: result.error })
    } else {
      updateRow(leadId, {
        classifying: false,
        result: {
          classification: result.classification,
          confidence: result.confidence,
          reasoning: result.reasoning,
        },
      })
    }
  }

  if (leads.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 px-6 py-10 text-center text-sm text-gray-400">
        Inga leads att klassificera just nu.
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
      {rows.map(({ lead, replyText, classifying, result, error }) => (
        <div key={lead.id} className="px-6 py-5">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-900">{lead.name}</span>
                <span className="text-xs text-gray-400">·</span>
                <span className="text-sm text-gray-600">{lead.role}</span>
              </div>
              <div className="text-xs text-gray-400 mt-0.5">{lead.company} · {lead.email}</div>
              <div className="mt-1">
                <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-indigo-100 text-indigo-800">
                  {lead.status.replace(/_/g, ' ')}
                </span>
              </div>
            </div>
          </div>

          {result ? (
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${CLASSIFICATION_COLORS[result.classification] ?? 'bg-gray-100 text-gray-700'}`}>
                  {CLASSIFICATION_LABELS[result.classification] ?? result.classification}
                </span>
                <span className="text-xs text-gray-400">{Math.round(result.confidence * 100)}% säkerhet</span>
              </div>
              <p className="text-xs text-gray-600 italic">{result.reasoning}</p>
              <p className="text-xs text-gray-400">{STATUS_RESULT[result.classification]}</p>
              <button
                onClick={() => router.push('/leads')}
                className="mt-2 text-xs px-3 py-1.5 rounded-lg bg-gray-900 text-white hover:bg-gray-700 transition-colors"
              >
                Gå till pipeline
              </button>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-2 text-xs text-red-600 bg-red-50 rounded px-3 py-2">{error}</div>
              )}
              <textarea
                rows={4}
                value={replyText}
                onChange={(e) => updateRow(lead.id, { replyText: e.target.value })}
                placeholder="Klistra in svar här..."
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y bg-white mb-3"
              />
              <button
                onClick={() => handleClassify(lead.id, replyText)}
                disabled={classifying || !replyText.trim()}
                className="text-xs px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {classifying ? 'Klassificerar...' : 'Klassificera svar'}
              </button>
            </>
          )}
        </div>
      ))}
    </div>
  )
}
