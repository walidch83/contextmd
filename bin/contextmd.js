#!/usr/bin/env node
import('../dist/index.js').catch(err => {
  console.error('contextmd failed to start:', err.message)
  process.exit(1)
})
