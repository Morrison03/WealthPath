import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();
  });

  it('creates the WealthPath application', () => {
    const fixture = TestBed.createComponent(App);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('displays the sign-in form for unauthenticated users', async () => {
    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();

    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;

    expect(
      element.querySelector('h1')?.textContent
    ).toContain('Sign in to WealthPath');

    expect(
      element.querySelector('input[type="password"]')
    ).not.toBeNull();
  });

  it('allows users to switch to the registration form', async () => {
    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();

    fixture.componentInstance.changeMode('register');

    fixture.detectChanges();

    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;

    expect(
      element.querySelector('h1')?.textContent
    ).toContain('Create your account');
  });
});