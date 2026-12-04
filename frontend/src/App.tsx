import { useState, type ComponentType } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AuthProvider } from './auth/AuthProvider';
import { RequireAuth } from './auth/RequireAuth';
import { ImportPage } from './pages/ImportPage';
import { InvestmentsPage } from './pages/InvestmentsPage';
import { LoginPage } from './pages/LoginPage';
import { MorePage } from './pages/MorePage';
import { PrivacyContext, syncMoneyHidden } from './privacy';
import { MovementsPage } from './pages/MovementsPage';
import { PanelPage } from './pages/PanelPage';
import { ReviewPage } from './pages/ReviewPage';
import { SettingsPage } from './pages/SettingsPage';
import { SetupPage } from './pages/SetupPage';
import { StartPage } from './pages/StartPage';

/**
 * Pantallas que necesitan sesión. Van como componentes (no como elementos ya creados) para que,
 * al pulsar el ojo, se vuelvan a pintar todas con el dinero visible u oculto (R.6i).
 */
const PRIVATE: { path: string; Page: ComponentType }[] = [
  { path: '/patrimonio', Page: PanelPage },
  { path: '/movimientos', Page: MovementsPage },
  { path: '/movimientos/importar', Page: ImportPage },
  { path: '/movimientos/revisar', Page: ReviewPage },
  { path: '/inversiones', Page: InvestmentsPage },
  { path: '/ajustes', Page: SettingsPage },
  { path: '/mas', Page: MorePage },
];

export default function App() {
  const [hidden, setHidden] = useState(true); // el dinero sale oculto al abrir
  syncMoneyHidden(hidden); // antes de pintar las pantallas, que formatean con él
  return (
    <PrivacyContext.Provider value={{ hidden, setHidden }}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<StartPage />} />
            <Route path="/bienvenida" element={<SetupPage />} />
            <Route path="/entrar" element={<LoginPage />} />
            {PRIVATE.map(({ path, Page }) => (
              <Route
                key={path}
                path={path}
                element={
                  <RequireAuth>
                    <Page />
                  </RequireAuth>
                }
              />
            ))}
            {/* Direcciones de las fases 1a y 1b, por si quedaron en el historial del navegador */}
            <Route path="/panel" element={<Navigate to="/patrimonio" replace />} />
            <Route path="/importar" element={<Navigate to="/movimientos/importar" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </PrivacyContext.Provider>
  );
}
