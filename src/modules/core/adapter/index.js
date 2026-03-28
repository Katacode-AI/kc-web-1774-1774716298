// Adapter interface — all adapters must implement this shape
let _adapter = null

export function setAdapter(adapter) {
  _adapter = adapter
}

export function getAdapter() {
  if (!_adapter) throw new Error('No adapter configured. Call setAdapter() in your app entry point.')
  return _adapter
}
