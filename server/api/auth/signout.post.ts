export default defineEventHandler(async (event) => {
  assertSameOrigin(event)

  const { client } = await createAuthenticatedSupabaseClient(event)

  if (client) {
    await client.auth.signOut()
  }

  // Clear session cookies
  const clearOptions = {
    httpOnly: true,
    secure: !isLocalRequest(event),
    sameSite: 'lax' as const,
    path: '/',
  }
  deleteCookie(event, 'sb-access-token', clearOptions)
  deleteCookie(event, 'sb-refresh-token', clearOptions)

  return { success: true }
})
