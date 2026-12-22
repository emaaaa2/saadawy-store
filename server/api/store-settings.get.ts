export default defineEventHandler(async (event) => {
  // Everything here is shown on the storefront anyway (numbers, links, payment details); what isn't
  // (the notifications email) is left out.
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return publicStoreSettings(await getStoreSettings(event))
})
