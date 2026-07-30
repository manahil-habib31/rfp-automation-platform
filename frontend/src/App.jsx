import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import DocumentUploadPage from './pages/DocumentUploadPage.jsx'
import AIAnalysisPage from './pages/AIAnalysisPage.jsx'
import KnowledgeBasePage from './pages/KnowledgeBasePage.jsx'

// NOTE: Remaining pages below are still placeholders — one per UI section in the
// project plan (Section 11) that hasn't been built yet.
function Placeholder({ title }) {
  return <h2>{title} — coming soon</h2>
}

export default function App() {
  return (
    <BrowserRouter>
      <nav className="top-nav">
        <Link to="/">Dashboard</Link>
        <Link to="/upload">Upload RFP</Link>
        <Link to="/analysis">AI Analysis</Link>
        <Link to="/knowledge-base">Knowledge Base</Link>
      </nav>

      <Routes>
        <Route path="/" element={<Placeholder title="Dashboard" />} />
        <Route path="/upload" element={<DocumentUploadPage />} />
        <Route path="/analysis" element={<AIAnalysisPage />} />
        <Route path="/analysis/:projectId" element={<AIAnalysisPage />} />
        <Route path="/documents/:id/requirements" element={<Placeholder title="Requirement Analysis" />} />
        <Route path="/documents/:id/gap-analysis" element={<Placeholder title="Gap Analysis" />} />
        <Route path="/documents/:id/go-no-go" element={<Placeholder title="Go / No-Go Dashboard" />} />
        <Route path="/documents/:id/responses" element={<Placeholder title="AI Response Generator" />} />
        <Route path="/documents/:id/proposal" element={<Placeholder title="Proposal Generator" />} />
        <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
      </Routes>
    </BrowserRouter>
  )
}