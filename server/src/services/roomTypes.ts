export type PomodoroMode = 'fokus' | 'istirahat';

export interface RoomSettings {
  focusMinutes: number;
  breakMinutes: number;
}

export interface RoomTimerState {
  mode: PomodoroMode;
  running: boolean;
  durationSeconds: number;
  remainingSeconds: number;
  endsAt: number | null;
  round: number;
  updatedAt: number;
}

export interface RoomMember {
  id: string;
  name: string;
  color: string;
  isHost: boolean;
  joinedAt: number;
}

export interface RoomChatMessage {
  id: string;
  participantId: string;
  name: string;
  text: string;
  createdAt: number;
  system?: boolean;
}

export interface RoomState {
  code: string;
  name: string;
  hostId: string;
  createdAt: number;
  members: RoomMember[];
  timer: RoomTimerState;
  settings: RoomSettings;
  messages: RoomChatMessage[];
}

export interface RoomParticipant {
  id: string;
  name: string;
}
