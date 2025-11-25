import client from './client'

export const getMeetingsHistory = async (projectId, companyId = null) => {
  const params = {}
  if (companyId) params.company_id = companyId
  
  const response = await client.get(`/api/meetings/project/${projectId}`, { params })
  return response.data
}

export const generateSummary = async (transcriptionId) => {
  const response = await client.post(`/api/meetings/generate-summary/${transcriptionId}`)
  return response.data
}

