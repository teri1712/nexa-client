import {Component, inject, OnInit, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {CollectionService} from '../../core/services/collection.service';
import {Collection} from '../../core/models/collection.models';
import {MatIconModule} from '@angular/material/icon';
import {MatButtonModule} from '@angular/material/button';
import {MatProgressSpinnerModule} from '@angular/material/progress-spinner';
import {MatSnackBar, MatSnackBarModule} from '@angular/material/snack-bar';

@Component({
  selector: 'app-collections',
  standalone: true,
  imports: [RouterLink, MatIconModule, MatButtonModule, MatProgressSpinnerModule, MatSnackBarModule],
  templateUrl: './collections.component.html',
  styleUrl: './collections.component.scss'
})
export class CollectionsComponent implements OnInit {
  private readonly collectionService = inject(CollectionService);
  private readonly snackBar = inject(MatSnackBar);

  collections = signal<Collection[]>([]);
  isLoading = signal(true);
  newCollectionName = signal('');
  isCreating = signal(false);

  ngOnInit() {
    this.loadCollections();
  }

  loadCollections() {
    this.isLoading.set(true);
    this.collectionService.getCollections().subscribe({
      next: (cols) => {
        this.collections.set(cols);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load collections', err);
        this.snackBar.open('Failed to load collections', 'Close', { duration: 3000 });
        this.isLoading.set(false);
      }
    });
  }

  onNewCollectionNameInput(event: Event) {
    this.newCollectionName.set((event.target as HTMLInputElement).value);
  }

  onCreateCollection() {
    const name = this.newCollectionName().trim();
    if (!name || this.isCreating()) return;

    this.isCreating.set(true);
    this.collectionService.createCollection(name).subscribe({
      next: (newCol) => {
        this.newCollectionName.set('');
        this.collections.update(cols => [...cols, newCol]);
        this.snackBar.open('Collection created successfully', 'Close', { duration: 3000 });
        this.isCreating.set(false);
      },
      error: (err) => {
        console.error(err);
        this.snackBar.open('Failed to create collection', 'Close', { duration: 3000 });
        this.isCreating.set(false);
      }
    });
  }
}
