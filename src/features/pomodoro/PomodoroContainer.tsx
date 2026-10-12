import { useMemo } from 'react';
import { usePomodoro } from '../../hooks/usePomodoro';
import { useTasks } from '../../hooks/useTasks';
import PomodoroView from './PomodoroView';

export default function PomodoroContainer() {
  const pomodoro = usePomodoro();
  const { tasks } = useTasks();
  const pendingTasks = useMemo(() => tasks.filter((t) => t.status !== 'selesai'), [tasks]);

  return (
    <PomodoroView
      mode={pomodoro.mode}
      running={pomodoro.running}
      remaining={pomodoro.remaining}
      total={pomodoro.total}
      settings={pomodoro.settings}
      taskId={pomodoro.taskId}
      tasks={pendingTasks}
      todayMinutes={pomodoro.todayMinutes}
      todaySessions={pomodoro.todaySessions}
      onStart={pomodoro.start}
      onPause={pomodoro.pause}
      onReset={pomodoro.reset}
      onSwitchMode={pomodoro.switchMode}
      onTaskChange={pomodoro.setTaskId}
      onSettingsChange={pomodoro.updateSettings}
    />
  );
}
