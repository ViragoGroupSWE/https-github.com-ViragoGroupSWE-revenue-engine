import { getLeads } from '@/app/actions/leads'
import LeadForm from '@/components/LeadForm'
import LeadsList from '@/components/LeadsList'
import NavTabs from '@/components/NavTabs'

export default async function LeadsPage() {
  const leads = await getLeads()

  return (
    <div className="min-h-screen bg-gray-100 py-10 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Revenue Engine</h1>
          <p className="text-sm text-gray-500 mt-1">Leadpipeline · V1</p>
        </div>

        <NavTabs />

        <div className="grid grid-cols-3 gap-6">
          {/* Left column: form */}
          <div className="col-span-1">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-base font-semibold text-gray-800 mb-4">Lägg till lead</h2>
              <LeadForm />
            </div>
          </div>

          {/* Right two columns: interactive leads list + preview panel */}
          <div className="col-span-2">
            <LeadsList leads={leads} />
          </div>
        </div>
      </div>
    </div>
  )
}
