import {Component, inject, signal} from '@angular/core';
import {FormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {HttpErrorResponse} from '@angular/common/http';
import {MatCardModule} from '@angular/material/card';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {MatButtonModule} from '@angular/material/button';
import {MatProgressSpinnerModule} from '@angular/material/progress-spinner';
import {MatIconModule} from '@angular/material/icon';
import {IAuthService} from '../../core/models/auth-service.interface';
import {ProblemDetail} from '../../core/models/auth.models';

@Component({
    selector: 'app-profile',
    imports: [
        ReactiveFormsModule,
        MatCardModule,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatProgressSpinnerModule,
        MatIconModule,
    ],
    templateUrl: './profile.html',
    styleUrl: './profile.scss',
})
export class ProfileComponent {
    private readonly fb = inject(FormBuilder);
    private readonly authService = inject(IAuthService);

    protected readonly isPasswordLoading = signal(false);
    protected readonly passwordSuccess = signal<string | null>(null);
    protected readonly passwordError = signal<string | null>(null);

    protected readonly passwordForm = this.fb.group({
        currentPassword: ['', Validators.required],
        newPassword: ['', [Validators.required, Validators.minLength(8)]],
        confirmPassword: ['', [Validators.required]],
    });

    protected savePassword(): void {
        if (this.passwordForm.invalid) {
            this.passwordForm.markAllAsTouched();
            return;
        }
        const {currentPassword, newPassword, confirmPassword} = this.passwordForm.value;

        if (newPassword !== confirmPassword) {
            this.passwordError.set('Passwords do not match.');
            return;
        }
        if (!newPassword || newPassword.length < 8) {
            this.passwordError.set('New password must be at least 8 characters.');
            return;
        }

        this.isPasswordLoading.set(true);
        this.passwordSuccess.set(null);
        this.passwordError.set(null);

        this.authService
            .changePassword(newPassword, currentPassword!)
            .subscribe({
                next: () => {
                    this.isPasswordLoading.set(false);
                    this.passwordSuccess.set('Password changed successfully.');
                    this.passwordForm.reset();
                },
                error: (err: HttpErrorResponse) => {
                    this.isPasswordLoading.set(false);
                    this.passwordError.set(this.extractError(err));
                },
            });
    }

    private extractError(err: HttpErrorResponse): string {
        const p = err.error as ProblemDetail;
        return p?.detail ?? p?.title ?? 'Something went wrong.';
    }

    get sf() {
        return this.passwordForm.controls;
    }
}
