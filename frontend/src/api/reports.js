import client from './client'

export const getProjectReport = async (projectId) => {
  const response = await client.get(`/api/reports/project/${projectId}`)
  return response.data
}

export const getCompanyReport = async (companyId) => {
  const response = await client.get(`/api/reports/company/${companyId}`)
  return response.data
}

export const getCompanyGrowthKPIs = async (companyId) => {
  const response = await client.get(`/api/reports/company-growth-kpis/${companyId}`)
  return response.data
}

export const getEntrepreneurDevelopmentKPIs = async (companyId) => {
  const response = await client.get(`/api/reports/entrepreneur-development-kpis/${companyId}`)
  return response.data
}

