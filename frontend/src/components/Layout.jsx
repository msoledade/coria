import { Link, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { getProject } from '../api/projects'
import { useActionButtons } from '../contexts/ActionButtonsContext'

const Layout = ({ children }) => {
  const location = useLocation()
  const [project, setProject] = useState(null)
  const { actionButtons } = useActionButtons()
  
  // Extract projectId from pathname since Layout is outside Routes
  const pathMatch = location.pathname.match(/\/projects\/(\d+)/)
  const projectId = pathMatch ? pathMatch[1] : null
  
  const isProjectsPage = location.pathname === '/projects'

  useEffect(() => {
    if (projectId) {
      getProject(projectId)
        .then(setProject)
        .catch(console.error)
    } else {
      setProject(null)
    }
  }, [projectId])

  // Get current page name from path
  const getCurrentPageName = () => {
    if (location.pathname.includes('/transcriptions')) {
      return 'Transcrições'
    }
    if (location.pathname.includes('/indicators')) {
      return 'Indicadores'
    }
    if (location.pathname.includes('/dashboard')) {
      return 'Dashboard'
    }
    return null
  }

  const currentPageName = getCurrentPageName()
  const showSecondaryNav = projectId && !isProjectsPage

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link 
                to="/projects" 
                className="flex items-center px-2 py-2 text-xl font-bold text-gray-900 hover:text-blue-600 transition-colors"
              >
                CorIA
              </Link>
              {!isProjectsPage && (
                <Link
                  to="/projects"
                  className="ml-6 flex items-center px-3 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
                >
                  Projetos
                </Link>
              )}
            </div>
          </div>
        </div>
      </nav>
      
      {/* Secondary Navigation */}
      {showSecondaryNav && (
        <div className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center">
              <nav className="flex space-x-8" aria-label="Secondary navigation">
                <Link
                  to={`/projects/${projectId}/dashboard`}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    location.pathname.includes('/dashboard')
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Dashboard
                </Link>
                <Link
                  to={`/projects/${projectId}/transcriptions`}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    location.pathname.includes('/transcriptions')
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Transcrições
                </Link>
                <Link
                  to={`/projects/${projectId}/indicators`}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    location.pathname.includes('/indicators')
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Indicadores
                </Link>
              </nav>
              {actionButtons && (
                <div className="flex items-center space-x-3">
                  {actionButtons}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  )
}

export default Layout

