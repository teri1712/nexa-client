import {Component, inject, input, OnInit, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {CollectionService} from '../../../core/services/collection.service';
import {CollectionItem, Collection} from '../../../core/models/collection.models';
import {MatIconModule} from '@angular/material/icon';
import {MatButtonModule} from '@angular/material/button';
import {MatProgressSpinnerModule} from '@angular/material/progress-spinner';
import {DatePipe} from '@angular/common';

@Component({
  selector: 'app-collection-detail',
  standalone: true,
  imports: [RouterLink, MatIconModule, MatButtonModule, MatProgressSpinnerModule, DatePipe],
  templateUrl: './collection-detail.component.html',
  styleUrl: './collection-detail.component.scss'
})
export class CollectionDetailComponent implements OnInit {
  private readonly collectionService = inject(CollectionService);

  collectionId = input<string>();
  collectionName = signal<string>('Collection');
  items = signal<CollectionItem[]>([]);
  isLoading = signal(true);

  ngOnInit() {
    const idStr = this.collectionId();
    if (idStr) {
      const id = parseInt(idStr, 10);
      this.loadCollectionInfo(id);
      this.loadItems(id);
    }
  }

  loadCollectionInfo(id: number) {
    this.collectionService.getCollections().subscribe({
      next: (cols) => {
        const found = cols.find(c => c.id === id);
        if (found) {
          this.collectionName.set(found.name);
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
}
