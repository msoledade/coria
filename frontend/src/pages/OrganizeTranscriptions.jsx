import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getProject } from '../api/projects'
import { getTranscriptions, updateTranscription } from '../api/transcriptions'
import { getCompanies, createCompany } from '../api/companies'
import { processTranscription } from '../api/ai'

const OrganizeTranscriptions = () => {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const [project, setProject] = useState(null)
  const [transcriptions, setTranscriptions] = useState([])
  const [companies, setCompanies] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [showCompanyModal, setShowCompanyModal] = useState(false)
  const [processingId, setProcessingId] = useState(null)
  const [companyForm, setCompanyForm] = useState({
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
      const [projectData, transcriptionsData, companiesData] = await Promise.all([
        getProject(projectId),
        getTranscriptions(projectId),
        getCompanies(projectId)
      ])
      setProject(projectData)
      setTranscriptions(transcriptionsData)
      setCompanies(companiesData)
    } catch (error) {
      console.error('Error loading data:', error)
    }
  }

  const handleUpdateTranscription = async (id, updates) => {
    try {
      await updateTranscription(id, updates)
      await loadData()
      setEditingId(null)
    } catch (error) {
      console.error('Error updating transcription:', error)
      alert('Falha ao atualizar transcrição')
    }
  }

  const handleCreateCompany = async (e) => {
    e.preventDefault()
    try {
      await createCompany({ ...companyForm, project_id: parseInt(projectId) })
      setShowCompanyModal(false)
      setCompanyForm({ name: '', entrepreneur_name: '', is_formal_company: false, description: '' })
      await loadData()
    } catch (error) {
      console.error('Error creating company:', error)
      alert('Falha ao criar empresa')
    }
  }

  const handleReprocessTranscription = async (transcriptionId) => {
    try {
      setProcessingId(transcriptionId)
      const result = await processTranscription(transcriptionId)
      alert(`Reprocessamento concluído! ${result.extracted_count} indicador(es) extraído(s).`)
      await loadData()
    } catch (error) {
      console.error('Error reprocessing transcription:', error)
      alert('Falha ao reprocessar transcrição. Verifique se há indicadores definidos no projeto.')
    } finally {
      setProcessingId(null)
    }
  }

  if (!project) {
    return <div className="text-center py-12">Carregando...</div>
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Organizar Transcrições</h1>
        <p className="text-gray-600">Vincule transcrições a empresas e adicione metadados</p>
      </div>

      <div className="mb-4 flex justify-between items-center">
        <div>
          <button
            onClick={() => setShowCompanyModal(true)}
            className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
          >
            + Nova Empresa/Empreendedor
          </button>
        </div>
        <div className="flex space-x-2">
          <button
            onClick={() => navigate(`/projects/${projectId}/meetings`)}
            className="bg-purple-600 text-white px-4 py-2 rounded-md hover:bg-purple-700"
          >
            Ver Histórico →
          </button>
          <button
            onClick={() => navigate(`/projects/${projectId}/dashboard`)}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
          >
            Ver Dashboard →
          </button>
        </div>
      </div>

      {transcriptions.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <p className="text-gray-500">Nenhuma transcrição para organizar. Envie algumas primeiro!</p>
        </div>
      ) : (
        <div className="space-y-4">
          {transcriptions.map((transcription) => (
            <div key={transcription.id} className="bg-white rounded-lg shadow p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    {transcription.filename}
                  </h3>
                  {editingId === transcription.id ? (
                    <EditForm
                      transcription={transcription}
                      companies={companies}
                      onSave={(updates) => handleUpdateTranscription(transcription.id, updates)}
                      onCancel={() => setEditingId(null)}
                    />
                  ) : (
                    <div className="space-y-2 text-sm text-gray-600">
                      {transcription.company_id && (
                        <p>
                          Empresa: {companies.find(c => c.id === transcription.company_id)?.name || 'Desconhecida'}
                        </p>
                      )}
                      {transcription.meeting_date && (
                        <p>Data da Reunião: {new Date(transcription.meeting_date).toLocaleDateString('pt-BR')}</p>
                      )}
                      {transcription.participants && <p>Participantes: {transcription.participants}</p>}
                      {transcription.meeting_type && <p>Tipo: {transcription.meeting_type}</p>}
                      {transcription.tags && <p>Tags: {transcription.tags}</p>}
                    </div>
                  )}
                </div>
                {editingId !== transcription.id && (
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleReprocessTranscription(transcription.id)}
                      disabled={processingId === transcription.id || !transcription.content}
                      className="ml-4 px-3 py-1 text-sm font-medium text-white bg-purple-600 rounded-md hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                      title="Reprocessar para extrair indicadores (novos ou não capturados)"
                    >
                      {processingId === transcription.id ? 'Processando...' : '🔄 Reprocessar'}
                    </button>
                    <button
                      onClick={() => setEditingId(transcription.id)}
                      className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                    >
                      Editar
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showCompanyModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-2xl font-bold mb-4">Criar Empresa/Empreendedor</h2>
            <form onSubmit={handleCreateCompany}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Nome</label>
                <input
                  type="text"
                  required
                  value={companyForm.name}
                  onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Nome do Empreendedor</label>
                <input
                  type="text"
                  value={companyForm.entrepreneur_name}
                  onChange={(e) => setCompanyForm({ ...companyForm, entrepreneur_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="mb-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={companyForm.is_formal_company}
                    onChange={(e) => setCompanyForm({ ...companyForm, is_formal_company: e.target.checked })}
                    className="mr-2"
                  />
                  <span className="text-sm text-gray-700">Empresa Formal</span>
                </label>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Descrição</label>
                <textarea
                  value={companyForm.description}
                  onChange={(e) => setCompanyForm({ ...companyForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows="3"
                />
              </div>
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCompanyModal(false)
                    setCompanyForm({ name: '', entrepreneur_name: '', is_formal_company: false, description: '' })
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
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

const EditForm = ({ transcription, companies, onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    company_id: transcription.company_id || '',
    meeting_date: transcription.meeting_date ? new Date(transcription.meeting_date).toISOString().split('T')[0] : '',
    participants: transcription.participants || '',
    meeting_type: transcription.meeting_type || '',
    tags: transcription.tags || ''
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    const updates = {
      ...formData,
      company_id: formData.company_id ? parseInt(formData.company_id) : null,
      meeting_date: formData.meeting_date ? new Date(formData.meeting_date).toISOString() : null
    }
    onSave(updates)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Empresa</label>
        <select
          value={formData.company_id}
          onChange={(e) => setFormData({ ...formData, company_id: e.target.value })}
          className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
        >
          <option value="">Nenhuma</option>
          {companies.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Data da Reunião</label>
        <input
          type="date"
          value={formData.meeting_date}
          onChange={(e) => setFormData({ ...formData, meeting_date: e.target.value })}
          className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Participantes</label>
        <input
          type="text"
          value={formData.participants}
          onChange={(e) => setFormData({ ...formData, participants: e.target.value })}
          className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Tipo de Reunião</label>
        <input
          type="text"
          value={formData.meeting_type}
          onChange={(e) => setFormData({ ...formData, meeting_type: e.target.value })}
          className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Tags</label>
        <input
          type="text"
          value={formData.tags}
          onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
          className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
          placeholder="tag1, tag2, tag3"
        />
      </div>
      <div className="flex space-x-2">
        <button
          type="submit"
          className="px-3 py-1 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Salvar
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1 text-sm bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
        >
          Cancelar
        </button>
      </div>
    </form>
  )
}

export default OrganizeTranscriptions

