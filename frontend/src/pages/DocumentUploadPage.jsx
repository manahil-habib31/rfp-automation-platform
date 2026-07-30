import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { createProject, listProjects } from '../services/documentsApi.js'

export default function DocumentUploadPage() {
  const [projectName, setProjectName] = useState('')
  const [files, setFiles] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const [projects, setProjects] = useState([])
  const [loadingProjects, setLoadingProjects] = useState(true)

  useEffect(() => {
    refreshProjects()
  }, [])

  async function refreshProjects() {
    setLoadingProjects(true)
    try {
      const data = await listProjects()
      setProjects(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoadingProjects(false)
    }
  }

  function handleFileChange(e) {
    setFiles(Array.from(e.target.files))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)

    if (!projectName.trim()) {
      setError('Please enter a project name.')
      return
    }
    if (files.length === 0) {
      setError('Please choose at least one RFP file.')
      return
    }

    setSubmitting(true)
    try {
      await createProject(projectName.trim(), files)
      setProjectName('')
      setFiles([])
      e.target.reset()
      await refreshProjects()
    } catch (err) {
      setError(err.response?.data?.error || 'Upload failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page">
      <h2>Upload RFP Documents</h2>
      <p className="page-subtitle">
        Create a project and attach one or more RFP files. Files are saved locally under
        <code> data/uploads/&lt;project-id&gt;/</code> and grouped by that project's id, which
        the AI Analysis page uses to pull in the right documents.
      </p>

      <form className="card" onSubmit={handleSubmit}>
        <label className="field">
          <span>Project name</span>
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="e.g. Acme Corp — Cloud Migration RFP"
            disabled={submitting}
          />
        </label>

        <label className="field">
          <span>RFP files (PDF, Word, or Excel — multiple allowed)</span>
          <input
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.xls,.xlsx"
            onChange={handleFileChange}
            disabled={submitting}
          />
        </label>

        {files.length > 0 && (
          <ul className="file-preview-list">
            {files.map((file) => (
              <li key={file.name}>
                {file.name} <span className="muted">({formatBytes(file.size)})</span>
              </li>
            ))}
          </ul>
        )}

        {error && <p className="error-text">{error}</p>}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Uploading…' : 'Create Project & Upload'}
        </button>
      </form>

      <h3>Existing Projects</h3>
      {loadingProjects ? (
        <p>Loading projects…</p>
      ) : projects.length === 0 ? (
        <p className="muted">No projects yet — create one above.</p>
      ) : (
        <table className="project-table">
          <thead>
            <tr>
              <th>Project</th>
              <th>RFPs</th>
              <th>Created</th>
              <th>Project ID</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <tr key={project.id}>
                <td>{project.name}</td>
                <td>{project.document_count}</td>
                <td>{new Date(project.created_at).toLocaleString()}</td>
                <td className="muted mono">{project.id}</td>
                <td>
                  <Link to={`/analysis/${project.id}`}>Go to AI Analysis →</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}