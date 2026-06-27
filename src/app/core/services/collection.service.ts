import {inject, Injectable} from '@angular/core';
import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {Collection, CollectionItem} from '../models/collection.models';
import {environment} from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class CollectionService {
  private http = inject(HttpClient);

  getCollections(): Observable<Collection[]> {
    return this.http.get<Collection[]>(`${environment.apiUrl}/collections`);
  }

  createCollection(name: string, parentId?: number): Observable<Collection> {
    let params = new HttpParams().set('name', name);
    if (parentId !== undefined) {
      params = params.set('parentId', parentId.toString());
    }
    return this.http.post<Collection>(`${environment.apiUrl}/collections`, null, { params });
  }

  getCollectionItems(collectionId: number): Observable<CollectionItem[]> {
    return this.http.get<CollectionItem[]>(`${environment.apiUrl}/collections/${collectionId}/items`);
  }

  addItemToCollection(collectionId: number, docId: string): Observable<void> {
    const params = new HttpParams().set('docId', docId);
    return this.http.post<void>(`${environment.apiUrl}/collections/${collectionId}/items`, null, { params });
  }

  getSubCollections(parentId: number): Observable<Collection[]> {
    return this.http.get<Collection[]>(`${environment.apiUrl}/collections/${parentId}/collections`);
  }
}
