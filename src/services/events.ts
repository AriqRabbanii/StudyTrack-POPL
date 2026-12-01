export const LOCAL_CHANGE_EVENT = 'studytrack:local-change';
export const DATA_CHANGED_EVENT = 'studytrack:data-changed';

export function emitLocalChange(scope: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(LOCAL_CHANGE_EVENT, { detail: { scope } }));
}

export function emitDataChanged(scope = 'cloud'): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT, { detail: { scope } }));
}
