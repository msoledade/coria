import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getProject } from '../api/projects'
import { getIndicators, createIndicator, deleteIndicator } from '../api/indicators'

const FeedIndicators = () => {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const [project, setProject] = useState(null)
  const [indicators, setIndicators] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    indicator_type: 'company_growth',
    category: '',
    description: '',
    extraction_query: '',
    is_template: true
  })

  useEffect(() => {
    loadData()
  }, [projectId])

  const loadData = async () => {
    try {
      const [projectData, indicatorsData] = await Promise.all([
        getProject(projectId),
        getIndicators(projectId, null, null, null, true) // Only load templates
      ])
      setProject(projectData)
      setIndicators(indicatorsData)
    } catch (error) {
      console.error('Error loading data:', error)
    }
  }

  const handleCreateIndicator = async (e) => {
    e.preventDefault()
    try {
      const indicatorData = {
        ...formData,
        project_id: parseInt(projectId),
        is_template: true, // Sempre criar como template
        company_id: null, // Templates não têm empresa
        transcription_id: null, // Templates não têm transcrição
        value: null, // Templates não têm valores
        text_value: null
      }
      await createIndicator(indicatorData)
      setShowModal(false)
      setFormData({
        name: '',
        indicator_type: 'company_growth',
        category: '',
        description: '',
        extraction_query: '',
        is_template: true
      })
      await loadData()
    } catch (error) {
      console.error('Error creating indicator:', error)
      alert('Falha ao criar indicador')
    }
  }

  const getIndicatorsByType = (type) => {
    return indicators.filter(ind => ind.indicator_type === type)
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

  if (!project) {
    return <div className="text-center py-12">Carregando...</div>
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Definir Indicadores (KPIs)</h1>
        <p className="text-gray-600">Passo 2: Defina indicadores que serão extraídos automaticamente das transcrições</p>
      </div>

      <div className="mb-4 flex justify-between items-center">
        <button
          onClick={() => setShowModal(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
        >
          + Novo Indicador
        </button>
        <button
          onClick={() => navigate(`/projects/${projectId}/upload`)}
          className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
        >
          Continuar para Enviar Transcrições →
        </button>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
        <p className="text-sm text-blue-800">
          <strong>💡 Dica:</strong> Estes são modelos de indicadores do projeto. Todos os indicadores definidos aqui serão aplicados a todas as empresas/empreendedores do projeto. Quando você enviar transcrições, a IA extrairá automaticamente valores para estes indicadores usando busca semântica e correspondência de palavras-chave.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">KPIs de Crescimento da Empresa</h2>
          {getIndicatorsByType('company_growth').length === 0 ? (
            <p className="text-gray-500 text-sm">Nenhum indicador definido ainda</p>
          ) : (
            <div className="space-y-2">
              {getIndicatorsByType('company_growth').map((indicator) => (
                <div key={indicator.id} className="border-l-4 border-blue-500 pl-3 py-2 bg-blue-50 rounded flex justify-between items-start">
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{indicator.name}</p>
                    {indicator.description && <p className="text-sm text-gray-600 mt-1">{indicator.description}</p>}
                    {indicator.extraction_query && (
                      <p className="text-xs text-gray-500 mt-1">Consulta: "{indicator.extraction_query}"</p>
                    )}
                    {indicator.category && <span className="text-xs text-gray-500">{indicator.category}</span>}
                  </div>
                  <button
                    onClick={() => handleDeleteIndicator(indicator.id, indicator.name)}
                    className="ml-2 bg-red-600 text-white px-2 py-1 rounded hover:bg-red-700 text-sm transition-colors"
                    title="Excluir indicador"
                  >
                    🗑️
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">KPIs de Desenvolvimento do Empreendedor</h2>
          {getIndicatorsByType('entrepreneur_development').length === 0 ? (
            <p className="text-gray-500 text-sm">Nenhum indicador definido ainda</p>
          ) : (
            <div className="space-y-2">
              {getIndicatorsByType('entrepreneur_development').map((indicator) => (
                <div key={indicator.id} className="border-l-4 border-green-500 pl-3 py-2 bg-green-50 rounded flex justify-between items-start">
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{indicator.name}</p>
                    {indicator.description && <p className="text-sm text-gray-600 mt-1">{indicator.description}</p>}
                    {indicator.extraction_query && (
                      <p className="text-xs text-gray-500 mt-1">Consulta: "{indicator.extraction_query}"</p>
                    )}
                    {indicator.category && <span className="text-xs text-gray-500">{indicator.category}</span>}
                  </div>
                  <button
                    onClick={() => handleDeleteIndicator(indicator.id, indicator.name)}
                    className="ml-2 bg-red-600 text-white px-2 py-1 rounded hover:bg-red-700 text-sm transition-colors"
                    title="Excluir indicador"
                  >
                    🗑️
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg shadow p-6 md:col-span-2">
          <h2 className="text-xl font-semibold mb-4">Indicadores do Projeto</h2>
          {getIndicatorsByType('project').length === 0 ? (
            <p className="text-gray-500 text-sm">Nenhum indicador definido ainda</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {getIndicatorsByType('project').map((indicator) => (
                <div key={indicator.id} className="border-l-4 border-purple-500 pl-3 py-2 bg-purple-50 rounded flex justify-between items-start">
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{indicator.name}</p>
                    {indicator.description && <p className="text-sm text-gray-600 mt-1">{indicator.description}</p>}
                    {indicator.extraction_query && (
                      <p className="text-xs text-gray-500 mt-1">Consulta: "{indicator.extraction_query}"</p>
                    )}
                  </div>
                  <button
                    onClick={() => handleDeleteIndicator(indicator.id, indicator.name)}
                    className="ml-2 bg-red-600 text-white px-2 py-1 rounded hover:bg-red-700 text-sm transition-colors"
                    title="Excluir indicador"
                  >
                    🗑️
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4">Criar Indicador</h2>
            <form onSubmit={handleCreateIndicator}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Nome *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Tipo de Indicador *</label>
                <select
                  required
                  value={formData.indicator_type}
                  onChange={(e) => setFormData({ ...formData, indicator_type: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="company_growth">Crescimento da Empresa</option>
                  <option value="entrepreneur_development">Desenvolvimento do Empreendedor</option>
                  <option value="project">Projeto</option>
                </select>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Categoria</label>
                <input
                  type="text"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="ex: Financeiro, Marketing, Operações"
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Descrição</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows="3"
                  placeholder="O que este indicador mede"
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Consulta de Extração (Opcional)
                  <span className="text-xs text-gray-500 ml-2">A IA usará isso para encontrar conteúdo relevante</span>
                </label>
                <input
                  type="text"
                  value={formData.extraction_query}
                  onChange={(e) => setFormData({ ...formData, extraction_query: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="ex: 'receita', 'vendas', 'satisfação do cliente'"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Deixe vazio para usar o nome do indicador. Isso ajuda a IA a encontrar seções relevantes nas transcrições.
                </p>
              </div>
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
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

export default FeedIndicators

