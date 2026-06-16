import {Component, computed, inject, linkedSignal, signal} from '@angular/core';
import {DocItem, DocPage, DocType} from '../../../core/models/doc.models';
import {SearchService} from '../../../core/services/search.service';
import {SuggestService} from '../../../core/services/suggest.service';
import {FaqService} from '../../../core/services/faq.service';
import {rxResource} from '@angular/core/rxjs-interop';
import {FormControl, FormsModule, ReactiveFormsModule, Validators} from '@angular/forms';
import {Router, RouterLink} from '@angular/router';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {MatButtonModule} from '@angular/material/button';
import {MatSelectModule} from '@angular/material/select';
import {MatCardModule} from '@angular/material/card';
import {MatIconModule} from '@angular/material/icon';
import {MatChipsModule} from '@angular/material/chips';
import {DatePipe} from '@angular/common';
import {MatProgressBarModule} from '@angular/material/progress-bar';
import {MatListModule} from '@angular/material/list';
import {MatNativeDateModule, MatRippleModule} from '@angular/material/core';
import {MatDatepickerModule} from '@angular/material/datepicker';
import {IProfileStore} from '../../../core/models/token-store.interface';
import {catchError, of} from 'rxjs';
import {DomSanitizer, SafeHtml} from "@angular/platform-browser";
import {marked} from 'marked';

@Component({
    selector: 'app-search',
    standalone: true,
    imports: [
        FormsModule,
        ReactiveFormsModule,
        RouterLink,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatSelectModule,
        MatCardModule,
        MatIconModule,
        MatChipsModule,
        DatePipe,
        MatProgressBarModule,
        MatListModule,
        MatRippleModule,
        MatDatepickerModule,
        MatNativeDateModule,
    ],
    templateUrl: './search.component.html',
    styleUrl: './search.component.scss',
})
export class SearchComponent {
    queryString = new FormControl('', Validators.required);
    private readonly sanitizer = inject(DomSanitizer);
    private readonly router = inject(Router);

    query = signal<string>('');
    type = signal<DocType>(DocType.PDF);
    start = signal<Date>(new Date(2024, 0, 1));
    end = signal<Date>(new Date());

    /**
     * Resets pagination whenever filters change.
     */
    protected readonly pageIndex = linkedSignal<string, DocItem | undefined>({
        source: () => `${this.query()}|${this.type()}|${this.start().getTime()}|${this.end().getTime()}`,
        computation: () => undefined
    });

    searchService = inject(SearchService);

    /**
     * Resource for the CURRENT page of results.
     */
    private pageResource = rxResource({
        params: () => {
            const q = this.query();
            return q ? {
                query: q,
                type: this.type(),
                start: this.start(),
                end: this.end(),
                last: this.pageIndex()
            } : undefined;
        },
        stream: ({params}) => params ? this.searchService.search(params.query, params) : of(undefined)
    });

    /**
     * Accumulates results across multiple pages and tracks if more data is available.
     */
    private accumulatedData = linkedSignal<DocPage | undefined, { page: DocPage | undefined, hasMore: boolean }>({
        source: () => this.pageResource.value(),
        computation: (newPage, previous) => {
            const isFreshSearch = !this.pageIndex();

            // If we are starting a fresh search, reset everything
            if (isFreshSearch) {
                return {
                    page: newPage,
                    hasMore: !!newPage && newPage.docs.length > 0
                };
            }

            // If it's a "Load More" action and we have new data
            if (newPage) {
                const prevPage = previous?.value?.page;
                const prevDocs = prevPage?.docs ?? [];
                
                // Simple duplicate check to avoid double-appending
                const alreadyHasDocs = prevDocs.length > 0 && newPage.docs.length > 0 && prevDocs[0].id === newPage.docs[0].id;
                
                return {
                    page: {
                        ...newPage,
                        docs: alreadyHasDocs ? prevDocs : [...prevDocs, ...newPage.docs]
                    },
                    // If the fetched page is empty, we reached the end
                    hasMore: newPage.docs.length > 0
                };
            }

            // While loading "Load More", keep the previous results
            return previous?.value ?? { page: undefined, hasMore: true };
        }
    });

    results = {
        value: () => this.accumulatedData().page,
        hasMore: () => this.accumulatedData().hasMore,
        isLoading: () => this.pageResource.isLoading(),
        error: () => this.pageResource.error()
    };

    suggestService = inject(SuggestService);

    /**
     * AI Suggestions resource. Fully decoupled from search results.
     */
    suggestions = rxResource({
        params: () => this.query(),
        stream: ({params: q}) => q ? this.suggestService.suggest(q).pipe(
            catchError(() => of(undefined)) // Gracefully handle AI failures
        ) : of(undefined)
    });

    formattedSuggestion = computed<SafeHtml>(() => {
        const val = this.suggestions.value();
        if (typeof val !== 'string') return '';

        const renderer = new marked.Renderer();

        renderer.text = ({text}: { text: string }) => {
            return text.replace(/@<([^_]+)_([^>]+)>/g, (match, id, filename) => {
                return `<span class="citation-chip" data-doc-id="${id}">${filename}</span>`;
            });
        };

        const html = marked.parse(val, {renderer}) as string;
        return this.sanitizer.bypassSecurityTrustHtml(html);
    });

    faqService = inject(FaqService);
    protected readonly profileStore = inject(IProfileStore);
    faqs = rxResource({
        stream: () => this.faqService.getFaqs(),
    });

    onQueryButtonClick() {
        if (this.queryString.invalid) {
            this.queryString.markAsTouched();
            return;
        }
        this.pageIndex.set(undefined);
        this.query.set(this.queryString.value ?? '');
    }

    onNextPage() {
        const docPage = this.results.value();
        if (docPage) {
            this.pageIndex.set(docPage.docs.at(-1));
        }
    }

    onFaqClick(question: string) {
        this.queryString.setValue(question);
        this.onQueryButtonClick();
    }

    onSuggestionClick(event: MouseEvent) {
        const target = event.target as HTMLElement;
        const chip = target.closest('.citation-chip') as HTMLElement;
        if (chip) {
            const docId = chip.getAttribute('data-doc-id');
            if (docId) {
                this.router.navigate(['/home/docs', docId]);
            }
        }
    }


    protected readonly window = window;
}
