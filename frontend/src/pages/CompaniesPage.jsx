import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getProject } from '../api/projects'
import { getCompanies, createCompany } from '../api/companies'

const CompaniesPage = () => {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const [project, setProject] = useState(null)
  const [companies, setCompanies] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    entrepreneur_name: '',
    is_formal_company: false,
    description: ''
  })

  useEffect(() => {
    loadData()
  }, [projectId])

  const loadData = async () => {
    try {
      const [projectData, companiesData] = await Promise.all([
        getProject(projectId),
        getCompanies(projectId)
      ])
      setProject(projectData)
      setCompanies(companiesData)
    } catch (error) {
      console.error('Error loading data:', error)
    }
  }

  const handleCreateCompany = async (e) => {
    e.preventDefault()
    try {
      await createCompany({ ...formData, project_id: parseInt(projectId) })
      setShowModal(false)
      setFormData({ name: '', entrepreneur_name: '', is_formal_company: false, description: '' })
      await loadData()
    } catch (error) {
      console.error('Error creating company:', error)
      alert('Falha ao criar empresa')
    }
  }

  if (!project) {
    return <div className="text-center py-12">Carregando...</div>
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">{project.name}</h1>
        <p className="text-gray-600">Passo 1: Criar empresas e empreendedores</p>
      </div>

      <div className="mb-4 flex justify-between items-center">
        <button
          onClick={() => setShowModal(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
        >
          + Nova Empresa/Empreendedor
        </button>
        <button
          onClick={() => navigate(`/projects/${projectId}/indicators`)}
          className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
        >
          Continuar para Definir Indicadores →
        </button>
      </div>

      {companies.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <p className="text-gray-500 mb-4">Ainda não há empresas ou empreendedores. Crie o primeiro para começar.</p>
          <p className="text-sm text-gray-400">Você pode criar empresas (negócios formais) ou empreendedores (negócios informais como vendedores de bolos).</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {companies.map((company) => (
            <div key={company.id} className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{company.name}</h3>
              {company.entrepreneur_name && (
                <p className="text-sm text-gray-600 mb-2">Empreendedor: {company.entrepreneur_name}</p>
              )}
              <span className={`inline-block px-2 py-1 text-xs rounded ${
                company.is_formal_company 
                  ? 'bg-blue-100 text-blue-800' 
                  : 'bg-yellow-100 text-yellow-800'
              }`}>
                {company.is_formal_company ? 'Empresa Formal' : 'Negócio Informal'}
              </span>
              {company.description && (
                <p className="text-sm text-gray-500 mt-2">{company.description}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-2xl font-bold mb-4">Criar Empresa/Empreendedor</h2>
            <form onSubmit={handleCreateCompany}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Nome *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Nome da empresa ou negócio"
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Nome do Empreendedor</label>
                <input
                  type="text"
                  value={formData.entrepreneur_name}
                  onChange={(e) => setFormData({ ...formData, entrepreneur_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Nome do proprietário/empreendedor"
                />
              </div>
              <div className="mb-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.is_formal_company}
                    onChange={(e) => setFormData({ ...formData, is_formal_company: e.target.checked })}
                    className="mr-2"
                  />
                  <span className="text-sm text-gray-700">Empresa Formal (negócio registrado)</span>
                </label>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Descrição</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows="3"
                  placeholder="Breve descrição do negócio"
                />
              </div>
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false)
                    setFormData({ name: '', entrepreneur_name: '', is_formal_company: false, description: '' })
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Criar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default CompaniesPage

