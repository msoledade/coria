import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getProject } from '../api/projects'
import { uploadTranscription, getTranscriptions } from '../api/transcriptions'
import { getCompanies } from '../api/companies'

const UploadTranscriptions = () => {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const [project, setProject] = useState(null)
  const [companies, setCompanies] = useState([])
  const [transcriptions, setTranscriptions] = useState([])
  const [selectedCompany, setSelectedCompany] = useState('')
  const [uploading, setUploading] = useState(false)
  const [dragActive, setDragActive] = useState(false)

  useEffect(() => {
    loadData()
  }, [projectId])

  const loadData = async () => {
    try {
      const [projectData, companiesData, transcriptionsData] = await Promise.all([
        getProject(projectId),
        getCompanies(projectId),
        getTranscriptions(projectId)
      ])
      setProject(projectData)
      setCompanies(companiesData)
      setTranscriptions(transcriptionsData)
    } catch (error) {
      console.error('Error loading data:', error)
    }
  }

  const handleFileUpload = async (file) => {
    if (!file) return

    try {
      setUploading(true)
      const companyId = selectedCompany ? parseInt(selectedCompany) : null
      await uploadTranscription(projectId, file, companyId)
      await loadData()
      setSelectedCompany('')
    } catch (error) {
      console.error('Error uploading file:', error)
      alert('Falha ao enviar transcrição')
    } finally {
      setUploading(false)
    }
  }

  const handleDrag = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0])
    }
  }

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0])
    }
  }

  if (!project) {
    return <div className="text-center py-12">Carregando...</div>
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">{project.name}</h1>
        <p className="text-gray-600">Passo 3: Enviar transcrições de reuniões (a IA extrairá indicadores automaticamente)</p>
      </div>

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Vincular a Empresa/Empreendedor (Opcional)
          </label>
          <select
            value={selectedCompany}
            onChange={(e) => setSelectedCompany(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Nenhuma</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name} {company.entrepreneur_name && `- ${company.entrepreneur_name}`}
              </option>
            ))}
          </select>
        </div>

        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-lg p-12 text-center ${
            dragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
          }`}
        >
          <input
            type="file"
            id="file-upload"
            onChange={handleFileInput}
            className="hidden"
            accept=".txt,.md,.docx,.pdf"
            disabled={uploading}
          />
          <label htmlFor="file-upload" className="cursor-pointer">
            <div className="text-gray-600 mb-2">
              {uploading ? (
                <span>Enviando...</span>
              ) : (
                <>
                  <span className="text-blue-600 font-medium">Clique para enviar</span> ou arraste e solte
                </>
              )}
            </div>
            <p className="text-sm text-gray-500">Arquivos TXT, MD, DOCX ou PDF</p>
          </label>
        </div>
      </div>

      {transcriptions.length > 0 && (
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b">
            <h2 className="text-xl font-semibold">Transcrições Enviadas</h2>
          </div>
          <div className="divide-y">
            {transcriptions.map((transcription) => (
              <div key={transcription.id} className="px-6 py-4 hover:bg-gray-50">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-medium text-gray-900">{transcription.filename}</p>
                    {transcription.company_id && (
                      <p className="text-sm text-gray-500">
                        Vinculada à empresa ID: {transcription.company_id}
                      </p>
                    )}
                    <p className="text-xs text-gray-400 mt-1">
                      Enviada em: {new Date(transcription.created_at).toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <button
                    onClick={() => navigate(`/projects/${projectId}/organize`)}
                    className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                  >
                    Organizar →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {transcriptions.length > 0 && (
        <div className="mt-6 flex justify-end">
          <button
            onClick={() => navigate(`/projects/${projectId}/organize`)}
            className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700"
          >
            Continuar para Organizar
          </button>
        </div>
      )}
    </div>
  )
}

export default UploadTranscriptions

