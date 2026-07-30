import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { analyzeProject, getProject, listProjects } from '../services/documentsApi.js'

export default function AIAnalysisPage() {
  const { projectId } = useParams()
  const navigate = useNavigate()

  const [projects, setProjects] = useState([])
  const [project, setProject] = useState(null)
  const [loadingProject, setLoadingProject] = useState(false)
  const [error, setError] = useState(null)

  const [analysis, setAnalysis] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)

  // Load the project dropdown once.
  useEffect(() => {
    listProjects().then(setProjects).catch((err) => console.error(err))
  }, [])

  // Load the selected project's RFPs whenever the id in the URL changes.
  useEffect(() => {
    if (!projectId) {
      setProject(null)
      setAnalysis(null)
      return
    }
    setLoadingProject(true)
    setError(null)
    setAnalysis(null)
    getProject(projectId)
      .then(setProject)
      .catch((err) => setError(err.response?.data?.error || 'Could not load this project.'))
      .finally(() => setLoadingProject(false))
  }, [projectId])

  function handleSelectProject(e) {
    const id = e.target.value
    navigate(id ? `/analysis/${id}` : '/analysis')
  }

  async function handleRunAnalysis() {
    if (!projectId) return
    setAnalyzing(true)
    setError(null)
    try {
      const result = await analyzeProject(projectId)
      setAnalysis(result)
    } catch (err) {
      setError(err.response?.data?.error || 'Analysis failed.')
    } finally {
      setAnalyzing(false)
    }
  }

  return (
    <div className="page">
      <h2>AI Analysis</h2>
      <p className="page-subtitle">
        Pick a project below — every RFP uploaded under that project's id is pulled in and
        sent to the AI analysis pipeline.
      </p>

      <label className="field">
        <span>Project</span>
        <select value={projectId || ''} onChange={handleSelectProject}>
          <option value="">Select a project…</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.document_count} RFP{p.document_count === 1 ? '' : 's'})
            </option>
          ))}
        </select>
      </label>

      {!projectId && <p className="muted">No project selected yet.</p>}

      {loadingProject && <p>Loading project…</p>}
      {error && <p className="error-text">{error}</p>}

      {project && (
        <>
          <div className="card">
            <h3>{project.name}</h3>
            <p className="muted mono">Project ID: {project.id}</p>

            <h4>RFP documents in this project</h4>
            {project.documents.length === 0 ? (
              <p className="muted">
                No RFPs uploaded yet for this project — go back to Upload RFP Documents to add
                some.
              </p>
            ) : (
              <ul>
                {project.documents.map((doc) => (
                  <li key={doc.id}>
                    {doc.file_name}{' '}
                    <span className="muted">
                      ({doc.mime_type}, {formatBytes(doc.size_bytes)}) — status: {doc.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <button
              onClick={handleRunAnalysis}
              disabled={analyzing || project.documents.length === 0}
            >
              {analyzing ? 'Analyzing…' : 'Run AI Analysis'}
            </button>
          </div>

          {analysis && (
            <div className="card">
              <h4>Analysis Result</h4>
              {analysis.status === 'pending_implementation' && (
                <p className="muted">{analysis.message}</p>
              )}
              <ul>
                {analysis.documentsAnalyzed?.map((doc) => (
                  <li key={doc.id}>{doc.fileName}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}