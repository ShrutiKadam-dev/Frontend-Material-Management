import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';

import { Customer as CustomerModel, CustomerCreateInput } from '../../../core/models/customer.model';
import { CustomerService } from '../../../core/services/customer';
import { LocationService } from '../../../core/services/location';
import {
  getEntityFullAddress,
  parseAddressString,
  StructuredAddress,
} from '../../../core/models/address.model';
import {
  extractEntityPocs,
  extractNameAndNickname,
  PointOfContact,
} from '../../../core/models/contact.model';
import {
  buildEntityPayload,
  createEntityForm,
  createPocFormGroup,
  extractApiErrorMessage,
  findMatchingLocationOption,
  normalizeLocationName,
} from '../../../core/utils/entity-form.utils';

export type ViewModeType = 'grid' | 'table';

@Component({
  selector: 'app-customer',
  imports: [
    ButtonModule,
    IconFieldModule,
    InputIconModule,
    InputTextModule,
    SelectModule,
    TooltipModule,
    ReactiveFormsModule,
    DialogModule,
    DatePipe,
  ],
  templateUrl: './customer.html',
  styleUrl: './customer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Customer implements OnInit {
  private readonly customerService = inject(CustomerService);
  private readonly locationService = inject(LocationService);
  private readonly fb = inject(FormBuilder);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  private lastLookupKey = '';

  protected readonly customers = signal<CustomerModel[]>([]);
  protected readonly loading = signal<boolean>(false);
  protected readonly dialogLoading = signal<boolean>(false);
  protected readonly error = signal<string | null>(null);
  protected readonly dialogVisible = signal<boolean>(false);
  protected readonly detailsVisible = signal<boolean>(false);
  protected readonly selectedCustomer = signal<CustomerModel | null>(null);
  protected readonly isEditMode = signal<boolean>(false);
  protected readonly submitting = signal<boolean>(false);

  // Search & View controls
  protected readonly searchQuery = signal<string>('');
  protected readonly viewMode = signal<ViewModeType>('grid');

  // Location Selector Signals
  protected readonly countryOptions = signal<string[]>([]);
  protected readonly stateOptions = signal<string[]>([]);
  protected readonly cityOptions = signal<string[]>([]);
  protected readonly isManualCity = signal<boolean>(false);
  protected readonly lastCityFilter = signal<string>('');

  // Form definition
  protected readonly customerForm = createEntityForm(this.fb);

  // Getter for POC controls
  get pocControls(): FormGroup[] {
    return (this.customerForm.get('pocs') as FormArray).controls as FormGroup[];
  }

  // KPI Metrics Computed
  protected readonly totalCount = computed(() => this.customers().length);

  protected readonly verifiedContactsCount = computed(() =>
    this.customers().filter((c) => Boolean(this.getPrimaryEmail(c) && this.getPrimaryPhone(c))).length,
  );

  protected readonly withAddressCount = computed(() =>
    this.customers().filter((c) => Boolean(this.getCleanAddr(c))).length,
  );

  protected readonly recentCount = computed(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return this.customers().filter((c) => {
      const timestamp = c.created_at || c.updated_at;
      if (!timestamp) return false;
      return new Date(timestamp).getTime() >= sevenDaysAgo;
    }).length;
  });

  // Filtered Customers by Search
  protected readonly filteredCustomers = computed(() => {
    let list = [...this.customers()];
    const query = this.searchQuery().trim().toLowerCase();

    if (query) {
      list = list.filter((customer) => {
        const parsed = extractNameAndNickname(customer.name);
        const name = (customer.name || '').toLowerCase();
        const nick = (customer.nickname || parsed.nickname).toLowerCase();
        const email = (customer.email || '').toLowerCase();
        const phone = (customer.contact_number || '').toLowerCase();
        const address = this.getCleanAddr(customer).toLowerCase();
        const pocs = this.getCustomerPocs(customer);
        const pocMatches = pocs.some(
          (p) =>
            p.name.toLowerCase().includes(query) ||
            p.email.toLowerCase().includes(query) ||
            p.contact_number.toLowerCase().includes(query) ||
            (p.designation || '').toLowerCase().includes(query),
        );

        return (
          name.includes(query) ||
          nick.includes(query) ||
          email.includes(query) ||
          phone.includes(query) ||
          address.includes(query) ||
          pocMatches
        );
      });
    }

    return list;
  });

  ngOnInit(): void {
    this.loadCustomers();
    this.locationService.getCountries().subscribe((c) => this.countryOptions.set(c));
    this.customerForm
      .get('city')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((cityVal) => {
        if (!this.isManualCity()) {
          this.onCityChanged(cityVal);
        }
      });
  }

  protected loadCustomers(): void {
    this.loading.set(true);
    this.error.set(null);
    this.customerService.getCustomers().subscribe({
      next: (data) => {
        this.customers.set(data || []);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        console.error('Failed to load customers', err);
        this.error.set('Failed to load customers. Please verify the network connection.');
        this.loading.set(false);
      },
    });
  }

  // POC FormArray Helpers
  protected createPocGroup(data?: Partial<PointOfContact>): FormGroup {
    return createPocFormGroup(this.fb, data);
  }

  protected addPoc(data?: Partial<PointOfContact>): void {
    const pocs = this.customerForm.get('pocs') as FormArray;
    pocs.push(this.createPocGroup(data));
  }

  protected removePoc(index: number): void {
    const pocs = this.customerForm.get('pocs') as FormArray;
    if (pocs.length > 1) {
      pocs.removeAt(index);
    } else {
      pocs.at(0).reset({ name: '', email: '', contact_number: '', designation: '' });
    }
  }

  // Filter & Search Handlers
  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  protected clearSearch(): void {
    this.searchQuery.set('');
  }

  protected setViewMode(mode: ViewModeType): void {
    this.viewMode.set(mode);
  }

  // Dialog Openers
  protected openAddDialog(): void {
    this.customerForm.reset(
      {
        name: '',
        nickname: '',
        street: '',
        area: '',
        city: '',
        state: '',
        pincode: '',
        country: '',
      },
      { emitEvent: false },
    );

    this.locationService.getCountries().subscribe((c) => this.countryOptions.set(c));
    this.stateOptions.set([]);
    this.cityOptions.set([]);
    this.isManualCity.set(false);
    this.lastCityFilter.set('');
    this.lastLookupKey = '';

    const pocs = this.customerForm.get('pocs') as FormArray;
    pocs.clear();
    pocs.push(this.createPocGroup({ designation: 'Primary Representative' }));

    this.customerForm.markAsPristine();
    this.customerForm.markAsUntouched();
    this.isEditMode.set(false);
    this.selectedCustomer.set(null);
    this.dialogVisible.set(true);
  }

  protected openEditDialog(customer: CustomerModel): void {
    this.dialogLoading.set(true);
    this.customerService.getCustomerById(customer.id).subscribe({
      next: (freshCustomer) => {
        this.selectedCustomer.set(freshCustomer);
        const parsedName = extractNameAndNickname(freshCustomer.name);
        const displayName = freshCustomer.nickname ? parsedName.name || freshCustomer.name : parsedName.name;
        const nickname = freshCustomer.nickname || parsedName.nickname;
        const parsedAddr = parseAddressString(freshCustomer.address);
        const pocList =
          freshCustomer.pocs && freshCustomer.pocs.length > 0
            ? freshCustomer.pocs
            : extractEntityPocs(
                freshCustomer.address,
                freshCustomer.email,
                freshCustomer.contact_number,
                freshCustomer.name,
              );

        const pocs = this.customerForm.get('pocs') as FormArray;
        pocs.clear();
        if (pocList.length > 0) {
          pocList.forEach((poc) => {
            const rawName = (poc.name || '').trim();
            const cleanEntity = displayName.trim();
            const isSynthetic =
              rawName.toLowerCase() === `${cleanEntity.toLowerCase()} contact` ||
              rawName.toLowerCase() === cleanEntity.toLowerCase();
            pocs.push(
              this.createPocGroup({
                ...poc,
                name: isSynthetic ? '' : poc.name,
              }),
            );
          });
        } else {
          pocs.push(
            this.createPocGroup({
              name: '',
              email: freshCustomer.email || '',
              contact_number: freshCustomer.contact_number || '',
              designation: 'Primary Representative',
            }),
          );
        }

        const countryVal = (freshCustomer.country || parsedAddr.country || '').trim();
        const stateVal = (freshCustomer.state || parsedAddr.state || '').trim();
        const cityVal = normalizeLocationName(freshCustomer.city || parsedAddr.city || '');

        this.stateOptions.set([]);
        this.cityOptions.set([]);
        this.lastLookupKey = '';

        this.locationService.getCountries().subscribe((c) => {
          const countries = [...c];
          if (countryVal && !countries.some((x) => x.toLowerCase() === countryVal.toLowerCase())) {
            countries.push(countryVal);
          }
          this.countryOptions.set(countries);
        });

        if (countryVal) {
          this.locationService.getStates(countryVal).subscribe((s) => {
            const states = [...s];
            if (stateVal && !states.some((x) => x.toLowerCase() === stateVal.toLowerCase())) {
              states.unshift(stateVal);
            }
            this.stateOptions.set(states);
          });
          this.locationService.getCities(countryVal, stateVal).subscribe((c) => {
            const cities = [...c];
            if (cityVal && !cities.some((x) => x.toLowerCase() === cityVal.toLowerCase())) {
              cities.unshift(cityVal);
            }
            this.cityOptions.set(cities);
          });
        }

        this.customerForm.patchValue(
          {
            name: displayName,
            nickname: nickname || '',
            street: freshCustomer.street || parsedAddr.street,
            area: freshCustomer.area || parsedAddr.area || '',
            city: cityVal,
            state: stateVal,
            pincode: freshCustomer.pincode || parsedAddr.pincode,
            country: countryVal,
          },
          { emitEvent: false },
        );
        this.customerForm.markAsPristine();
        this.customerForm.markAsUntouched();
        this.isEditMode.set(true);
        this.isManualCity.set(false);
        this.lastCityFilter.set('');
        this.dialogVisible.set(true);
        this.dialogLoading.set(false);
      },
      error: (err: unknown) => {
        console.error('Failed to load customer details for edit', err);
        this.dialogLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Load Failed',
          detail: extractApiErrorMessage(err, 'Failed to load customer details. Please try again.'),
        });
      },
    });
  }

  protected openDetailsDialog(customer: CustomerModel): void {
    this.dialogLoading.set(true);
    this.customerService.getCustomerById(customer.id).subscribe({
      next: (freshCustomer) => {
        this.selectedCustomer.set(freshCustomer);
        this.detailsVisible.set(true);
        this.dialogLoading.set(false);
      },
      error: (err: unknown) => {
        console.error('Failed to load customer details', err);
        this.dialogLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Load Failed',
          detail: extractApiErrorMessage(err, 'Failed to load customer details. Please try again.'),
        });
      },
    });
  }

  // Actions
  protected onSubmit(): void {
    if (this.submitting()) return;

    // Auto-commit filter text to City if user searched in dropdown without selecting
    const cityControl = this.customerForm.get('city');
    if (!cityControl?.value?.trim() && this.lastCityFilter()?.trim()) {
      cityControl?.setValue(this.lastCityFilter().trim());
    }

    const pocsVal: PointOfContact[] = (this.customerForm.get('pocs') as FormArray).value || [];
    const payload = buildEntityPayload(this.customerForm.value, pocsVal);

    if (this.customerForm.invalid || payload.pocs.length === 0) {
      this.customerForm.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: 'Incomplete Form',
        detail: 'Please complete all required fields highlighted in red.',
      });
      return;
    }

    this.submitting.set(true);

    if (this.isEditMode()) {
      const customerId = this.selectedCustomer()?.id;
      if (!customerId) {
        this.submitting.set(false);
        return;
      }
      this.customerService.updateCustomer(customerId, payload).subscribe({
        next: () => {
          this.submitting.set(false);
          this.dialogVisible.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Customer Updated',
            detail: `${this.getDisplayName(payload.name)} has been successfully updated.`,
          });
          this.loadCustomers();
        },
        error: (err: unknown) => {
          console.error('Failed to update customer', err);
          this.submitting.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Update Failed',
            detail: extractApiErrorMessage(err, 'Failed to update customer. Please try again.'),
          });
        },
      });
    } else {
      this.customerService.createCustomer(payload).subscribe({
        next: () => {
          this.submitting.set(false);
          this.dialogVisible.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Customer Added',
            detail: `${this.getDisplayName(payload.name)} has been added to your accounts.`,
          });
          this.loadCustomers();
        },
        error: (err: unknown) => {
          console.error('Failed to create customer', err);
          this.submitting.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Creation Failed',
            detail: extractApiErrorMessage(err, 'Failed to create customer. Please try again.'),
          });
        },
      });
    }
  }

  protected deleteCustomer(customer: CustomerModel): void {
    const name = this.getDisplayName(customer.name) || `Customer #${customer.id}`;
    if (!confirm(`Are you sure you want to remove customer "${name}"? This action cannot be undone.`)) {
      return;
    }
    this.customerService.deleteCustomer(customer.id).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Customer Removed',
          detail: `${name} has been successfully removed.`,
        });
        if (this.detailsVisible() && this.selectedCustomer()?.id === customer.id) {
          this.detailsVisible.set(false);
        }
        this.loadCustomers();
      },
      error: (err: unknown) => {
        console.error('Failed to delete customer', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Remove Failed',
          detail: 'Failed to remove customer. It may be linked to active projects.',
        });
      },
    });
  }

  // Display and format helpers
  protected getDisplayName(fullName: string | null | undefined): string {
    return extractNameAndNickname(fullName).name;
  }

  protected getNickname(fullName: string | null | undefined): string {
    return extractNameAndNickname(fullName).nickname;
  }

  protected getEntityNickname(customer: CustomerModel): string {
    return (customer.nickname || '').trim() || this.getNickname(customer.name);
  }

  protected getPrimaryEmail(customer: CustomerModel): string {
    return (customer.email || '').trim() || (this.getPrimaryPoc(customer)?.email || '').trim();
  }

  protected getPrimaryPhone(customer: CustomerModel): string {
    return (customer.contact_number || '').trim() || (this.getPrimaryPoc(customer)?.contact_number || '').trim();
  }

  protected getCleanAddr(rawAddrOrCustomer: CustomerModel | string | null | undefined): string {
    return getEntityFullAddress(rawAddrOrCustomer);
  }

  protected getCustomerPocs(customer: CustomerModel): PointOfContact[] {
    if (customer.pocs && customer.pocs.length > 0) {
      return customer.pocs;
    }
    return extractEntityPocs(
      customer.address,
      customer.email,
      customer.contact_number,
      customer.name,
    );
  }

  protected getPrimaryPoc(customer: CustomerModel): PointOfContact | null {
    const list = this.getCustomerPocs(customer);
    return list.length > 0 ? list[0] : null;
  }

  protected initials(name: string): string {
    const clean = this.getDisplayName(name);
    if (!clean) return 'CU';
    return clean
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('');
  }

  protected getPocPersonName(poc: PointOfContact, entityName?: string | null): string {
    const rawName = (poc.name || '').trim();
    const cleanEntity = this.getDisplayName(entityName).trim();
    const isSynthetic =
      !rawName ||
      rawName.toLowerCase() === 'primary contact' ||
      rawName.toLowerCase() === 'company contact' ||
      (cleanEntity && rawName.toLowerCase() === cleanEntity.toLowerCase()) ||
      (cleanEntity && rawName.toLowerCase() === `${cleanEntity.toLowerCase()} contact`);

    if (isSynthetic) {
      return poc.designation || 'Primary Representative';
    }
    return rawName;
  }

  protected getPocRole(poc: PointOfContact, index: number, entityName?: string | null): string {
    const rawName = (poc.name || '').trim();
    const cleanEntity = this.getDisplayName(entityName).trim();
    const isSynthetic =
      !rawName ||
      rawName.toLowerCase() === 'primary contact' ||
      rawName.toLowerCase() === 'company contact' ||
      (cleanEntity && rawName.toLowerCase() === cleanEntity.toLowerCase()) ||
      (cleanEntity && rawName.toLowerCase() === `${cleanEntity.toLowerCase()} contact`);

    if (isSynthetic) {
      return index === 0 ? 'Primary Contact' : 'Alternate Contact';
    }
    return poc.designation || (index === 0 ? 'Primary POC' : 'Alternate POC');
  }

  protected pocInitials(poc: PointOfContact, entityName?: string | null): string {
    const displayName = this.getPocPersonName(poc, entityName);
    if (!displayName) return 'P';
    const parts = displayName.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return displayName.slice(0, 2).toUpperCase();
  }

  protected parseAddress(addr: string | null | undefined): StructuredAddress {
    return parseAddressString(addr);
  }

  protected onCountryChange(countryVal: string | null | undefined): void {
    const cleanCountry = (countryVal || '').trim();
    this.stateOptions.set([]);
    this.cityOptions.set([]);
    this.lastCityFilter.set('');
    this.lastLookupKey = '';

    if (!cleanCountry) {
      this.customerForm.patchValue({ state: '', city: '' }, { emitEvent: false });
      return;
    }

    this.locationService.getStates(cleanCountry).subscribe((states) => {
      this.stateOptions.set(states);

      const currentState = (this.customerForm.get('state')?.value || '').trim();
      if (currentState) {
        const matched = findMatchingLocationOption(states, currentState);
        if (matched && matched !== currentState) {
          this.customerForm.patchValue({ state: matched }, { emitEvent: false });
        } else if (!matched) {
          this.customerForm.patchValue({ state: '', city: '' }, { emitEvent: false });
        }
      }

      const activeState = (this.customerForm.get('state')?.value || '').trim();
      this.locationService.getCities(cleanCountry, activeState).subscribe((cities) => {
        this.cityOptions.set(cities);
      });
    });
  }

  protected onStateChange(stateVal: string | null | undefined): void {
    const cleanState = (stateVal || '').trim();
    this.lastCityFilter.set('');
    this.lastLookupKey = '';

    if (!this.isManualCity()) {
      this.customerForm.patchValue({ city: '' }, { emitEvent: false });
    }

    if (!cleanState) {
      this.cityOptions.set([]);
      return;
    }

    const currentCountry = (this.customerForm.get('country')?.value || '').trim() || 'India';
    this.locationService.getCities(currentCountry, cleanState).subscribe((cities) => {
      this.cityOptions.set(cities);
    });
  }

  protected onCitySelect(cityVal: string | null | undefined): void {
    this.onCityChanged(cityVal);
  }

  protected onCityFilter(event: { filter?: string }): void {
    this.lastCityFilter.set(event?.filter || '');
  }

  protected toggleManualCity(forceManual?: boolean): void {
    const targetMode = forceManual !== undefined ? forceManual : !this.isManualCity();
    if (targetMode) {
      const currentVal = (this.customerForm.get('city')?.value || '').trim();
      const filterVal = this.lastCityFilter().trim();
      if (!currentVal && filterVal) {
        this.customerForm.patchValue({ city: filterVal }, { emitEvent: false });
      }
    } else {
      const currentVal = (this.customerForm.get('city')?.value || '').trim();
      if (currentVal) {
        const opts = this.cityOptions();
        if (!opts.some((c) => c.toLowerCase() === currentVal.toLowerCase())) {
          this.cityOptions.set([currentVal, ...opts]);
        }
      }
    }
    this.isManualCity.set(targetMode);
  }

  protected onCityChanged(cityInput: string | null | undefined): void {
    if (!cityInput || typeof cityInput !== 'string') return;
    const cleanCity = cityInput.trim();
    if (cleanCity.length < 2) return;

    const currentCountry = (this.customerForm.get('country')?.value || '').trim();
    const currentState = (this.customerForm.get('state')?.value || '').trim();

    // Skip lookup when both country and state are already selected (avoids 404 spam on custom cities)
    if (currentCountry && currentState) {
      return;
    }

    const lookupKey = `${cleanCity.toLowerCase()}|${currentCountry.toLowerCase()}|${currentState.toLowerCase()}`;
    if (lookupKey === this.lastLookupKey) {
      return;
    }
    this.lastLookupKey = lookupKey;

    this.locationService.lookupCity(cleanCity, currentCountry, currentState).subscribe((match) => {
      if (!match) return;

      const patchObj: Record<string, string> = {};
      if (!currentCountry && match.country) {
        patchObj['country'] = match.country;
      }
      if (!currentState && match.state) {
        patchObj['state'] = match.state;
      }

      if (Object.keys(patchObj).length > 0) {
        this.customerForm.patchValue(patchObj, { emitEvent: false });
      }

      const effectiveCountry = (this.customerForm.get('country')?.value || match.country || 'India').trim();
      const effectiveState = (this.customerForm.get('state')?.value || match.state || '').trim();

      if (effectiveCountry) {
        this.locationService.getStates(effectiveCountry).subscribe((states) => {
          const stateList = [...states];
          if (effectiveState && !stateList.includes(effectiveState)) {
            const matched = findMatchingLocationOption(stateList, effectiveState);
            if (matched) {
              this.customerForm.patchValue({ state: matched }, { emitEvent: false });
            } else {
              stateList.unshift(effectiveState);
            }
          }
          this.stateOptions.set(stateList);
        });

        this.locationService.getCities(effectiveCountry, effectiveState).subscribe((cities) => {
          this.cityOptions.set(cities);
        });
      }
    });
  }
}
