import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { getMeetingsHistory, generateSummary } from '../api/meetings'
import { getCompanies } from '../api/companies'
import { processTranscription } from '../api/ai'

const MeetingsHistory = () => {
  const { projectId } = useParams()
  const [history, setHistory] = useState(null)
  const [companies, setCompanies] = useState([])
  const [selectedCompany, setSelectedCompany] = useState(null)
  const [generatingSummary, setGeneratingSummary] = useState(null)
  const [processingId, setProcessingId] = useState(null)

  useEffect(() => {
    loadData()
  }, [projectId, selectedCompany])

  const loadData = async () => {
    try {
      const [historyData, companiesData] = await Promise.all([
        getMeetingsHistory(projectId, selectedCompany),
        getCompanies(projectId)
      ])
      setHistory(historyData)
      setCompanies(companiesData)
    } catch (error) {
      console.error('Erro ao carregar histórico:', error)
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

  if (!history) {
    return <div className="text-center py-12">Carregando...</div>
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Histórico de Reuniões</h1>
        <p className="text-gray-600">{history.project_name}</p>
      </div>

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

      {history.meetings.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <p className="text-gray-500">Nenhuma reunião encontrada.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {history.meetings.map((meeting) => (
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
  )
}

export default MeetingsHistory

