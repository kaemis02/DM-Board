/**
 * Shared, user-facing error helpers for browser uploads and local API calls.
 */

function extractErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const fetchError = error as {
      data?: { message?: string, statusMessage?: string }
      statusMessage?: string
      message?: string
    }
    return fetchError.data?.message
      || fetchError.data?.statusMessage
      || fetchError.statusMessage
      || fetchError.message
      || ''
  }
  if (error instanceof Error) return error.message
  return typeof error === 'string' ? error : ''
}

export function useErrorHandler() {
  const { t } = useI18n()
  const snackbarStore = useSnackbarStore()

  function showError(error: unknown, fallbackKey?: string) {
    const message = extractErrorMessage(error)
    snackbarStore.error(
      fallbackKey ? t(fallbackKey) : (message || t('common.error')),
      { persistent: true },
    )
  }

  function showUploadError(type: 'image' | 'pdf' | 'audio') {
    const keyMap = {
      image: 'errors.upload.imageFailed',
      pdf: 'errors.upload.pdfFailed',
      audio: 'errors.upload.audioFailed',
    }
    snackbarStore.error(t(keyMap[type]), { persistent: true })
  }

  function showDownloadError() {
    snackbarStore.error(t('errors.upload.downloadFailed'), { persistent: true })
  }

  function showImageError() {
    snackbarStore.error(t('errors.image.deleteFailed'), { persistent: true })
  }

  return {
    showError,
    showUploadError,
    showDownloadError,
    showImageError,
  }
}
