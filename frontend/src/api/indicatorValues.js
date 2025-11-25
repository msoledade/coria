import client from './client'

export const getIndicatorValues = async (indicatorId = null, companyId = null, transcriptionId = null, projectId = null) => {
  const params = {}
  if (indicatorId) params.indicator_id = indicatorId
  if (companyId) params.company_id = companyId
  if (transcriptionId) params.transcription_id = transcriptionId
  if (projectId) params.project_id = projectId
  
  const response = await client.get('/api/indicator-values/', { params })
  return response.data
}

export const getIndicatorValue = async (id) => {
  const response = await client.get(`/api/indicator-values/${id}`)
  return response.data
}

export const createIndicatorValue = async (indicatorValue) => {
  const response = await client.post('/api/indicator-values/', indicatorValue)
  return response.data
}

export const updateIndicatorValue = async (id, indicatorValue) => {
  const response = await client.put(`/api/indicator-values/${id}`, indicatorValue)
  return response.data
}

export const deleteIndicatorValue = async (id) => {
  const response = await client.delete(`/api/indicator-values/${id}`)
  return response.data
}

export const getIndicatorTimeSeries = async (indicatorId, companyId) => {
  const response = await client.get(`/api/indicator-values/time-series/${indicatorId}/${companyId}`)
  return response.data
}

