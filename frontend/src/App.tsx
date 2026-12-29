import { Navigate, Route, Routes } from 'react-router-dom';
import { SiteRouter } from './views/components/SiteRouter';
import { HomePage } from './views/pages/HomePage';
import { EstruturaPage } from './views/pages/EstruturaPage';
import { QuemSomosPage } from './views/pages/QuemSomosPage';
import { SpacesOverview } from './views/components/SpacesOverview';
import { ComingSoonPanel } from './views/components/ComingSoonPanel';
import { AgendaPanel } from './views/components/AgendaPanel';
import { ReservaPanel } from './views/components/ReservaPanel';
import { AdminPage } from './views/pages/AdminPage';
import { AdminReservationsPage } from './views/pages/AdminReservationsPage';
import { AdminSpacesPage } from './views/pages/AdminSpacesPage';
import { AdminUsersPage } from './views/pages/AdminUsersPage';
import { AdminIdeasPage } from './views/pages/AdminIdeasPage';
import { AdminOverview } from './views/components/admin/AdminOverview';
import { AdminPlannedModule } from './views/components/admin/AdminPlannedModule';
import { ProfilePage } from './views/pages/ProfilePage';
import { MyReservationsPage } from './views/pages/MyReservationsPage';
import { ParceirosPage } from './views/pages/ParceirosPage';
import { BancoIdeiasPage } from './views/pages/BancoIdeiasPage';
import { ContatoPage } from './views/pages/ContatoPage';
import { EventosPage } from './views/pages/EventosPage';
import { EventoPage } from './views/pages/EventoPage';
import { IndicadoresPage } from './views/pages/IndicadoresPage';
import { AirQualityPanel } from './views/components/AirQualityPanel';
import { IndicadorComingSoonPanel } from './views/components/IndicadorComingSoonPanel';

export default function App() {
  return (
    <SiteRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/quem-somos" element={<QuemSomosPage />} />
        <Route path="/parceiros" element={<ParceirosPage />} />
        <Route path="/banco-de-ideias" element={<BancoIdeiasPage />} />
        <Route path="/contato" element={<ContatoPage />} />
        <Route path="/eventos" element={<EventosPage />} />
        <Route path="/eventos/:eventId" element={<EventoPage />} />
        <Route path="/indicadores" element={<IndicadoresPage />}>
          <Route index element={<AirQualityPanel />} />
          <Route
            path="imoveis-ociosos"
            element={<IndicadorComingSoonPanel itemId="imoveis-ociosos" />}
          />
          <Route
            path="economia-criativa"
            element={<IndicadorComingSoonPanel itemId="economia-criativa" />}
          />
        </Route>
        <Route path="/estacoes" element={<Navigate to="/indicadores" replace />} />
        <Route path="/meus-dados" element={<ProfilePage />} />
        <Route path="/minhas-reservas" element={<MyReservationsPage />} />
        <Route path="/admin" element={<AdminPage />}>
          <Route index element={<AdminOverview />} />
          <Route path="reservas" element={<AdminReservationsPage />} />
          <Route path="espacos" element={<AdminSpacesPage />} />
          <Route path="usuarios" element={<AdminUsersPage />} />
          <Route path="ideias" element={<AdminIdeasPage />} />
          <Route path=":moduleId" element={<AdminPlannedModule />} />
        </Route>
        <Route path="/estrutura" element={<EstruturaPage />}>
          <Route index element={<SpacesOverview />} />
          <Route path="agenda" element={<AgendaPanel />} />
          <Route path="reserva" element={<ReservaPanel />} />
          <Route path="como-funciona" element={<ComingSoonPanel itemId="como-funciona" />} />
          <Route path="duvidas" element={<ComingSoonPanel itemId="duvidas" />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </SiteRouter>
  );
}
