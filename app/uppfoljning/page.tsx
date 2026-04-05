import { getLeadsReadyForFollowUp, getAllContactedLeads } from '@/app/actions/leads'
import FollowUpList from '@/components/FollowUpList'
import NavTabs from '@/components/NavTabs'

export default async function UppfoljningPage() {
  const [items, contactedLeads] = await Promise.all([
    getLeadsReadyForFollowUp(),
    getAllContactedLeads(),
  ])

  return (
    <div className="min-h-screen bg-gray-100 py-10 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Revenue Engine</h1>
          <p className="text-sm text-gray-500 mt-1">Leadpipeline · V1</p>
        </div>

        <NavTabs />

        <div className="max-w-3xl">
          <FollowUpList items={items} contactedLeads={contactedLeads} />
        </div>
      </div>
    </div>
  )
}
