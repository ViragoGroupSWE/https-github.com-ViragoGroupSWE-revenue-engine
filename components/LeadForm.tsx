'use client'

import { useState, useRef } from 'react'
import { createLead } from '@/app/actions/leads'

const FIELD_LABELS: Record<string, string> = {
  pain_point: 'Smärtpunkt',
  trigger: 'Trigger',
  specific_note: 'Specifik notering',
  product_fit: 'Produktmatchning',
}

export default function LeadForm() {
  const [status, setStatus] = useState<{ success?: boolean; message?: string } | null>(null)
  const [loading, setLoading] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setStatus(null)

    const form = e.currentTarget
    const data = new FormData(form)

    const result = await createLead({
      name: data.get('name') as string,
      company: data.get('company') as string,
      role: data.get('role') as string,
      email: data.get('email') as string,
      company_url: data.get('company_url') as string || undefined,
      pain_point: data.get('pain_point') as string || undefined,
      trigger: data.get('trigger') as string || undefined,
      specific_note: data.get('specific_note') as string || undefined,
      product_fit: data.get('product_fit') as string || undefined,
    })

    if (result.error) {
      setStatus({ success: false, message: result.error })
    } else {
      setStatus({ success: true, message: 'Leadet har skapats.' })
      formRef.current?.reset()
    }

    setLoading(false)
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4 max-w-2xl">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="name">
            Namn <span className="text-red-500">*</span>
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="company">
            Företag <span className="text-red-500">*</span>
          </label>
          <input
            id="company"
            name="company"
            type="text"
            required
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="role">
            Roll <span className="text-red-500">*</span>
          </label>
          <input
            id="role"
            name="role"
            type="text"
            required
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="email">
            E-post <span className="text-red-500">*</span>
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="company_url">
          Företagets webbplats
        </label>
        <input
          id="company_url"
          name="company_url"
          type="url"
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {(['pain_point', 'trigger', 'specific_note', 'product_fit'] as const).map((field) => (
        <div key={field}>
          <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor={field}>
            {FIELD_LABELS[field]}
          </label>
          <textarea
            id={field}
            name={field}
            rows={3}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
          />
        </div>
      ))}

      {status && (
        <p className={`text-sm ${status.success ? 'text-green-600' : 'text-red-600'}`}>
          {status.message}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? 'Sparar...' : 'Lägg till lead'}
      </button>
    </form>
  )
}
