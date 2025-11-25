import client from './client'

export const getIndicators = async (projectId = null, indicatorType = null) => {
  const params = {}
  if (projectId) params.project_id = projectId
  if (indicatorType) params.indicator_type = indicatorType
  
  const response = await client.get('/api/indicators/', { params })
  return response.data
}

export const getIndicator = async (id) => {
  const response = await client.get(`/api/indicators/${id}`)
  return response.data
}

export const createIndicator = async (indicator) => {
  const response = await client.post('/api/indicators/', indicator)
  return response.data
}

export const updateIndicator = async (id, indicator) => {
  const response = await client.put(`/api/indicators/${id}`, indicator)
  return response.data
}

export const deleteIndicator = async (id) => {
  const response = await client.delete(`/api/indicators/${id}`)
  return response.data
}

