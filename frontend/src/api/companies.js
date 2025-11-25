import client from './client'

export const getCompanies = async (projectId = null) => {
  const params = {}
  if (projectId) params.project_id = projectId
  
  const response = await client.get('/api/companies/', { params })
  return response.data
}

export const getCompany = async (id) => {
  const response = await client.get(`/api/companies/${id}`)
  return response.data
}

export const createCompany = async (company) => {
  const response = await client.post('/api/companies/', company)
  return response.data
}

export const updateCompany = async (id, company) => {
  const response = await client.put(`/api/companies/${id}`, company)
  return response.data
}

export const deleteCompany = async (id) => {
  const response = await client.delete(`/api/companies/${id}`)
  return response.data
}

