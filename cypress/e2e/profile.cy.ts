describe('Security Management', () => {
    beforeEach(() => {
        cy.clearLocalStorage();
        cy.loginAsAdmin();
        cy.fixture('login-success').then(data => {
            cy.intercept('POST', '**/login', req => {
                if (req.body.password === 'newsecurepassword') {
                    req.reply({statusCode: 200, body: data});
                } else {
                    req.continue()
                }
            });
        })
        cy.visit('/home/profile');
    });

    it('should show the Security Settings page title', () => {
        cy.contains('Security Settings').should('be.visible');
        cy.contains('Manage your account password').should('be.visible');
    });

    it('should show the Change Password form by default', () => {
        cy.contains('Change Password').should('be.visible');
        cy.get('#s-current').should('be.visible');
        cy.get('#s-new').should('be.visible');
        cy.get('#s-confirm').should('be.visible');
    });

    it('should change the password with the correct current password, keep the admin logged in, and show a success message', () => {
        cy.fixture('change-password-success').then(data => {
            cy.intercept('POST', '**/profiles/me/password', {statusCode: 200, body: data})
        })

        cy.fixture('login-success').then(data => {
            cy.intercept('POST', '**/login', {statusCode: 200, body: data});
        })

        cy.get('#s-current').type('superadmin123');
        cy.get('#s-new').type('newsecurepassword');
        cy.get('#s-confirm').type('newsecurepassword');
        cy.contains('Update Password').click();

        // Admin is automatically re-logged in — they stay on the profile page
        cy.url().should('include', '/profile');
        cy.contains('Password changed successfully').should('be.visible');
    });

    it('entering a wrong current password shows an error', () => {
        cy.fixture('change-password-wrong-password').then(data => {
            cy.intercept('POST', '**/profiles/me/password', {statusCode: 400, body: data})
        })

        cy.get('#s-current').type('wrongcurrentpassword');
        cy.get('#s-new').type('newsecurepassword');
        cy.get('#s-confirm').type('newsecurepassword');
        cy.contains('Update Password').click();

        cy.contains('Wrong password').should('be.visible');
        cy.url().should('include', '/profile');
    });

    it('mismatched new and confirm passwords shows a validation error', () => {
        cy.get('#s-current').type('superadmin123');
        cy.get('#s-new').type('newpassword1');
        cy.get('#s-confirm').type('differentpassword');
        cy.contains('Update Password').click();

        cy.contains('Passwords do not match').should('be.visible');
    });
});
