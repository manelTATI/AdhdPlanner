// Tiny debug line showing sync state. Helps with the Phase 0 sync test.
import { useStatus } from '@powersync/react';
import { Text } from 'react-native';

import { theme } from '@/sync/legacyTheme';

export function SyncStatusLine() {
  const status = useStatus();
  const flow = status.dataFlowStatus;

  let label = status.connected ? 'Online · synced' : status.connecting ? 'Connecting…' : 'Offline · saved on this device';
  if (flow.uploading) label = 'Uploading…';
  else if (flow.downloading) label = 'Downloading…';

  const err = flow.uploadError ?? flow.downloadError;
  return (
    <Text style={{ color: err ? theme.danger : theme.muted, fontSize: 12 }}>
      {label}
      {err ? ` · error: ${err.message}` : ''}
    </Text>
  );
}
