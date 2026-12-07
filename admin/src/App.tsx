import { BrowserRouter } from 'react-router'
import { AdminProviders } from './AdminProviders.tsx'
import { AdminRoutes } from './AdminRoutes.tsx'

export function App() {
  return (
    <BrowserRouter>
      <AdminProviders>
        <AdminRoutes />
      </AdminProviders>
    </BrowserRouter>
  )
}
