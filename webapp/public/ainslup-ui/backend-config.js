// All authenticated Supabase calls go through same-origin Next.js routes.
// Access and refresh tokens stay in HttpOnly cookies and are never exposed here.
window.AINSLUP_BACKEND = Object.freeze({
  sessionEndpoint: '/api/auth/session',
  loginEndpoint: '/api/auth/login',
  signupEndpoint: '/api/auth/signup',
  resetEndpoint: '/api/auth/reset',
  establishEndpoint: '/api/auth/establish',
  passwordEndpoint: '/api/auth/password',
  logoutEndpoint: '/api/auth/logout',
  chatEndpoint: '/api/chat',
  conversationsEndpoint: '/api/conversations'
});
