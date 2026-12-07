// Mobile wallet / InstaPay: where the customer sends the money (from Dashboard → Settings) and
// sending the transfer screenshot to the order. Used by checkout and the success page.

/** The numbers the dashboard has for mobile wallet / InstaPay / bank transfers. */
export function useTransferAccounts() {
  const settings = useStoreSettings()
  const { t } = useLang()

  return computed(() => {
    const s = settings.value
    return [
      s.vodafoneCash && { key: 'vodafone', label: t('checkout.success.vodafoneCash'), value: s.vodafoneCash },
      s.instapay && { key: 'instapay', label: t('checkout.success.instapay'), value: s.instapay },
      s.bankAccountNumber && {
        key: 'bank',
        label: s.bankName ? t('checkout.success.bankWithName', { bank: s.bankName }) : t('checkout.success.bank'),
        value: s.bankAccountNumber,
        note: s.bankAccountName && t('checkout.whatsapp.accountName', { value: s.bankAccountName }),
      },
    ].filter(Boolean) as { key: string; label: string; value: string; note?: string }[]
  })
}

const MAX_SIDE = 1600

/** Phone screenshots can be several MB: resized to at most 1600px and sent as JPEG. */
async function shrinkImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const context = canvas.getContext('2d')!
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    return blob ?? file
  } catch {
    return file // the server still checks the type and size
  }
}

/** Sends the screenshot (and the number it was sent from) to the order. Throws the API error. */
export async function uploadPaymentProof(input: {
  orderNumber: string
  phone: string
  file: File
  channel: string
  sender: string
  amount: string
}) {
  const body = new FormData()
  body.append('orderNumber', input.orderNumber)
  body.append('phone', input.phone)
  body.append('channel', input.channel)
  body.append('sender', input.sender)
  body.append('amount', input.amount)
  body.append('file', await shrinkImage(input.file), 'transfer.jpg')
  await $fetch('/api/orders/payment-proof', { method: 'POST', body })
}
