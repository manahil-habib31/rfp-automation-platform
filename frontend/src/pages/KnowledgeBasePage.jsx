import { useEffect, useMemo, useState } from 'react'
import { listProjects, getProject } from '../services/documentsApi.js'
import {
  getKnowledgeBase,
  extractFromDocument,
  createKnowledgeRecord,
  updateKnowledgeRecord,
  deleteKnowledgeRecord,
} from '../services/knowledgeApi.js'

// One entry per list-type knowledge category. `key` matches the plural key
// returned by GET /knowledge-base, `type` matches the backend's category id.
const CATEGORY_CARDS = [
  { key: 'technologies', type: 'technology', label: 'Technologies', extraFields: [{ key: 'category', label: 'Category (e.g. Backend, Cloud)' }] },
  { key: 'services', type: 'service', label: 'Services', extraFields: [{ key: 'category', label: 'Category' }] },
  { key: 'certifications', type: 'certification', label: 'Certifications', extraFields: [{ key: 'issuedBy', label: 'Issued by' }, { key: 'validUntil', label: 'Valid until' }] },
  { key: 'pastProjects', type: 'pastProject', label: 'Past Projects', extraFields: [{ key: 'clientName', label: 'Client' }, { key: 'completedYear', label: 'Year' }] },
  { key: 'policies', type: 'policy', label: 'Policies', extraFields: [{ key: 'policyType', label: 'Policy type' }] },
  { key: 'departments', type: 'department', label: 'Departments', extraFields: [] },
  { key: 'proposalTemplates', type: 'proposalTemplate', label: 'Proposal Templates', extraFields: [{ key: 'templateType', label: 'Template type' }] },
]

export default function KnowledgeBasePage() {
  const [projects, setProjects] = useState([])
  const [projectId, setProjectId] = useState('')
  const [documents, setDocuments] = useState([])
  const [selectedDocId, setSelectedDocId] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [extractMessage, setExtractMessage] = useState(null)

  const [kb, setKb] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    listProjects().then(setProjects).catch((err) => console.error(err))
  }, [])

  useEffect(() => {
    if (!projectId) return
    refreshProjectDocs()
    refreshKnowledgeBase()
  }, [projectId])

  async function refreshProjectDocs() {
    try {
      const project = await getProject(projectId)
      setDocuments(project.documents || [])
    } catch (err) {
      console.error(err)
    }
  }

  async function refreshKnowledgeBase() {
    setLoading(true)
    setError(null)
    try {
      const data = await getKnowledgeBase(projectId)
      setKb(data)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load knowledge base.')
    } finally {
      setLoading(false)
    }
  }

  async function handleExtract() {
    if (!selectedDocId) return
    setExtracting(true)
    setExtractMessage(null)
    try {
      const result = await extractFromDocument(selectedDocId)
      setExtractMessage(`Extracted ${result.itemsExtracted} item(s) from the document.`)
      await refreshKnowledgeBase()
    } catch (err) {
      setExtractMessage(err.response?.data?.error || 'Extraction failed.')
    } finally {
      setExtracting(false)
    }
  }

  return (
    <div className="page">
      <h2>Company Knowledge Base</h2>
      <p className="page-subtitle">
        Structured company knowledge — technologies, services, certifications, past projects, policies,
        and proposal templates — extracted deterministically (rule-based, no AI) from uploaded company
        documents, and editable by hand below.
      </p>

      <div className="card">
        <label className="field">
          <span>Project</span>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">Select a project…</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>

        {projectId && (
          <>
            <label className="field">
              <span>Extract knowledge from an uploaded document</span>
              <select value={selectedDocId} onChange={(e) => setSelectedDocId(e.target.value)} disabled={documents.length === 0}>
                <option value="">
                  {documents.length === 0 ? 'No documents uploaded for this project yet' : 'Choose a document…'}
                </option>
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>{d.file_name || d.fileName}</option>
                ))}
              </select>
            </label>
            <button onClick={handleExtract} disabled={!selectedDocId || extracting}>
              {extracting ? 'Extracting…' : 'Extract Knowledge'}
            </button>
            {extractMessage && <p className="muted">{extractMessage}</p>}
          </>
        )}
      </div>

      {!projectId && <p className="muted">Select a project above to view or edit its knowledge base.</p>}

      {projectId && loading && <p>Loading knowledge base…</p>}
      {projectId && error && <p className="error-text">{error}</p>}

      {projectId && kb && (
        <div className="kb-grid">
          <CompanyCard projectId={projectId} company={kb.company} onChange={refreshKnowledgeBase} />
          {CATEGORY_CARDS.map((cfg) => (
            <KnowledgeListCard
              key={cfg.key}
              projectId={projectId}
              config={cfg}
              items={kb[cfg.key] || []}
              onChange={refreshKnowledgeBase}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Company card — a single record per project (create-or-edit, no list/search)
// ---------------------------------------------------------------------------

function CompanyCard({ projectId, company, onChange }) {
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(() => toFormState(company))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    setForm(toFormState(company))
  }, [company])

  function toFormState(c) {
    return { name: c?.name || '', mission: c?.mission || '', vision: c?.vision || '', description: c?.description || '' }
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const fields = { ...form, title: form.name || 'Company Profile' }
      if (company) {
        await updateKnowledgeRecord('company', company.id, fields)
      } else {
        await createKnowledgeRecord('company', { projectId, ...fields })
      }
      setEditing(false)
      onChange()
    } catch (err) {
      setError(err.response?.data?.error || 'Save failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="card kb-card">
      <div className="kb-card-header">
        <h3>Company</h3>
        {!editing && <button onClick={() => setEditing(true)}>{company ? 'Edit' : 'Add company profile'}</button>}
      </div>

      {!editing && company && (
        <div className="kb-item">
          <strong>{company.name || company.title}</strong>
          {company.mission && <p><span className="muted">Mission: </span>{company.mission}</p>}
          {company.vision && <p><span className="muted">Vision: </span>{company.vision}</p>}
        </div>
      )}

      {!editing && !company && <p className="muted">No company profile yet.</p>}

      {editing && (
        <form onSubmit={handleSave}>
          <label className="field">
            <span>Company name</span>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="field">
            <span>Mission</span>
            <input value={form.mission} onChange={(e) => setForm({ ...form, mission: e.target.value })} />
          </label>
          <label className="field">
            <span>Vision</span>
            <input value={form.vision} onChange={(e) => setForm({ ...form, vision: e.target.value })} />
          </label>
          {error && <p className="error-text">{error}</p>}
          <div className="kb-form-actions">
            <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            <button type="button" onClick={() => { setEditing(false); setForm(toFormState(company)) }}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Generic list card — used for technologies, services, certifications,
// past projects, policies, departments, proposal templates.
// ---------------------------------------------------------------------------

function KnowledgeListCard({ projectId, config, items, onChange }) {
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)

  const filtered = useMemo(() => {
    if (!search.trim()) return items
    const q = search.trim().toLowerCase()
    return items.filter((item) =>
      item.title?.toLowerCase().includes(q) || item.description?.toLowerCase().includes(q)
    )
  }, [items, search])

  async function handleDelete(id) {
    if (!confirm(`Delete this ${config.label.toLowerCase().replace(/s$/, '')}?`)) return
    await deleteKnowledgeRecord(config.type, id)
    onChange()
  }

  return (
    <div className="card kb-card">
      <div className="kb-card-header">
        <h3>{config.label} <span className="muted">({items.length})</span></h3>
        <button onClick={() => setAdding((v) => !v)}>{adding ? 'Close' : '+ Add'}</button>
      </div>

      {items.length > 0 && (
        <input
          className="kb-search"
          type="search"
          placeholder={`Search ${config.label.toLowerCase()}…`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}

      {adding && (
        <RecordForm
          config={config}
          onCancel={() => setAdding(false)}
          onSubmit={async (fields) => {
            await createKnowledgeRecord(config.type, { projectId, ...fields })
            setAdding(false)
            onChange()
          }}
        />
      )}

      {filtered.length === 0 && !adding && <p className="muted">No {config.label.toLowerCase()} yet.</p>}

      <ul className="kb-list">
        {filtered.map((item) => (
          <li key={item.id} className="kb-item">
            {editingId === item.id ? (
              <RecordForm
                config={config}
                initial={item}
                onCancel={() => setEditingId(null)}
                onSubmit={async (fields) => {
                  await updateKnowledgeRecord(config.type, item.id, fields)
                  setEditingId(null)
                  onChange()
                }}
              />
            ) : (
              <>
                <div>
                  <strong>{item.title}</strong>
                  {config.extraFields.map((f) => item[f.key] && (
                    <span key={f.key} className="tag">{item[f.key]}</span>
                  ))}
                  {item.description && <p className="muted">{item.description}</p>}
                  {item.sourceDocument && (
                    <p className="mono muted kb-source">
                      from {item.sourceDocument}{item.pageNumber ? `, p.${item.pageNumber}` : ''}
                    </p>
                  )}
                </div>
                <div className="kb-item-actions">
                  <button onClick={() => setEditingId(item.id)}>Edit</button>
                  <button onClick={() => handleDelete(item.id)}>Delete</button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

// Shared add/edit form for any list-type category, driven by config.extraFields.
function RecordForm({ config, initial, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    title: initial?.title || '',
    description: initial?.description || '',
    ...Object.fromEntries(config.extraFields.map((f) => [f.key, initial?.[f.key] || ''])),
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.title.trim()) {
      setError('Title is required.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSubmit(form)
    } catch (err) {
      setError(err.response?.data?.error || 'Save failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="kb-inline-form">
      <label className="field">
        <span>Title</span>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </label>
      <label className="field">
        <span>Description</span>
        <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </label>
      {config.extraFields.map((f) => (
        <label className="field" key={f.key}>
          <span>{f.label}</span>
          <input value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
        </label>
      ))}
      {error && <p className="error-text">{error}</p>}
      <div className="kb-form-actions">
        <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
