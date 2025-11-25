import client from './client'

export const getProjects = async () => {
  const response = await client.get('/api/projects/')
  return response.data
}

export const getProject = async (id) => {
  const response = await client.get(`/api/projects/${id}`)
  return response.data
}

export const createProject = async (project) => {
  const response = await client.post('/api/projects/', project)
  return response.data
}

export const updateProject = async (id, project) => {
  const response = await client.put(`/api/projects/${id}`, project)
  return response.data
}

export const deleteProject = async (id) => {
  const response = await client.delete(`/api/projects/${id}`)
  return response.data
}

