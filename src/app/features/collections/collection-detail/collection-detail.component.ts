import {Component, inject, input, OnInit, signal, effect} from '@angular/core';
import {RouterLink} from '@angular/router';
import {CollectionService} from '../../../core/services/collection.service';
import {CollectionItem, Collection} from '../../../core/models/collection.models';
import {MatIconModule} from '@angular/material/icon';
import {MatButtonModule} from '@angular/material/button';
import {MatProgressSpinnerModule} from '@angular/material/progress-spinner';
import {MatSnackBar, MatSnackBarModule} from '@angular/material/snack-bar';
import {DatePipe} from '@angular/common';

@Component({
  selector: 'app-collection-detail',
  standalone: true,
  imports: [RouterLink, MatIconModule, MatButtonModule, MatProgressSpinnerModule, MatSnackBarModule, DatePipe],
  templateUrl: './collection-detail.component.html',
  styleUrl: './collection-detail.component.scss'
})
export class CollectionDetailComponent implements OnInit {
  private readonly collectionService = inject(CollectionService);
  private readonly snackBar = inject(MatSnackBar);

  collectionId = input<string>();
  collectionName = signal<string>('Collection');
  items = signal<CollectionItem[]>([]);
  subCollections = signal<Collection[]>([]);
  isLoading = signal(true);
  newSubCollectionName = signal('');
  isCreating = signal(false);

  constructor() {
    // Re-load data if collectionId input changes (e.g. navigating to sub-collection)
    effect(() => {
      const idStr = this.collectionId();
      if (idStr) {
        const id = parseInt(idStr, 10);
        this.loadCollectionInfo(id);
        this.loadItems(id);
        this.loadSubCollections(id);
      }
    });
  }

  ngOnInit() {}

  loadCollectionInfo(id: number) {
    this.collectionService.getCollections().subscribe({
      next: (cols) => {
        const found = cols.find(c => c.id === id);
        if (found) {
          this.collectionName.set(found.name);
        } else {
          // If not found in main collection list, it might be a subcollection.
          // Fallback check or get from direct metadata (we can search in nested logic if required)
        }
      },
      error: (err) => console.error('Failed to load collections metadata', err)
    });
  }

  loadItems(id: number) {
    this.isLoading.set(true);
    this.collectionService.getCollectionItems(id).subscribe({
      next: (res) => {
        this.items.set(res);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load items', err);
        this.isLoading.set(false);
      }
    });
  }

  loadSubCollections(id: number) {
    this.collectionService.getSubCollections(id).subscribe({
      next: (res) => {
        this.subCollections.set(res);
      },
      error: (err) => {
        console.error('Failed to load sub collections', err);
      }
    });
  }

  onNewSubCollectionNameInput(event: Event) {
    this.newSubCollectionName.set((event.target as HTMLInputElement).value);
  }

  onCreateSubCollection() {
    const name = this.newSubCollectionName().trim();
    const idStr = this.collectionId();
    if (!name || !idStr || this.isCreating()) return;

    const parentId = parseInt(idStr, 10);
    this.isCreating.set(true);
    this.collectionService.createCollection(name, parentId).subscribe({
      next: (newCol) => {
        this.newSubCollectionName.set('');
        this.subCollections.update(cols => [...cols, newCol]);
        this.snackBar.open('Sub collection created successfully', 'Close', { duration: 3000 });
        this.isCreating.set(false);
      },
      error: (err) => {
        console.error(err);
        this.snackBar.open('Failed to create sub collection', 'Close', { duration: 3000 });
        this.isCreating.set(false);
      }
    });
  }
}
