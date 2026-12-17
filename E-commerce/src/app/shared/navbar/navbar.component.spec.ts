import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { AuthService, AuthUser } from '../../auth/auth.service';
import { CartService } from '../../cart/cart.service';
import { NavbarComponent } from './navbar.component';

describe('NavbarComponent profile', () => {
  const currentUser = signal<AuthUser | null>(null);

  beforeEach(async () => {
    currentUser.set(null);
    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        { provide: AuthService, useValue: { currentUser } },
        { provide: CartService, useValue: { count: signal(0) } },
        provideRouter([])
      ]
    }).compileComponents();
  });

  it('shows the signed-in user initial and full name when there is no profile image', () => {
    currentUser.set({
      id: 1,
      fullName: 'Alex Morgan',
      email: 'alex@example.com',
      mobile: '+14155552671',
      role: 'customer'
    });

    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.store-user-avatar')?.textContent?.trim()).toBe('A');
    expect(element.querySelector('.store-user-name')?.textContent?.trim()).toBe('Alex Morgan');
  });

  it('shows the profile image supplied by the authentication session', () => {
    currentUser.set({
      id: 1,
      fullName: 'Alex Morgan',
      email: 'alex@example.com',
      mobile: '+14155552671',
      role: 'customer',
      profileImage: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
    });

    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.store-user-avatar img')?.getAttribute('src'))
      .toBe('data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=');
    expect(element.querySelector('.store-user-name')?.textContent?.trim()).toBe('Alex Morgan');
  });

  it('updates the avatar and name when the current user changes', () => {
    currentUser.set({
      id: 1,
      fullName: 'Alex Morgan',
      email: 'alex@example.com',
      mobile: '+14155552671',
      role: 'customer'
    });

    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    currentUser.set({
      id: 1,
      fullName: 'Jordan Lee',
      email: 'alex@example.com',
      mobile: '+14155552671',
      role: 'customer',
      profileImage: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
    });
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.store-user-avatar img')).toBeTruthy();
    expect(element.querySelector('.store-user-name')?.textContent?.trim()).toBe('Jordan Lee');
  });
});
