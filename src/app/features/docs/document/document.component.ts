import {Component, inject, input, signal} from '@angular/core';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {rxResource} from '@angular/core/rxjs-interop';
import {of} from "rxjs";
import {DocService} from '../../../core/services/doc.service';
import {FileService} from '../../../core/services/file.service';
import {CollectionService} from '../../../core/services/collection.service';
import {Collection} from '../../../core/models/collection.models';
import {MatSnackBar, MatSnackBarModule} from '@angular/material/snack-bar';
import {MatCardModule} from '@angular/material/card';
import {MatChipsModule} from '@angular/material/chips';
import {DatePipe} from '@angular/common';
import {MatButtonModule} from '@angular/material/button';
import {MatProgressSpinner} from '@angular/material/progress-spinner';
import {MatIconModule} from '@angular/material/icon';
import {MatDividerModule} from '@angular/material/divider';
import {BotBubbleComponent} from "../../agent-bubble/bot-bubble.component";
import {MatSidenavModule} from "@angular/material/sidenav";
import {RouterOutlet} from "@angular/router";

@Component({
    selector: 'app-document',
    standalone: true,
    imports: [MatCardModule, MatChipsModule, DatePipe, MatButtonModule, RouterLink, MatProgressSpinner, MatIconModule, MatDividerModule, BotBubbleComponent, MatSidenavModule, RouterOutlet, MatSnackBarModule],
    templateUrl: './document.component.html',
    styleUrl: './document.component.scss',
})
export class DocumentComponent {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly docService = inject(DocService);
    private readonly fileService = inject(FileService);
    private readonly collectionService = inject(CollectionService);
    private readonly snackBar = inject(MatSnackBar);

    docId = input<string>();
    downloading = signal(false);
    deleting = signal(false);
    protected readonly chatOpen = signal(false);

    collections = signal<Collection[]>([]);
    showCollectionDropdown = signal(false);
    newCollectionName = signal('');
    addingToCollection = signal(false);


    doc = rxResource({
        params: () => ({id: this.docId()}),
        stream: (request) => {
            const id = request.params.id;
            if (!id) return of(undefined);
            return this.docService.find(id);
        },
    });

    onDownload() {
        const d = this.doc.value();
        if (!d?.fileKey || this.downloading()) return;
        this.downloading.set(true);
        this.fileService.download(d.fileKey).subscribe({
            next: (res) => {
                console.log(res)
                window.open(res.presignedDownloadUrl, '_blank');
            },
            error: (err) => console.error(err),
            complete: () => this.downloading.set(false),
        });
    }

    onDelete() {
        const id = this.docId();
        if (!id || this.deleting()) return;
        if (confirm('Are you sure you want to delete this document?')) {
            this.deleting.set(true);
            this.docService.delete(id).subscribe({
                next: () => {
                    this.router.navigate(['/home/docs/dashboard']);
                },
                error: (err) => {
                    console.error(err);
                    this.deleting.set(false);
                }
            });
        }
    }

    loadCollections() {
        this.collectionService.getCollections().subscribe({
            next: (cols) => this.collections.set(cols),
            error: (err) => console.error('Failed to load collections', err)
        });
    }

    toggleCollectionDropdown() {
        const nextState = !this.showCollectionDropdown();
        this.showCollectionDropdown.set(nextState);
        if (nextState) {
            this.loadCollections();
        }
    }

    onNewCollectionNameInput(event: Event) {
        this.newCollectionName.set((event.target as HTMLInputElement).value);
    }

    onAddToCollection(collectionId: number) {
        const id = this.docId();
        if (!id || this.addingToCollection()) return;
        this.addingToCollection.set(true);
        this.collectionService.addItemToCollection(collectionId, id).subscribe({
            next: () => {
                this.snackBar.open('Added to collection successfully', 'Close', { duration: 3000 });
                this.showCollectionDropdown.set(false);
                this.addingToCollection.set(false);
            },
            error: (err) => {
                console.error(err);
                this.snackBar.open('Failed to add item to collection', 'Close', { duration: 3000 });
                this.addingToCollection.set(false);
            }
        });
    }

    onCreateCollection() {
        const name = this.newCollectionName().trim();
        if (!name) return;
        this.collectionService.createCollection(name).subscribe({
            next: (newCol) => {
                this.newCollectionName.set('');
                this.loadCollections();
                this.onAddToCollection(newCol.id);
            },
            error: (err) => {
                console.error(err);
                this.snackBar.open('Failed to create collection', 'Close', { duration: 3000 });
            }
        });
    }
}
