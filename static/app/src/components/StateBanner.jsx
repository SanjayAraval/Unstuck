// Integrations: I3 (Forge Custom UI presentational component)

import React from 'react';

export function StateBanner({ tone = 'info', children }) {
  if (!children) {
    return null;
  }
  return (
    <div className={`banner banner-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
