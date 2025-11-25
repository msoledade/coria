import { createContext, useContext, useState } from 'react'

const ActionButtonsContext = createContext()

export const useActionButtons = () => {
  const context = useContext(ActionButtonsContext)
  if (!context) {
    return { actionButtons: null, setActionButtons: () => {} }
  }
  return context
}

export const ActionButtonsProvider = ({ children }) => {
  const [actionButtons, setActionButtons] = useState(null)

  return (
    <ActionButtonsContext.Provider value={{ actionButtons, setActionButtons }}>
      {children}
    </ActionButtonsContext.Provider>
  )
}

