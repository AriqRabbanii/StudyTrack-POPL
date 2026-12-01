import { useEffect, useState } from 'react';
import { DATA_CHANGED_EVENT, LOCAL_CHANGE_EVENT } from '../services/events';

/** Menghasilkan versi data yang berubah saat cloud sync atau mutasi lokal terjadi. */
export function useDataVersion(): number {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const bump = () => setVersion((value) => value + 1);
    window.addEventListener(DATA_CHANGED_EVENT, bump);
    window.addEventListener(LOCAL_CHANGE_EVENT, bump);
    return () => {
      window.removeEventListener(DATA_CHANGED_EVENT, bump);
      window.removeEventListener(LOCAL_CHANGE_EVENT, bump);
    };
  }, []);

  return version;
}
