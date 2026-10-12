import { useEffect, useMemo, useState } from 'react';
import Modal from '../../components/Modal';
import { useSchedule } from '../../hooks/useSchedule';
import type { Course, CourseInput, Weekday } from '../../types';
import { minutesNow, timeToMinutes } from '../../utils/date';
import CourseForm from './CourseForm';
import ScheduleView from './ScheduleView';

const DAY_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export default function ScheduleContainer() {
  const { courses, addCourse, updateCourse, removeCourse } = useSchedule();
  const [editing, setEditing] = useState<Course | 'new' | null>(null);
  const [now, setNow] = useState(minutesNow());

  useEffect(() => {
    const id = window.setInterval(() => setNow(minutesNow()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const todayDay = new Date().getDay() as Weekday;

  const days = useMemo(
    () =>
      DAY_ORDER.map((day) => ({
        day,
        courses: courses
          .filter((c) => c.day === day)
          .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)),
      })),
    [courses],
  );

  const ongoing = courses.find(
    (c) => c.day === todayDay && timeToMinutes(c.start) <= now && now < timeToMinutes(c.end),
  );

  const handleSubmit = (input: CourseInput) => {
    if (editing && editing !== 'new') updateCourse(editing.id, input);
    else addCourse(input);
    setEditing(null);
  };

  const handleDelete = (course: Course) => {
    if (window.confirm(`Hapus mata kuliah "${course.name}"?`)) removeCourse(course.id);
  };

  return (
    <>
      <ScheduleView
        days={days}
        todayDay={todayDay}
        ongoingId={ongoing?.id ?? null}
        isEmpty={courses.length === 0}
        onAdd={() => setEditing('new')}
        onEdit={setEditing}
        onDelete={handleDelete}
      />
      {editing && (
        <Modal
          title={editing === 'new' ? 'Tambah mata kuliah' : 'Ubah mata kuliah'}
          onClose={() => setEditing(null)}
        >
          <CourseForm
            initial={editing === 'new' ? undefined : editing}
            onSubmit={handleSubmit}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </>
  );
}
