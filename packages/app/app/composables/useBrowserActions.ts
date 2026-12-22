export function useBrowserActions() {
  function openExternalUrl(url: string) {
    if (!import.meta.client) return { success: false, error: 'Browser unavailable' }
    const opened = window.open(url, '_blank', 'noopener,noreferrer')
    return opened
      ? { success: true }
      : { success: false, error: 'The browser blocked the new tab' }
  }

  function saveFile(blob: Blob, defaultFileName: string) {
    if (!import.meta.client) return { success: false, error: 'Browser unavailable' }
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = defaultFileName
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    return { success: true }
  }

  return { openExternalUrl, saveFile }
}
