export const environment = {
      production: false,
      // Empty string = same-origin requests, proxied by Angular dev-server to mock server.
      // Do NOT use 'http://localhost:3000' — cross-origin XHR fails in Cypress Electron.
      apiUrl: '/api',
      googleClientId: 'your-google-client-id.apps.googleusercontent.com',
};

