import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { getProject } from '../api/projects'
import { getTranscriptions, updateTranscription } from '../api/transcriptions'
import { getCompanies } from '../api/companies'
import { getMeetingsHistory, generateSummary } from '../api/meetings'
import { processTranscription } from '../api/ai'

const TranscriptionsPage = () => {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const [project, setProject] = useState(null)
  const [view, setView] = useState('history') // 'history' or 'organize'
  const [history, setHistory] = useState(null)
  const [transcriptions, setTranscriptions] = useState([])
  const [companies, setCompanies] = useState([])
  const [selectedCompany, setSelectedCompany] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [generatingSummary, setGeneratingSummary] = useState(null)
  const [processingId, setProcessingId] = useState(null)

  useEffect(() => {
    loadData()
  }, [projectId, selectedCompany, view])

  const loadData = async () => {
    try {
      const [projectData, companiesData] = await Promise.all([
        getProject(projectId),
        getCompanies(projectId)
      ])
      setProject(projectData)
      setCompanies(companiesData)

      if (view === 'history') {
        const historyData = await getMeetingsHistory(projectId, selectedCompany)
        setHistory(historyData)
      } else {
        const transcriptionsData = await getTranscriptions(projectId, selectedCompany)
        setTranscriptions(transcriptionsData)
      }
    } catch (error) {
      console.error('Erro ao carregar dados:', error)
    }
  }

  const handleUpdateTranscription = async (id, updates) => {
    try {
      await updateTranscription(id, updates)
      await loadData()
      setEditingId(null)
    } catch (error) {
      console.error('Erro ao atualizar transcrição:', error)
      alert('Falha ao atualizar transcrição')
    }
  }

  const handleGenerateSummary = async (transcriptionId) => {
    try {
      setGeneratingSummary(transcriptionId)
      await generateSummary(transcriptionId)
      await loadData()
    } catch (error) {
      console.error('Erro ao gerar resumo:', error)
      alert('Falha ao gerar resumo executivo')
    } finally {
      setGeneratingSummary(null)
    }
  }

  const handleReprocessTranscription = async (transcriptionId) => {
    try {
      setProcessingId(transcriptionId)
      const result = await processTranscription(transcriptionId)
      alert(`Reprocessamento concluído! ${result.extracted_count} indicador(es) extraído(s).`)
      await loadData()
    } catch (error) {
      console.error('Erro ao reprocessar transcrição:', error)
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
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Transcrições</h1>
        <p className="text-gray-600">{project.name}</p>
      </div>

      {/* Tabs */}
      <div className="mb-6 border-b border-gray-200">
        <nav className="flex space-x-8">
          <button
            onClick={() => setView('history')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              view === 'history'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Histórico de Reuniões
          </button>
          <button
            onClick={() => setView('organize')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              view === 'organize'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Organizar Transcrições
          </button>
        </nav>
      </div>

      {/* Company Filter */}
      {companies.length > 0 && (
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Filtrar por Empresa/Empreendedor
          </label>
          <select
            value={selectedCompany || ''}
            onChange={(e) => setSelectedCompany(e.target.value ? parseInt(e.target.value) : null)}
            className="w-full md:w-64 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Todas as empresas</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name} {company.entrepreneur_name && `- ${company.entrepreneur_name}`}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* History View */}
      {view === 'history' && (
        <div>
          {history && history.meetings.length === 0 ? (
            <div className="bg-white rounded-lg shadow p-12 text-center">
              <p className="text-gray-500">Nenhuma reunião encontrada.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {history && history.meetings.map((meeting) => (
                <div key={meeting.id} className="bg-white rounded-lg shadow p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-xl font-semibold text-gray-900">
                          {meeting.filename}
                        </h3>
                        <button
                          onClick={() => handleReprocessTranscription(meeting.id)}
                          disabled={processingId === meeting.id}
                          className="px-3 py-1 text-xs font-medium text-white bg-purple-600 rounded-md hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                          title="Reprocessar para extrair indicadores"
                        >
                          {processingId === meeting.id ? 'Processando...' : '🔄 Reprocessar'}
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-4 text-sm text-gray-600 mb-3">
                        {meeting.meeting_date && (
                          <span>
                            📅 {new Date(meeting.meeting_date).toLocaleDateString('pt-BR', {
                              day: '2-digit',
                              month: 'long',
                              year: 'numeric'
                            })}
                          </span>
                        )}
                        {meeting.company && (
                          <span>
                            🏢 {meeting.company.name}
                            {meeting.company.entrepreneur_name && ` - ${meeting.company.entrepreneur_name}`}
                          </span>
                        )}
                        {meeting.participants && (
                          <span>👥 {meeting.participants}</span>
                        )}
                        {meeting.meeting_type && (
                          <span>📋 {meeting.meeting_type}</span>
                        )}
                        {meeting.indicators_count > 0 && (
                          <span className="text-blue-600 font-medium">
                            📊 {meeting.indicators_count} indicador(es) extraído(s)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {meeting.executive_summary ? (
                    <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
                      <h4 className="font-semibold text-gray-900 mb-2">Resumo Executivo</h4>
                      <div className="text-gray-700 prose prose-sm max-w-none prose-headings:text-gray-900 prose-p:text-gray-700 prose-strong:text-gray-900 prose-ul:text-gray-700 prose-ol:text-gray-700 prose-li:text-gray-700">
                        <ReactMarkdown>{meeting.executive_summary}</ReactMarkdown>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded">
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="text-sm text-gray-700">
                            Resumo executivo ainda não foi gerado.
                          </p>
                        </div>
                        <button
                          onClick={() => handleGenerateSummary(meeting.id)}
                          disabled={generatingSummary === meeting.id}
                          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-sm"
                        >
                          {generatingSummary === meeting.id ? 'Gerando...' : 'Gerar Resumo'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Organize View */}
      {view === 'organize' && (
        <div>
          {transcriptions.length === 0 ? (
            <div className="bg-white rounded-lg shadow p-12 text-center">
              <p className="text-gray-500 mb-4">Nenhuma transcrição para organizar. Envie algumas primeiro!</p>
              <button
                onClick={() => navigate(`/projects/${projectId}/dashboard`)}
                className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
              >
                Ir para Dashboard
              </button>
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
                          title="Reprocessar para extrair indicadores"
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

export default TranscriptionsPage

