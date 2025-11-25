import { BrowserRouter as Router, Routes, Route, Navigate, useParams } from 'react-router-dom'
import ProjectSelection from './pages/ProjectSelection'
import Dashboard from './pages/Dashboard'
import TranscriptionsPage from './pages/TranscriptionsPage'
import IndicatorsPage from './pages/IndicatorsPage'
import Layout from './components/Layout'
import { ActionButtonsProvider } from './contexts/ActionButtonsContext'

const RedirectToDashboard = () => {
  const { projectId } = useParams()
  return <Navigate to={`/projects/${projectId}/dashboard`} replace />
}

const RedirectToTranscriptions = () => {
  const { projectId } = useParams()
  return <Navigate to={`/projects/${projectId}/transcriptions`} replace />
}

function App() {
  return (
    <Router>
      <ActionButtonsProvider>
        <Layout>
          <Routes>
          <Route path="/" element={<Navigate to="/projects" replace />} />
          <Route path="/projects" element={<ProjectSelection />} />
          <Route path="/projects/:projectId/dashboard" element={<Dashboard />} />
          <Route path="/projects/:projectId/transcriptions" element={<TranscriptionsPage />} />
          <Route path="/projects/:projectId/indicators" element={<IndicatorsPage />} />
          {/* Legacy routes - redirect to new structure */}
          <Route path="/projects/:projectId/companies" element={<RedirectToDashboard />} />
          <Route path="/projects/:projectId/upload" element={<RedirectToDashboard />} />
          <Route path="/projects/:projectId/organize" element={<RedirectToTranscriptions />} />
          <Route path="/projects/:projectId/meetings" element={<RedirectToTranscriptions />} />
        </Routes>
      </Layout>
      </ActionButtonsProvider>
    </Router>
  )
}

export default App

