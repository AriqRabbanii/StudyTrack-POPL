import { useCallback, useEffect, useState } from 'react';
import { scheduleService } from '../services';
import { DATA_CHANGED_EVENT, LOCAL_CHANGE_EVENT } from '../services/events';
import type { Course, CourseInput } from '../types';

export function useSchedule() {
  const [courses, setCourses] = useState<Course[]>(() => scheduleService.getAll());

  const refresh = useCallback(() => setCourses(scheduleService.getAll()), []);

  useEffect(() => {
    const onData = () => refresh();
    window.addEventListener(DATA_CHANGED_EVENT, onData);
    window.addEventListener(LOCAL_CHANGE_EVENT, onData);
    return () => {
      window.removeEventListener(DATA_CHANGED_EVENT, onData);
      window.removeEventListener(LOCAL_CHANGE_EVENT, onData);
    };
  }, [refresh]);

  const addCourse = useCallback(
    (input: CourseInput) => {
      scheduleService.add(input);
      refresh();
    },
    [refresh],
  );

  const updateCourse = useCallback(
    (id: string, input: CourseInput) => {
      scheduleService.update(id, input);
      refresh();
    },
    [refresh],
  );

  const removeCourse = useCallback(
    (id: string) => {
      scheduleService.remove(id);
      refresh();
    },
    [refresh],
  );

  return { courses, addCourse, updateCourse, removeCourse };
}
