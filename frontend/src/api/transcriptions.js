import client from './client'

export const getTranscriptions = async (projectId = null, companyId = null) => {
  const params = {}
  if (projectId) params.project_id = projectId
  if (companyId) params.company_id = companyId
  
  const response = await client.get('/api/transcriptions/', { params })
  return response.data
}

export const getTranscription = async (id) => {
  const response = await client.get(`/api/transcriptions/${id}`)
  return response.data
}

export const uploadTranscription = async (projectId, file, companyId = null) => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('project_id', projectId)
  if (companyId) formData.append('company_id', companyId)
  
  const response = await client.post('/api/transcriptions/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })
  return response.data
}

export const updateTranscription = async (id, transcription) => {
  const response = await client.put(`/api/transcriptions/${id}`, transcription)
  return response.data
}

export const deleteTranscription = async (id) => {
  const response = await client.delete(`/api/transcriptions/${id}`)
  return response.data
}

