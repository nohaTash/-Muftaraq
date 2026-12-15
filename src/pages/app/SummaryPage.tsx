import { useParams } from 'react-router'
import { JourneySummary } from '@/features/knowledge/JourneySummary'

/** Knowledge Summary (APP-04). Route: /app/summary/:sessionId. */
export default function SummaryPage() {
  const { sessionId = '' } = useParams()
  return <JourneySummary key={sessionId} sessionId={sessionId} />
}
