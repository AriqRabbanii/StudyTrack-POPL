import { useCallback, useState } from 'react';
import { scheduleService } from '../services';
import type { Course, CourseInput } from '../types';

export function useSchedule() {
  const [courses, setCourses] = useState<Course[]>(() => scheduleService.getAll());

  const refresh = useCallback(() => setCourses(scheduleService.getAll()), []);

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
