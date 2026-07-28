import { BrowserRouter, Routes, Route } from 'react-router-dom'

// NOTE: Pages below are placeholders — one per UI section in the project plan (Section 11).
// Each page will pull in components from src/components/<section-name>/

function Placeholder({ title }) {
  return <h2>{title} — coming soon</h2>
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Placeholder title="Dashboard" />} />
        <Route path="/upload" element={<Placeholder title="Upload RFP" />} />
        <Route path="/documents/:id" element={<Placeholder title="Document Analysis" />} />
        <Route path="/documents/:id/requirements" element={<Placeholder title="Requirement Analysis" />} />
        <Route path="/documents/:id/gap-analysis" element={<Placeholder title="Gap Analysis" />} />
        <Route path="/documents/:id/go-no-go" element={<Placeholder title="Go / No-Go Dashboard" />} />
        <Route path="/documents/:id/responses" element={<Placeholder title="AI Response Generator" />} />
        <Route path="/documents/:id/proposal" element={<Placeholder title="Proposal Generator" />} />
        <Route path="/knowledge-base" element={<Placeholder title="Company Knowledge Base Manager" />} />
      </Routes>
    </BrowserRouter>
  )
}
