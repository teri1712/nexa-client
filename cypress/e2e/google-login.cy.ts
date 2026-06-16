describe('Google Login', () => {
    beforeEach(() => {
        cy.clearLocalStorage();

        // Intercept GSI script to prevent real network calls
        cy.intercept('https://accounts.google.com/gsi/client', (req) => {
            req.reply('console.log("Mock Google GSI loaded")');
        }).as('googleGsi');

        cy.visit('/auth/login', {
            onBeforeLoad(win: any) {
                // Stub the google object expected by LoginComponent
                win.google = {
                    accounts: {
                        id: {
                            initialize: cy.stub().as('googleInit'),
                            renderButton: cy.stub().as('googleRenderButton'),
                        }
                    }
                };
            }
        });
    });

    it('should initialize Google GSI and render button', () => {
        cy.get('@googleInit').should('be.called');
        cy.get('@googleRenderButton').should('be.called');
    });

    it('should sign in with Google successfully', () => {
        // Mock the backend token exchange
        cy.fixture('login-success').then(data => {
            cy.intercept('POST', '**/tokens/oauth2', { statusCode: 200, body: data }).as('oauth2Exchange');
        });

        // Wait for initialization
        cy.get('@googleInit').should('be.called');

        // Simulate the Google credential callback being triggered by GSI
        cy.window().then((win: any) => {
            const callback = win.google.accounts.id.initialize.getCall(0).args[0].callback;
            callback({ credential: 'mock-google-id-token' });
        });

        // Verify the request sent to our backend
        cy.wait('@oauth2Exchange').then(interception => {
            expect(interception.request.headers['oauth2-token']).to.equal('mock-google-id-token');
        });

        // Verify navigation and session state
        cy.url().should('include', '/dashboard');
        cy.contains('Super Admin').should('be.visible');
    });

    it('should show error when Google sign-in fails at backend', () => {
        cy.intercept('POST', '**/tokens/oauth2', {
            statusCode: 401,
            body: { detail: 'Invalid Google token' }
        }).as('oauth2ExchangeError');

        // Wait for initialization
        cy.get('@googleInit').should('be.called');

        cy.window().then((win: any) => {
            const callback = win.google.accounts.id.initialize.getCall(0).args[0].callback;
            callback({ credential: 'invalid-token' });
        });

        cy.wait('@oauth2ExchangeError');
        cy.contains('Invalid Google token').should('be.visible');
    });
});
