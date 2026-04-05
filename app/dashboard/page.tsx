import { getDashboardStats } from '@/app/actions/leads'
import NavTabs from '@/components/NavTabs'

const STATUS_LABELS: Record<string, string> = {
  NEW: 'Ny',
  ENRICHED: 'Berikat',
  DRAFT: 'Utkast',
  CONTACTED: 'Kontaktad',
  REPLIED: 'Svarat',
  INTERESTED: 'Intresserad',
  NOT_NOW: 'Inte just nu',
  HARD_NO: 'Nej tack',
  NO_RESPONSE: 'Inget svar',
  MEETING_BOOKED: 'Möte bokat',
  ARCHIVED: 'Arkiverad',
  ESCALATED: 'Eskalerad',
}

const STATUS_ORDER = [
  'NEW', 'ENRICHED', 'DRAFT', 'CONTACTED', 'REPLIED',
  'INTERESTED', 'NOT_NOW', 'HARD_NO', 'NO_RESPONSE',
  'MEETING_BOOKED', 'ARCHIVED', 'ESCALATED',
]

export default async function DashboardPage() {
  const stats = await getDashboardStats()

  return (
    <div className="min-h-screen bg-gray-100 py-10 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Revenue Engine</h1>
          <p className="text-sm text-gray-500 mt-1">Leadpipeline · V1</p>
        </div>

        <NavTabs />

        <div className="max-w-3xl space-y-6">
          {/* Top metrics */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
              <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
              <div className="text-xs text-gray-500 mt-1">Totalt leads</div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
              <div className="text-2xl font-bold text-gray-900">{stats.sentThisWeek}</div>
              <div className="text-xs text-gray-500 mt-1">Skickade denna vecka</div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
              <div className="text-2xl font-bold text-gray-900">{stats.responseRate}%</div>
              <div className="text-xs text-gray-500 mt-1">Svarsfrekvens</div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
              <div className="text-2xl font-bold text-gray-900">{stats.meetingsBooked}</div>
              <div className="text-xs text-gray-500 mt-1">Möten bokade</div>
            </div>
          </div>

          {/* Status breakdown */}
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-sm font-semibold text-gray-900">Leads per status</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {STATUS_ORDER.filter((s) => stats.byStatus[s] != null).map((status) => (
                <div key={status} className="px-6 py-3 flex items-center justify-between">
                  <span className="text-sm text-gray-700">{STATUS_LABELS[status] ?? status}</span>
                  <span className="text-sm font-medium text-gray-900">{stats.byStatus[status]}</span>
                </div>
              ))}
              {STATUS_ORDER.every((s) => stats.byStatus[s] == null) && (
                <div className="px-6 py-8 text-center text-sm text-gray-400">Inga leads än.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
