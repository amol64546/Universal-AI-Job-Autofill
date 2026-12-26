import { FieldMapping, JobDescription, ScanResult } from '../shared/types';
import { getSessionValue, setSessionValue } from './storage-adapter';

export interface PopupSessionState {
  url: string;
  activeTab: string;
  scanResult: ScanResult | null;
  mappings: FieldMapping[];
  jobDescription: JobDescription | null;
  updatedAt: string;
}

function sessionKey(tabId: number): string {
  return `ujaf_popup_session_v2_${tabId}`;
}

export async function getPopupSession(tabId: number): Promise<PopupSessionState | null> {
  return getSessionValue<PopupSessionState | null>(sessionKey(tabId), null);
}

export async function savePopupSession(tabId: number, state: PopupSessionState): Promise<void> {
  await setSessionValue(sessionKey(tabId), state);
}
