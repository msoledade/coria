import client from './client'

export const getEntrepreneurs = async (projectId = null) => {
  const params = {}
  if (projectId) params.project_id = projectId
  
  const response = await client.get('/api/entrepreneurs/', { params })
  return response.data
}

export const getEntrepreneur = async (id) => {
  const response = await client.get(`/api/entrepreneurs/${id}`)
  return response.data
}

export const createEntrepreneur = async (entrepreneur) => {
  const response = await client.post('/api/entrepreneurs/', entrepreneur)
  return response.data
}

export const updateEntrepreneur = async (id, entrepreneur) => {
  const response = await client.put(`/api/entrepreneurs/${id}`, entrepreneur)
  return response.data
}

export const deleteEntrepreneur = async (id) => {
  const response = await client.delete(`/api/entrepreneurs/${id}`)
  return response.data
}

