import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getProject } from '../api/projects'
import { getProjectReport, getCompanyGrowthKPIs, getEntrepreneurDevelopmentKPIs } from '../api/reports'
import { getCompanies, createCompany } from '../api/companies'
import { getEntrepreneurs, createEntrepreneur } from '../api/entrepreneurs'
import { getIndicators } from '../api/indicators'
import { getIndicatorValues } from '../api/indicatorValues'
import { uploadTranscription } from '../api/transcriptions'
import { useActionButtons } from '../contexts/ActionButtonsContext'
import { getMeetingsHistory } from '../api/meetings'

const Dashboard = () => {
  const { projectId } = useParams()
  const [project, setProject] = useState(null)
  const [projectReport, setProjectReport] = useState(null)
  const [companies, setCompanies] = useState([])
  const [selectedCompany, setSelectedCompany] = useState(null)
  const [companyGrowthKPIs, setCompanyGrowthKPIs] = useState(null)
  const [entrepreneurKPIs, setEntrepreneurKPIs] = useState(null)
  const [indicatorTemplates, setIndicatorTemplates] = useState([])
  const [showCompanyModal, setShowCompanyModal] = useState(false)
  const [showUploadArea, setShowUploadArea] = useState(false)
  const [entrepreneurs, setEntrepreneurs] = useState([])
  const [showEntrepreneurModal, setShowEntrepreneurModal] = useState(false)
  const [newEntrepreneurName, setNewEntrepreneurName] = useState('')
  const [companyForm, setCompanyForm] = useState({
    name: '',
    entrepreneur_id: null,
    is_formal_company: false,
    description: ''
  })
  const [uploadCompany, setUploadCompany] = useState('')
  const [uploading, setUploading] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [meetingForm, setMeetingForm] = useState({
    meeting_date: '',
    participants: '',
    meeting_type: ''
  })
  const [showMeetingForm, setShowMeetingForm] = useState(false)
  const [selectedMeeting, setSelectedMeeting] = useState(null)
  const [meetings, setMeetings] = useState([])
  const [indicatorValues, setIndicatorValues] = useState([])
  const navigate = useNavigate()
  const { setActionButtons } = useActionButtons()

  // Set action buttons in topbar
  useEffect(() => {
    if (projectId) {
      setActionButtons(
        <>
          <button
            onClick={() => setShowCompanyModal(true)}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 transition-colors"
          >
            + Empresa
          </button>
          <button
            onClick={() => navigate(`/projects/${projectId}/indicators`)}
            className="px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-md hover:bg-green-700 transition-colors"
          >
            + Indicador
          </button>
        </>
      )
    }
    return () => setActionButtons(null)
  }, [projectId, setActionButtons, setShowCompanyModal, navigate])

  useEffect(() => {
    loadData()
  }, [projectId])

  useEffect(() => {
    if (selectedCompany) {
      loadCompanyReports(selectedCompany)
    }
  }, [selectedCompany])

  const loadData = async () => {
    try {
      const [projectData, reportData, companiesData, entrepreneursData, templatesData, valuesData, meetingsData] = await Promise.all([
        getProject(projectId),
        getProjectReport(projectId),
        getCompanies(projectId),
        getEntrepreneurs(projectId),
        getIndicators(projectId), // Indicator definitions/templates
        getIndicatorValues(null, null, null, projectId), // All indicator values for this project
        getMeetingsHistory(projectId)
      ])
      setProject(projectData)
      setProjectReport(reportData)
      setCompanies(companiesData)
      setEntrepreneurs(entrepreneursData)
      setIndicatorTemplates(templatesData)
      setIndicatorValues(valuesData)
      setMeetings(meetingsData?.meetings || [])
      if (companiesData.length > 0 && !selectedCompany) {
        setSelectedCompany(companiesData[0].id)
      }
    } catch (error) {
      console.error('Error loading data:', error)
    }
  }

  const loadCompanyReports = async (companyId) => {
    try {
      const [growthData, devData] = await Promise.all([
        getCompanyGrowthKPIs(companyId),
        getEntrepreneurDevelopmentKPIs(companyId)
      ])
      // No need to filter - indicator_values are already the actual values
      setCompanyGrowthKPIs(growthData)
      setEntrepreneurKPIs(devData)
    } catch (error) {
      console.error('Error loading company reports:', error)
    }
  }

  const handleCreateIndicator = async (e) => {
    e.preventDefault()
    try {
      const indicatorData = {
        ...indicatorForm,
        project_id: parseInt(projectId)
      }
      await createIndicator(indicatorData)
      setShowIndicatorModal(false)
      setIndicatorForm({
        name: '',
        indicator_type: 'company_growth',
        category: '',
        description: '',
        extraction_query: ''
      })
      await loadData()
    } catch (error) {
      console.error('Error creating indicator:', error)
      alert('Falha ao criar indicador')
    }
  }

  const getIndicatorsByType = (type) => {
    return indicatorTemplates.filter(ind => ind.indicator_type === type)
  }

  // Merge templates with actual values for a company
  const getCompanyIndicators = (companyId) => {
    if (!companyId) return []
    
    // Get indicator values for this company (filtered by meeting if selected)
    let companyValues = indicatorValues.filter(val => 
      val.company_id === companyId
    )
    
    // Filter by meeting if selected
    if (selectedMeeting) {
      companyValues = companyValues.filter(val => 
        val.transcription_id === selectedMeeting.id
      )
    }
    
    // Create a map of indicator_id -> actual value (get latest if multiple)
    const valuesMap = new Map()
    companyValues.forEach(val => {
      const existing = valuesMap.get(val.indicator_id)
      if (!existing || (val.measured_at && (!existing.measured_at || val.measured_at > existing.measured_at))) {
        valuesMap.set(val.indicator_id, val)
      }
    })
    
    // Merge templates with values
    return indicatorTemplates.map(template => {
      const value = valuesMap.get(template.id)
      return {
        template,
        value: value || null,
        hasValue: !!value
      }
    })
  }

  // Get filtered companies
  const getFilteredCompanies = () => {
    if (selectedCompany) {
      return companies.filter(c => c.id === selectedCompany)
    }
    return companies
  }

  const handleDeleteIndicator = async (indicatorId, indicatorName) => {
    if (!window.confirm(`Tem certeza que deseja excluir o indicador template "${indicatorName}"? Esta ação não pode ser desfeita.`)) {
      return
    }

    try {
      await deleteIndicator(indicatorId)
      await loadData()
    } catch (error) {
      console.error('Error deleting indicator:', error)
      alert('Falha ao excluir indicador')
    }
  }

  const handleCreateEntrepreneur = async () => {
    if (!newEntrepreneurName.trim()) return
    try {
      const newEntrepreneur = await createEntrepreneur({
        name: newEntrepreneurName.trim(),
        project_id: parseInt(projectId)
      })
      setEntrepreneurs([...entrepreneurs, newEntrepreneur])
      setCompanyForm({ ...companyForm, entrepreneur_id: newEntrepreneur.id })
      setNewEntrepreneurName('')
      setShowEntrepreneurModal(false)
    } catch (error) {
      console.error('Error creating entrepreneur:', error)
      alert('Falha ao criar empreendedor')
    }
  }

  const handleCreateCompany = async (e) => {
    e.preventDefault()
    try {
      const companyData = { ...companyForm }
      if (companyData.entrepreneur_id === '' || companyData.entrepreneur_id === 'new') {
        companyData.entrepreneur_id = null
      } else if (companyData.entrepreneur_id) {
        companyData.entrepreneur_id = parseInt(companyData.entrepreneur_id)
      }
      await createCompany({ ...companyData, project_id: parseInt(projectId) })
      setShowCompanyModal(false)
      setCompanyForm({ name: '', entrepreneur_id: null, is_formal_company: false, description: '' })
      setNewEntrepreneurName('')
      await loadData()
    } catch (error) {
      console.error('Error creating company:', error)
      alert('Falha ao criar empresa')
    }
  }

  const handleFileUpload = async (file) => {
    if (!file) return
    try {
      setUploading(true)
      const companyId = uploadCompany ? parseInt(uploadCompany) : null
      // Note: meetingData support needs to be added to the API
      await uploadTranscription(projectId, file, companyId)
      setUploadCompany('')
      setMeetingForm({ meeting_date: '', participants: '', meeting_type: '' })
      setShowMeetingForm(false)
      setShowUploadArea(false)
      await loadData()
      alert('Transcrição enviada com sucesso! A IA está processando os indicadores.')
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

  if (!project || !projectReport) {
    return <div className="text-center py-12">Carregando...</div>
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Dashboard</h1>
        <p className="text-gray-600">{project.name} - Relatórios e Análises</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Filtrar por Empresa
              </label>
              <select
                value={selectedCompany || ''}
                onChange={(e) => setSelectedCompany(e.target.value ? parseInt(e.target.value) : null)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Todas as empresas</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name} {company.entrepreneur && `- ${company.entrepreneur.name}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Filtrar por Sessão de Consultoria
              </label>
              <select
                value={selectedMeeting?.id || ''}
                onChange={(e) => {
                  const meetingId = e.target.value ? parseInt(e.target.value) : null
                  setSelectedMeeting(meetings.find(m => m.id === meetingId) || null)
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Todas as sessões</option>
                {meetings.map((meeting) => (
                  <option key={meeting.id} value={meeting.id}>
                    {meeting.meeting_date 
                      ? new Date(meeting.meeting_date).toLocaleDateString('pt-BR')
                      : meeting.filename} {meeting.company && `- ${meeting.company.name}`}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => {
                setShowUploadArea(true)
                setShowMeetingForm(true)
              }}
              className="px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-md hover:bg-purple-700 transition-colors whitespace-nowrap"
            >
              📤 Subir Transcrição
            </button>
            <button
              onClick={() => navigate(`/projects/${projectId}/transcriptions`)}
              className="px-4 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-md hover:bg-gray-200 transition-colors whitespace-nowrap"
            >
              📋 Ver Transcrições
            </button>
          </div>
        </div>
      </div>

      {/* Upload Area (when shown) */}
      {showUploadArea && (
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold">Enviar Transcrição</h3>
            <button
              onClick={() => {
                setShowUploadArea(false)
                setShowMeetingForm(false)
                setMeetingForm({ meeting_date: '', participants: '', meeting_type: '' })
                setUploadCompany('')
              }}
              className="text-gray-500 hover:text-gray-700"
            >
              ✕
            </button>
          </div>

          {/* Meeting Information Form */}
          {showMeetingForm && (
            <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <h4 className="font-semibold text-gray-900 mb-4">Informações da Reunião</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Data da Reunião *
                  </label>
                  <input
                    type="date"
                    required
                    value={meetingForm.meeting_date}
                    onChange={(e) => setMeetingForm({ ...meetingForm, meeting_date: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Vincular a Empresa/Empreendedor
                  </label>
                  <select
                    value={uploadCompany}
                    onChange={(e) => setUploadCompany(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Nenhuma</option>
                    {companies.map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.name} {company.entrepreneur && `- ${company.entrepreneur.name}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Participantes
                  </label>
                  <input
                    type="text"
                    value={meetingForm.participants}
                    onChange={(e) => setMeetingForm({ ...meetingForm, participants: e.target.value })}
                    placeholder="Ex: João, Maria, Pedro"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tipo de Reunião
                  </label>
                  <input
                    type="text"
                    value={meetingForm.meeting_type}
                    onChange={(e) => setMeetingForm({ ...meetingForm, meeting_type: e.target.value })}
                    placeholder="Ex: Acompanhamento, Mentoria, Revisão"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <button
                onClick={() => setShowMeetingForm(false)}
                className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 text-sm"
              >
                Continuar para Upload →
              </button>
            </div>
          )}

          {/* File Upload Area */}
          {!showMeetingForm && (
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-lg p-8 text-center ${
                dragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
              }`}
            >
              <input
                type="file"
                id="file-upload"
                onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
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
          )}
        </div>
      )}

      {/* Aggregated Indicators View - Grouped by Company */}
      {getFilteredCompanies().length > 0 ? (
        <div className="space-y-6">
          {getFilteredCompanies().map((company) => {
            const companyIndicators = getCompanyIndicators(company.id)
            const indicatorsByType = {
              company_growth: companyIndicators.filter(ind => ind.template.indicator_type === 'company_growth'),
              entrepreneur_development: companyIndicators.filter(ind => ind.template.indicator_type === 'entrepreneur_development'),
              project: companyIndicators.filter(ind => ind.template.indicator_type === 'project')
            }

            return (
              <div key={company.id} className="bg-white rounded-lg shadow p-6">
                <div className="mb-4">
                  <h2 className="text-2xl font-semibold text-gray-900">
                    {company.name}
                    {company.entrepreneur && (
                      <span className="text-lg font-normal text-gray-600 ml-2">
                        - {company.entrepreneur.name}
                      </span>
                    )}
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Company Growth Indicators */}
                  {indicatorsByType.company_growth.length > 0 && (
                    <div>
                      <h3 className="text-lg font-semibold mb-3 text-blue-600">KPIs de Crescimento da Empresa</h3>
                      <div className="space-y-2">
                        {indicatorsByType.company_growth.map(({ template, value, hasValue }) => (
                          <div
                            key={template.id}
                            className={`border-l-4 pl-3 py-2 rounded ${
                              hasValue
                                ? 'border-blue-500 bg-blue-50'
                                : 'border-gray-300 bg-gray-50 opacity-60'
                            }`}
                          >
                            <div className="flex justify-between items-start">
                              <div className="flex-1">
                                <p className="font-medium text-gray-900">{template.name}</p>
                                {hasValue && value && (
                                  <div className="mt-1">
                                    {value.value !== null && (
                                      <p className="text-sm font-semibold text-blue-600">
                                        Valor: {value.value}
                                      </p>
                                    )}
                                    {value.text_value && (
                                      <p className="text-sm text-gray-600">{value.text_value}</p>
                                    )}
                                  </div>
                                )}
                                {!hasValue && (
                                  <p className="text-xs text-gray-500 mt-1">Sem valor registrado</p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Entrepreneur Development Indicators */}
                  {indicatorsByType.entrepreneur_development.length > 0 && (
                    <div>
                      <h3 className="text-lg font-semibold mb-3 text-green-600">KPIs de Desenvolvimento do Empreendedor</h3>
                      <div className="space-y-2">
                        {indicatorsByType.entrepreneur_development.map(({ template, value, hasValue }) => (
                          <div
                            key={template.id}
                            className={`border-l-4 pl-3 py-2 rounded ${
                              hasValue
                                ? 'border-green-500 bg-green-50'
                                : 'border-gray-300 bg-gray-50 opacity-60'
                            }`}
                          >
                            <div className="flex justify-between items-start">
                              <div className="flex-1">
                                <p className="font-medium text-gray-900">{template.name}</p>
                                {hasValue && value && (
                                  <div className="mt-1">
                                    {value.value !== null && (
                                      <p className="text-sm font-semibold text-green-600">
                                        Valor: {value.value}
                                      </p>
                                    )}
                                    {value.text_value && (
                                      <p className="text-sm text-gray-600">{value.text_value}</p>
                                    )}
                                  </div>
                                )}
                                {!hasValue && (
                                  <p className="text-xs text-gray-500 mt-1">Sem valor registrado</p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Project Indicators */}
                {indicatorsByType.project.length > 0 && (
                  <div className="mt-6">
                    <h3 className="text-lg font-semibold mb-3 text-purple-600">Indicadores do Projeto</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {indicatorsByType.project.map(({ template, value, hasValue }) => (
                        <div
                          key={template.id}
                          className={`border-l-4 pl-3 py-2 rounded ${
                            hasValue
                              ? 'border-purple-500 bg-purple-50'
                              : 'border-gray-300 bg-gray-50 opacity-60'
                          }`}
                        >
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <p className="font-medium text-gray-900">{template.name}</p>
                              {hasValue && value && (
                                <div className="mt-1">
                                  {value.value !== null && (
                                    <p className="text-sm font-semibold text-purple-600">
                                      Valor: {value.value}
                                    </p>
                                  )}
                                  {value.text_value && (
                                    <p className="text-sm text-gray-600">{value.text_value}</p>
                                  )}
                                </div>
                              )}
                              {!hasValue && (
                                <p className="text-xs text-gray-500 mt-1">Sem valor registrado</p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <p className="text-gray-500 mb-4">Nenhuma empresa encontrada. Crie uma empresa para começar.</p>
        </div>
      )}

      {/* Legacy Company Reports (keeping for now, can be removed later) */}
      {false && selectedCompany && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Company Growth KPIs */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">KPIs de Crescimento da Empresa</h2>
            {companyGrowthKPIs && companyGrowthKPIs.kpis.length > 0 ? (
              <div className="space-y-3">
                {companyGrowthKPIs.kpis.map((kpi) => (
                  <div key={kpi.id} className="border-l-4 border-blue-500 pl-4 py-2">
                    <p className="font-medium text-gray-900">{kpi.name}</p>
                    {kpi.value !== null && (
                      <p className="text-2xl font-bold text-blue-600 mt-1">{kpi.value}</p>
                    )}
                    {kpi.text_value && (
                      <p className="text-sm text-gray-600 mt-1">{kpi.text_value}</p>
                    )}
                    {kpi.category && (
                      <span className="inline-block mt-2 px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded">
                        {kpi.category}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-sm">Nenhum KPI de crescimento disponível</p>
            )}
          </div>

          {/* Entrepreneur Development KPIs */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">KPIs de Desenvolvimento do Empreendedor</h2>
            {entrepreneurKPIs && entrepreneurKPIs.kpis.length > 0 ? (
              <div className="space-y-3">
                {entrepreneurKPIs.kpis.map((kpi) => (
                  <div key={kpi.id} className="border-l-4 border-green-500 pl-4 py-2">
                    <p className="font-medium text-gray-900">{kpi.name}</p>
                    {kpi.value !== null && (
                      <p className="text-2xl font-bold text-green-600 mt-1">{kpi.value}</p>
                    )}
                    {kpi.text_value && (
                      <p className="text-sm text-gray-600 mt-1">{kpi.text_value}</p>
                    )}
                    {kpi.category && (
                      <span className="inline-block mt-2 px-2 py-1 text-xs bg-green-100 text-green-800 rounded">
                        {kpi.category}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-sm">Nenhum KPI de desenvolvimento disponível</p>
            )}
          </div>
        </div>
      )}

      {companies.length === 0 && (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <p className="text-gray-500">Nenhuma empresa/empreendedor disponível. Crie alguns na seção Organizar.</p>
        </div>
      )}


      {/* Create Company Modal */}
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
                <label className="block text-sm font-medium text-gray-700 mb-2">Empreendedor</label>
                <div className="flex gap-2">
                  <select
                    value={companyForm.entrepreneur_id || ''}
                    onChange={(e) => {
                      if (e.target.value === 'new') {
                        setShowEntrepreneurModal(true)
                      } else {
                        setCompanyForm({ ...companyForm, entrepreneur_id: e.target.value || null })
                      }
                    }}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Nenhum</option>
                    {entrepreneurs.map((entrepreneur) => (
                      <option key={entrepreneur.id} value={entrepreneur.id}>
                        {entrepreneur.name}
                      </option>
                    ))}
                    <option value="new">+ Criar novo empreendedor</option>
                  </select>
                </div>
              </div>
              {showEntrepreneurModal && (
                <div className="mb-4 p-4 bg-gray-50 rounded-md border border-gray-200">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nome do Novo Empreendedor</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newEntrepreneurName}
                      onChange={(e) => setNewEntrepreneurName(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleCreateEntrepreneur()
                        }
                      }}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Digite o nome"
                    />
                    <button
                      type="button"
                      onClick={handleCreateEntrepreneur}
                      className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                    >
                      Criar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowEntrepreneurModal(false)
                        setNewEntrepreneurName('')
                        setCompanyForm({ ...companyForm, entrepreneur_id: null })
                      }}
                      className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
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
                    setCompanyForm({ name: '', entrepreneur_id: null, is_formal_company: false, description: '' })
                    setNewEntrepreneurName('')
                    setShowEntrepreneurModal(false)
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

export default Dashboard

