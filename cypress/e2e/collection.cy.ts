describe('Collections management', () => {
    beforeEach(() => {
        cy.clearLocalStorage();
        cy.loginAsAdmin();

        // Standard intercepts
        cy.intercept('GET', '/api/collections', [
            { id: 1, name: 'Finance Projects' },
            { id: 2, name: 'HR Policies' }
        ]).as('getCollections');

        cy.intercept('POST', '/api/collections?name=*', (req) => {
            const name = new URL(req.url).searchParams.get('name') || 'New Collection';
            req.reply({
                statusCode: 200,
                body: { id: 3, name: name }
            });
        }).as('createCollection');

        cy.intercept('POST', '/api/collections/*/items?docId=*', { statusCode: 201 }).as('addItemToCollection');

        cy.intercept('GET', '/api/collections/1/items', [
            {
                docId: 'doc_001',
                title: 'Q1 Financial Summary',
                filename: 'q1_summary.pdf',
                addedAt: '2026-06-22'
            },
            {
                docId: 'doc_002',
                title: 'Employee Handbook',
                filename: 'handbook.docx',
                addedAt: '2026-06-23'
            }
        ]).as('getCollectionItems');

        cy.intercept('GET', '/api/collections/2/items', []).as('getEmptyCollectionItems');

        cy.intercept('GET', '/api/collections/*/collections', [
            { id: 4, name: 'Sub-Finance Dept A' }
        ]).as('getSubCollections');

        cy.intercept('GET', '/api/collections/2/collections', []).as('getEmptySubCollections');

        cy.intercept('POST', '/api/collections?name=*&parentId=*', (req) => {
            const name = new URL(req.url).searchParams.get('name') || 'New Sub Collection';
            const parentId = new URL(req.url).searchParams.get('parentId');
            req.reply({
                statusCode: 200,
                body: { id: 5, name: name, parentId: parentId ? parseInt(parentId, 10) : null }
            });
        }).as('createSubCollection');

        cy.fixture('doc-detail-success').then(data => {
            cy.intercept('GET', '/api/docs/doc_001', { statusCode: 200, body: data }).as('getDocDetail');
        });
    });

    it('should allow adding a document to an existing collection', () => {
        cy.visit('/home/docs/doc_001');
        cy.wait('@getDocDetail');

        cy.contains('Add to Collection').should('be.visible').click();
        cy.wait('@getCollections');

        // Dropdown panel should show collections
        cy.get('.collection-dropdown-panel').should('be.visible');
        cy.contains('.dropdown-item', 'Finance Projects').should('be.visible').click();

        cy.wait('@addItemToCollection');
        cy.contains('Added to collection successfully').should('be.visible');
        cy.get('.collection-dropdown-panel').should('not.exist');
    });

    it('should allow creating a new collection and automatically adding the document to it', () => {
        cy.visit('/home/docs/doc_001');
        cy.wait('@getDocDetail');

        cy.contains('Add to Collection').click();
        cy.wait('@getCollections');

        cy.get('.dropdown-create input').type('Engineering Wiki');
        cy.get('.dropdown-create button').click();

        cy.wait('@createCollection');
        cy.wait('@addItemToCollection');
        cy.contains('Added to collection successfully').should('be.visible');
    });

    it('should display the collection list page and allow creation of collections', () => {
        cy.visit('/home/collections');
        cy.wait('@getCollections');

        cy.contains('Knowledge Collections').should('be.visible');
        cy.contains('.collection-name', 'Finance Projects').should('be.visible');
        cy.contains('.collection-name', 'HR Policies').should('be.visible');

        // Create new collection
        cy.get('.create-collection-card input').type('Legal Archive');
        cy.get('.create-collection-card button').click();

        cy.wait('@createCollection');
        cy.contains('Collection created successfully').should('be.visible');
        cy.contains('.collection-name', 'Legal Archive').should('be.visible');
    });

    it('should display items in a collection and allow navigation to documents', () => {
        cy.visit('/home/collections');
        cy.wait('@getCollections');

        // Click into the first collection
        cy.contains('.collection-card', 'Finance Projects').click();
        cy.url().should('include', '/home/collections/1');
        cy.wait('@getCollectionItems');
        cy.wait('@getSubCollections');

        cy.contains('Finance Projects').should('be.visible');
        cy.contains('.item-title', 'Q1 Financial Summary').should('be.visible');
        cy.contains('.filename', 'q1_summary.pdf').should('be.visible');

        // Sub collection should be visible
        cy.contains('.collection-name', 'Sub-Finance Dept A').should('be.visible');

        // Click on collection item to navigate to the document
        cy.contains('.item-card', 'Q1 Financial Summary').click();
        cy.url().should('include', '/home/docs/doc_001');
    });

    it('should display empty state when a collection has no items', () => {
        cy.visit('/home/collections/2');
        cy.wait('@getEmptyCollectionItems');
        cy.wait('@getEmptySubCollections');

        cy.contains('This collection is empty').should('be.visible');
        cy.contains('Explore Knowledge Hub').should('be.visible');
    });

    it('should allow creating a sub-collection inside a collection page', () => {
        cy.visit('/home/collections/1');
        cy.wait('@getCollectionItems');
        cy.wait('@getSubCollections');

        cy.contains('Finance Projects').should('be.visible');

        // Create sub-collection
        cy.get('.create-sub-collection-card input').type('Q3 Forecasts');
        cy.get('.create-sub-collection-card button').click();

        cy.wait('@createSubCollection');
        cy.contains('Sub collection created successfully').should('be.visible');
        cy.contains('.collection-name', 'Q3 Forecasts').should('be.visible');
    });
});
