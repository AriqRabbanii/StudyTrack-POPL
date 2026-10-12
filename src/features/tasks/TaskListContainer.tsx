import { useMemo, useState } from 'react';
import Modal from '../../components/Modal';
import { useSchedule } from '../../hooks/useSchedule';
import { useTasks } from '../../hooks/useTasks';
import type { Task, TaskInput, TaskPriority, TaskStatus } from '../../types';
import TaskForm from './TaskForm';
import TaskListView, { type SortBy, type StatusFilter } from './TaskListView';

const PRIORITY_WEIGHT: Record<TaskPriority, number> = { tinggi: 0, sedang: 1, rendah: 2 };

export default function TaskListContainer() {
  const { tasks, addTask, updateTask, setStatus, removeTask } = useTasks();
  const { courses } = useSchedule();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');
  const [courseFilter, setCourseFilter] = useState('semua');
  const [sortBy, setSortBy] = useState<SortBy>('deadline');
  const [editing, setEditing] = useState<Task | 'new' | null>(null);

  const visibleTasks = useMemo(() => {
    return tasks
      .filter((t) => statusFilter === 'semua' || t.status === statusFilter)
      .filter((t) => courseFilter === 'semua' || t.courseId === courseFilter)
      .sort((a, b) => {
        if (sortBy === 'prioritas') {
          const diff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
          if (diff !== 0) return diff;
        }
        return a.deadline.localeCompare(b.deadline);
      });
  }, [tasks, statusFilter, courseFilter, sortBy]);

  const handleSubmit = (input: TaskInput) => {
    if (editing && editing !== 'new') updateTask(editing.id, input);
    else addTask(input);
    setEditing(null);
  };

  const handleDelete = (task: Task) => {
    if (window.confirm(`Hapus tugas "${task.title}"?`)) removeTask(task.id);
  };

  return (
    <>
      <TaskListView
        tasks={visibleTasks}
        courses={courses}
        totalCount={tasks.length}
        statusFilter={statusFilter}
        courseFilter={courseFilter}
        sortBy={sortBy}
        onStatusFilter={setStatusFilter}
        onCourseFilter={setCourseFilter}
        onSortBy={setSortBy}
        onAdd={() => setEditing('new')}
        onEdit={setEditing}
        onDelete={handleDelete}
        onStatusChange={(task: Task, status: TaskStatus) => setStatus(task.id, status)}
      />
      {editing && (
        <Modal title={editing === 'new' ? 'Tambah tugas' : 'Ubah tugas'} onClose={() => setEditing(null)}>
          <TaskForm
            initial={editing === 'new' ? undefined : editing}
            courses={courses}
            onSubmit={handleSubmit}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </>
  );
}
