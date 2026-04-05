import { getLeadsForReplyClassification } from '@/app/actions/leads'
import NavTabs from '@/components/NavTabs'
import ReplyClassifier from '@/components/ReplyClassifier'

export default async function SvarPage() {
  const leads = await getLeadsForReplyClassification()

  return (
    <div className="min-h-screen bg-gray-100 py-10 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Revenue Engine</h1>
          <p className="text-sm text-gray-500 mt-1">Leadpipeline · V1</p>
        </div>

        <NavTabs />

        <div className="max-w-3xl">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-gray-800">Klassificera svar</h2>
            <span className="text-xs text-gray-400">{leads.length} leads</span>
          </div>
          <ReplyClassifier leads={leads} />
        </div>
      </div>
    </div>
  )
}
