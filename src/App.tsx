import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import AIAssistantContainer from './features/ai/AIAssistantContainer';
import DashboardContainer from './features/dashboard/DashboardContainer';
import IntegrationsContainer from './features/integrations/IntegrationsContainer';
import PomodoroContainer from './features/pomodoro/PomodoroContainer';
import StudyRoomsContainer from './features/rooms/StudyRoomsContainer';
import ScheduleContainer from './features/schedule/ScheduleContainer';
import SettingsContainer from './features/settings/SettingsContainer';
import StatsContainer from './features/stats/StatsContainer';
import TaskListContainer from './features/tasks/TaskListContainer';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardContainer />} />
        <Route path="jadwal" element={<ScheduleContainer />} />
        <Route path="tugas" element={<TaskListContainer />} />
        <Route path="pomodoro" element={<PomodoroContainer />} />
        <Route path="ruang-belajar" element={<StudyRoomsContainer />} />
        <Route path="progres" element={<StatsContainer />} />
        <Route path="asisten" element={<AIAssistantContainer />} />
        <Route path="integrasi" element={<IntegrationsContainer />} />
        <Route path="pengaturan" element={<SettingsContainer />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
