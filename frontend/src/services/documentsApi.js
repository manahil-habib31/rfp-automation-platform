import { apiClient } from './apiClient.js'

// Create a new project and upload its first batch of RFP files in one request.
export async function createProject(name, files) {
  const formData = new FormData()
  formData.append('name', name)
  files.forEach((file) => formData.append('files', file))

  const { data } = await apiClient.post('/documents/projects', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

// Add more RFP files to an existing project.
export async function uploadFilesToProject(projectId, files) {
  const formData = new FormData()
  files.forEach((file) => formData.append('files', file))

  const { data } = await apiClient.post(`/documents/projects/${projectId}/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function listProjects() {
  const { data } = await apiClient.get('/documents/projects')
  return data
}

export async function getProject(projectId) {
  const { data } = await apiClient.get(`/documents/projects/${projectId}`)
  return data
}

export async function analyzeProject(projectId) {
  const { data } = await apiClient.post(`/documents/projects/${projectId}/analyze`)
  return data
}