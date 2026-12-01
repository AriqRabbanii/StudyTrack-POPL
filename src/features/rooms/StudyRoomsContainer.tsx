import { useCallback, useEffect, useState } from 'react';
import { useCloudSync } from '../../hooks/useCloudSync';
import { useStudyRoom } from '../../hooks/useStudyRoom';
import { studyRoomService } from '../../services/StudyRoomService';
import type { RoomSummary } from '../../types';
import StudyRoomsView from './StudyRoomsView';

export default function StudyRoomsContainer() {
  const cloud = useCloudSync();
  const study = useStudyRoom(cloud.user?.name);
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [roomsError, setRoomsError] = useState<string | null>(null);

  const refreshRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const rooms = await studyRoomService.listRooms();
      setPublicRooms(rooms);
      setRoomsError(null);
    } catch (err) {
      setRoomsError(err instanceof Error ? err.message : 'Gagal memuat ruang publik.');
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    if (study.room) return undefined;
    void refreshRooms();
    const interval = window.setInterval(() => {
      void refreshRooms();
    }, 20_000);
    return () => window.clearInterval(interval);
  }, [refreshRooms, study.room]);

  return (
    <StudyRoomsView
      room={study.room}
      isHost={study.isHost}
      connection={study.connection}
      error={study.error ?? roomsError}
      busy={study.busy}
      completion={study.completion}
      displayName={study.displayName}
      publicRooms={publicRooms}
      loadingRooms={loadingRooms}
      onDisplayNameChange={study.setDisplayName}
      onCreateRoom={study.createRoom}
      onJoinRoom={study.joinRoom}
      onLeaveRoom={study.leaveRoom}
      onTimerAction={study.sendTimer}
      onSendChat={study.sendChat}
      onRefreshRooms={refreshRooms}
      onClearError={study.clearError}
      onClearCompletion={study.clearCompletion}
    />
  );
}
