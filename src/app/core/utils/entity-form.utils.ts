import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

import { PointOfContact } from '../models/contact.model';
import { StructuredAddress } from '../models/address.model';

/**
 * Validator requiring non-whitespace text content.
 */
export const trimmedRequiredValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const val = control.value;
  if (val === null || val === undefined) {
    return { required: true };
  }
  if (typeof val === 'string' && val.trim().length === 0) {
    return { required: true };
  }
  return null;
};

/**
 * Validator enforcing minimum trimmed string length when a value is present.
 */
export function trimmedMinLengthValidator(minLength: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const val = control.value;
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    if (trimmed.length > 0 && trimmed.length < minLength) {
      return { minlength: { requiredLength: minLength, actualLength: trimmed.length } };
    }
    return null;
  };
}

/**
 * Normalizes diacritical marks and trims location names consistently.
 */
export function normalizeLocationName(value: string | null | undefined): string {
  if (!value || typeof value !== 'string') return '';
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim();
}

/**
 * Finds a matching option in a location list (exact, case-insensitive, or substring).
 */
export function findMatchingLocationOption(
  options: readonly string[],
  target: string | null | undefined,
): string | undefined {
  const cleanTarget = normalizeLocationName(target).toLowerCase();
  if (!cleanTarget) return undefined;

  return (
    options.find((opt) => normalizeLocationName(opt).toLowerCase() === cleanTarget) ??
    options.find((opt) => {
      const cleanOpt = normalizeLocationName(opt).toLowerCase();
      return cleanOpt.includes(cleanTarget) || cleanTarget.includes(cleanOpt);
    })
  );
}

/**
 * Creates a standardized POC FormGroup with trimmed validation rules.
 */
export function createPocFormGroup(fb: FormBuilder, data?: Partial<PointOfContact>): FormGroup {
  return fb.group({
    name: [data?.name || '', [trimmedRequiredValidator, trimmedMinLengthValidator(2)]],
    email: [data?.email || '', [trimmedRequiredValidator, Validators.email]],
    contact_number: [
      data?.contact_number || '',
      [trimmedRequiredValidator, Validators.pattern(/^\+?[0-9\s\-()]{7,20}$/)],
    ],
    designation: [data?.designation || ''],
  });
}

/**
 * Creates the shared Supplier / Customer reactive form structure.
 */
export function createEntityForm(fb: FormBuilder): FormGroup {
  return fb.group({
    name: ['', [trimmedRequiredValidator, trimmedMinLengthValidator(2)]],
    nickname: [''],
    pocs: fb.array<FormGroup>([]),
    street: ['', [trimmedRequiredValidator, trimmedMinLengthValidator(3)]],
    area: [''],
    city: ['', [trimmedRequiredValidator, trimmedMinLengthValidator(2)]],
    state: ['', [trimmedRequiredValidator, trimmedMinLengthValidator(2)]],
    pincode: ['', [trimmedRequiredValidator, Validators.pattern(/^[0-9A-Za-z\s\-]{3,10}$/)]],
    country: ['', [trimmedRequiredValidator, trimmedMinLengthValidator(2)]],
  });
}

/**
 * Sanitizes and builds the structured create/update payload for Supplier or Customer.
 */
export function buildEntityPayload(
  formValue: Partial<StructuredAddress & { name: string | null; nickname: string | null }>,
  pocsValue: PointOfContact[],
): StructuredAddress & { name: string; nickname?: string; pocs: PointOfContact[] } {
  const validPocs: PointOfContact[] = (pocsValue || [])
    .map((p) => ({
      name: (p.name || '').trim(),
      email: (p.email || '').trim(),
      contact_number: (p.contact_number || '').trim(),
      designation: (p.designation || '').trim() || undefined,
    }))
    .filter((p) => Boolean(p.name && p.email && p.contact_number));

  return {
    name: (formValue.name || '').trim(),
    nickname: (formValue.nickname || '').trim() || undefined,
    street: (formValue.street || '').trim(),
    area: (formValue.area || '').trim() || undefined,
    city: (formValue.city || '').trim(),
    state: (formValue.state || '').trim(),
    pincode: (formValue.pincode || '').trim(),
    country: (formValue.country || '').trim(),
    pocs: validPocs,
  };
}

/**
 * Extracts a human-readable error message from an API error response.
 */
export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (typeof body === 'string' && body.trim()) {
      return body.trim();
    }
    if (body && typeof body === 'object') {
      const record = body as Record<string, unknown>;
      const msg = record['message'] || record['detail'] || record['error'];
      if (typeof msg === 'string' && msg.trim()) {
        return msg.trim();
      }
    }
  }
  return fallback;
}
