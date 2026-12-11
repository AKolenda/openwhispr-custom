import { useEffect, useSyncExternalStore } from "react";
import {
  createEscapePreferenceClient,
  type EscapeCancellationApi,
} from "../services/escapeCancellationPreference";

// Read the preload bridge when it is used, not when this module loads.
const currentBridge = () =>
  typeof window === "undefined"
    ? undefined
    : (window.electronAPI as unknown as Partial<EscapeCancellationApi> | undefined);
const bridge: Partial<EscapeCancellationApi> = {
  get getEscapeCancelsDictation() {
    return currentBridge()?.getEscapeCancelsDictation;
  },
  get setEscapeCancelsDictation() {
    return currentBridge()?.setEscapeCancelsDictation;
  },
  get onEscapeCancelsDictationChanged() {
    return currentBridge()?.onEscapeCancelsDictationChanged;
  },
};
const client = createEscapePreferenceClient(bridge);

// Event handlers read the current value directly, rather than a stale render.
export const getEscapeCancellationEnabled = () => client.getSnapshot().enabled;

export function useEscapeCancellation() {
  const snapshot = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  useEffect(() => client.connect(), []);
  return { ...snapshot, setEnabled: client.setEnabled };
}
