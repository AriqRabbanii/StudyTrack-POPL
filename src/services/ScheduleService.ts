import type { Course, Weekday } from '../types';
import { timeToMinutes } from '../utils/date';
import { BaseService } from './BaseService';
import { seedCourses } from './seed';

export class ScheduleService extends BaseService<Course> {
  constructor() {
    super('studytrack:courses', seedCourses);
  }

  getByDay(day: Weekday): Course[] {
    return this.getAll()
      .filter((course) => course.day === day)
      .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  }
}
