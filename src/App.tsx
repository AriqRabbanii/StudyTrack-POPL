import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import DashboardContainer from './features/dashboard/DashboardContainer';
import PomodoroContainer from './features/pomodoro/PomodoroContainer';
import ScheduleContainer from './features/schedule/ScheduleContainer';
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
        <Route path="progres" element={<StatsContainer />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
