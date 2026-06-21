describe('Doc management', () => {
    beforeEach(() => {
        cy.clearLocalStorage();
        cy.loginAsAdmin();

        cy.intercept('GET', '/api/docs*', { fixture: 'doc-search-success' }).as('getDocs')
        cy.intercept('POST', '/api/knowledge/ask*', { fixture: 'doc-suggest-success' }).as('getSuggestions')
        cy.intercept('GET', '/api/faqs', { fixture: 'faqs-success' }).as('getFaqs')
    })

    it('should display FAQ chips and trigger search on click', () => {
        cy.visit('/home/docs/dashboard');
        cy.wait('@getFaqs');
        cy.get('.quick-access').should('be.visible');
        cy.contains('Trending FAQs').should('be.visible');
        cy.contains('.chip', 'What is Nexa?').should('be.visible').click();
        cy.get('#search-input').should('have.value', 'What is Nexa?');
        cy.wait('@getDocs');
        cy.get('#results-list', {timeout: 15000}).should('be.visible');
    });

    it('should display list of doc after clicking search', () => {
        cy.visit('/home/docs/dashboard');
        cy.get('#search-input').type('test');
        cy.get('.search-btn').click();
        cy.wait('@getDocs');
        cy.get('#results-list', {timeout: 15000}).should('be.visible');
        cy.contains('financial_report_q1_2025').should('be.visible');
    });

    it('should display suggestion after clicking search', () => {
        cy.visit('/home/docs/dashboard');
        cy.get('#search-input').type('test');
        cy.get('.search-btn').click();
        cy.wait('@getSuggestions');
        cy.get('#suggestion-box', {timeout: 15000}).should('be.visible');
    });

    it('should display missing query error when user click search with empty query', () => {
        cy.visit('/home/docs/dashboard');
        cy.get('.search-btn').click();
        cy.contains('Query is required').should('be.visible');
    });

    it('should display document detail when user click view doc', () => {
        cy.fixture('doc-detail-success').then(data => {
            cy.intercept('GET', '/api/docs/doc_001', {statusCode: 200, body: data}).as('getDocDetail')
        })

        cy.visit('/home/docs/dashboard');
        cy.get('#search-input').type('test');
        cy.get('.search-btn').click();
        cy.wait('@getDocs');
        cy.get('[data-doc-id="doc_001"]', {timeout: 15000}).should('be.visible').click()
        cy.url().should('include', '/docs/doc_001')

        cy.contains('Angular Developer Guide').should('be.visible');
    });

    /* ── Advanced Search Features ────────────────────────────────────────── */

    it('should display the beautiful filter bar and date range picker', () => {
        cy.visit('/home/docs/dashboard');
        cy.get('.filter-bar').should('be.visible');
        cy.get('.date-range-input').should('be.visible');
        cy.get('input[placeholder="Start date"]').should('be.visible');
        cy.get('input[placeholder="End date"]').should('be.visible');
    });

    it('should re-trigger search when document type changes', () => {
        cy.visit('/home/docs/dashboard');
        cy.get('#search-input').type('test');
        cy.get('.search-btn').click();
        cy.wait('@getDocs');

        cy.intercept('GET', '/api/docs*', { fixture: 'doc-search-success' }).as('getDocsNewType');
        
        // Change type to DOCX
        cy.get('.type-select-minimal').select('DOCX');
        
        // Verify that the type is updated in the URL
        cy.wait('@getDocsNewType').its('request.url').should('include', 'type=DOCX');
    });

    it('should concatenate results when clicking Load More', () => {
        cy.visit('/home/docs/dashboard');
        cy.get('#search-input').type('test');
        cy.get('.search-btn').click();
        cy.wait('@getDocs');

        cy.get('.doc-item').should('have.length', 5);

        // Intercept second page
        cy.intercept('GET', '/api/docs*lastDocId=doc_005*', {
            body: {
                totalPages: 5,
                docs: [
                    {
                        id: 'doc_006',
                        filename: 'new_doc.pdf',
                        title: 'New Document',
                        fileType: 'PDF',
                        createdAt: '2025-04-01T10:00:00Z',
                        score: 0.75
                    }
                ]
            }
        }).as('getSecondPage');

        cy.get('#next-page-btn').click();
        cy.wait('@getSecondPage');

        // Should have 5 original + 1 new
        cy.get('.doc-item').should('have.length', 6);
        cy.contains('New Document').should('be.visible');
    });

    it('should be resilient when AI suggestions fail', () => {
        cy.intercept('POST', '/api/knowledge/ask*', {
            statusCode: 500,
            body: { error: 'Internal Server Error' }
        }).as('getSuggestionsFail');

        cy.visit('/home/docs/dashboard');
        cy.get('#search-input').type('test');
        cy.get('.search-btn').click();

        cy.wait('@getDocs');
        cy.wait('@getSuggestionsFail');

        // Results should still be visible
        cy.get('.doc-item').should('have.length', 5);
        
        // Graceful error message for AI
        cy.contains('AI overview currently unavailable').should('be.visible');
    });

    it('should display "End of Results" when no more docs are available', () => {
        cy.visit('/home/docs/dashboard');
        cy.get('#search-input').type('test');
        cy.get('.search-btn').click();
        cy.wait('@getDocs');

        // Intercept empty second page
        cy.intercept('GET', '/api/docs*lastDocId=doc_005*', {
            body: {
                totalPages: 5,
                docs: []
            }
        }).as('getEmptyPage');

        cy.get('#next-page-btn').click();
        cy.wait('@getEmptyPage');

        // Button should disappear
        cy.get('#next-page-btn').should('not.exist');
        
        // End message should appear
        cy.contains("You've reached the end of the results.").should('be.visible');
    });

    it('should reset pagination when filters change', () => {
        cy.visit('/home/docs/dashboard');
        cy.get('#search-input').type('test');
        cy.get('.search-btn').click();
        cy.wait('@getDocs');

        // Click load more first to get to page 2 (index doc_005)
        cy.intercept('GET', '/api/docs*lastDocId=doc_005*', { fixture: 'doc-search-success' }).as('getSecondPage');
        cy.get('#next-page-btn').click();
        cy.wait('@getSecondPage');

        // Now change a filter (e.g., query)
        cy.intercept('GET', '/api/docs*', { fixture: 'doc-search-success' }).as('getDocsReset');
        cy.get('#search-input').clear().type('new query{enter}');
        
        // The request should NOT have lastDocId because it was reset
        cy.wait('@getDocsReset').its('request.url').should('not.include', 'lastDocId');
    });

    it('should delete document successfully and redirect to dashboard', () => {
        cy.fixture('doc-detail-success').then(data => {
            cy.intercept('GET', '/api/docs/doc_001', {statusCode: 200, body: data}).as('getDocDetail')
        })
        cy.intercept('DELETE', '/api/docs/doc_001', {statusCode: 200, body: {}}).as('deleteDoc')

        cy.visit('/home/docs/dashboard');
        cy.get('#search-input').type('test');
        cy.get('.search-btn').click();
        cy.wait('@getDocs');
        cy.get('[data-doc-id="doc_001"]', {timeout: 15000}).should('be.visible').click()
        cy.url().should('include', '/docs/doc_001')

        cy.contains('Delete Document').should('be.visible').click();
        cy.wait('@deleteDoc');

        cy.url().should('include', '/home/docs/dashboard');
    });
})

