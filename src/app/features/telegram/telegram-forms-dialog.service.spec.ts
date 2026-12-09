import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { TelegramFormsDialogService } from './telegram-forms-dialog.service';
import { ClientsStore } from '../clients/clients.store';
import { TelegramForm } from './telegram.store';
import { Client } from '../../data/models/client.model';
import { Motorcycle } from '../../data/models/motorcycle.model';

describe('TelegramFormsDialogService', () => {
  let service: TelegramFormsDialogService;
  let routerSpy: jasmine.Spy;
  let clientsStoreMock: jasmine.SpyObj<ClientsStore>;

  const mockClients: Client[] = [
    {
      id: 'client-1',
      firstName: 'John',
      lastName: 'Doe',
      phone: '+380501234567',
      email: 'john@example.com',
      motorcycleIds: ['moto-1'],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'client-2',
      firstName: 'Jane',
      lastName: 'Smith',
      phone: '380502223333',
      motorcycleIds: ['moto-2', 'moto-3'],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const mockMotorcycles: Motorcycle[] = [
    {
      id: 'moto-1',
      clientId: 'client-1',
      make: 'Honda',
      model: 'CB650R',
      year: 2021,
      vin: 'JS1GN7CA1G2100001',
      type: 'Naked',
      currentMileage: 5000,
      licensePlate: 'АА1234ВВ',
      serviceHistory: [],
      isArchived: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'moto-2',
      clientId: 'client-2',
      make: 'Yamaha',
      model: 'MT-07',
      year: 2020,
      vin: 'JYARN23E9GA003471',
      type: 'Naked',
      currentMileage: 12000,
      licensePlate: 'BB5678CC',
      serviceHistory: [],
      isArchived: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'moto-3',
      clientId: 'client-2',
      make: 'Harley-Davidson',
      model: 'CVO Road Glide',
      year: 2022,
      vin: 'HD123456789ABCDEF0',
      type: 'Cruiser',
      currentMileage: 2000,
      licensePlate: 'CC9999DD',
      serviceHistory: [],
      isArchived: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  beforeEach(() => {
    clientsStoreMock = jasmine.createSpyObj('ClientsStore', [], {
      clients: jasmine.createSpy('clients').and.returnValue(mockClients),
      motorcycles: jasmine.createSpy('motorcycles').and.returnValue(mockMotorcycles),
    });

    TestBed.configureTestingModule({
      providers: [
        TelegramFormsDialogService,
        { provide: ClientsStore, useValue: clientsStoreMock },
      ],
    });

    service = TestBed.inject(TelegramFormsDialogService);
    routerSpy = spyOn(TestBed.inject(Router), 'navigate');
  });

  describe('findClientByPhone', () => {
    it('should find client with exact phone match', () => {
      const form: TelegramForm = {
        userId: 123,
        userName: 'TestUser',
        service: 'Oil change',
        serviceDetails: null,
        bikeBrand: 'Honda',
        phone: '+380501234567',
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      expect(routerSpy).toHaveBeenCalledWith(['/orders/create'], {
        queryParams: jasmine.objectContaining({
          clientId: 'client-1',
          clientMode: 'select',
        }),
      });
    });

    it('should find client with normalized phone (without formatting)', () => {
      const form: TelegramForm = {
        userId: 123,
        userName: 'TestUser',
        service: 'Oil change',
        serviceDetails: null,
        bikeBrand: 'Yamaha',
        phone: '+38 (050) 222-3333', // Different formatting
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      expect(routerSpy).toHaveBeenCalledWith(['/orders/create'], {
        queryParams: jasmine.objectContaining({
          clientId: 'client-2',
          clientMode: 'select',
        }),
      });
    });

    it('should set clientMode to manual if phone not found', () => {
      const form: TelegramForm = {
        userId: 123,
        userName: 'NewUser',
        service: 'Service',
        serviceDetails: null,
        bikeBrand: 'Kawasaki',
        phone: '+380991111111', // Non-existent phone
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      expect(routerSpy).toHaveBeenCalledWith(['/orders/create'], {
        queryParams: jasmine.objectContaining({
          clientMode: 'manual',
        }),
      });
    });
  });

  describe('findMotorcycleByBrand', () => {
    it('should find motorcycle with exact make match', () => {
      const form: TelegramForm = {
        userId: 123,
        userName: 'TestUser',
        service: 'Maintenance',
        serviceDetails: null,
        bikeBrand: 'Honda CB650R',
        phone: '+380501234567', // Client 1
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      expect(routerSpy).toHaveBeenCalledWith(['/orders/create'], {
        queryParams: jasmine.objectContaining({
          motorcycleId: 'moto-1',
          motoMode: 'select',
        }),
      });
    });

    it('should find motorcycle with fuzzy matching (Cyrillic)', () => {
      // Simulate Cyrillic input "хонда" which should match "Honda"
      const form: TelegramForm = {
        userId: 123,
        userName: 'TestUser',
        service: 'Service',
        serviceDetails: null,
        bikeBrand: 'хонда', // Ukrainian/Russian for Honda
        phone: '+380501234567',
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      expect(routerSpy).toHaveBeenCalledWith(['/orders/create'], {
        queryParams: jasmine.objectContaining({
          motorcycleId: 'moto-1',
          motoMode: 'select',
        }),
      });
    });

    it('should find Harley-Davidson with fuzzy matching', () => {
      const form: TelegramForm = {
        userId: 123,
        userName: 'TestUser',
        service: 'Service',
        serviceDetails: null,
        bikeBrand: 'harley', // Partial match should find Harley-Davidson
        phone: '380502223333', // Client 2 has Harley
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      expect(routerSpy).toHaveBeenCalledWith(['/orders/create'], {
        queryParams: jasmine.objectContaining({
          motorcycleId: 'moto-3',
          motoMode: 'select',
        }),
      });
    });

    it('should set motoMode to manual if motorcycle not found', () => {
      const form: TelegramForm = {
        userId: 123,
        userName: 'TestUser',
        service: 'Service',
        serviceDetails: null,
        bikeBrand: 'Kawasaki Ninja', // Not in client's fleet
        phone: '+380501234567',
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      expect(routerSpy).toHaveBeenCalledWith(['/orders/create'], {
        queryParams: jasmine.objectContaining({
          motoMode: 'manual',
          bikeBrand: 'Kawasaki Ninja',
        }),
      });
    });
  });

  describe('Service and description handling', () => {
    it('should populate title from service', () => {
      const form: TelegramForm = {
        userId: 123,
        userName: 'TestUser',
        service: 'Annual maintenance with parts replacement',
        serviceDetails: null,
        bikeBrand: 'Honda',
        phone: '+380501234567',
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      expect(routerSpy).toHaveBeenCalledWith(['/orders/create'], {
        queryParams: jasmine.objectContaining({
          title: 'Annual maintenance with parts replacement',
        }),
      });
    });

    it('should populate description from serviceDetails', () => {
      const form: TelegramForm = {
        userId: 123,
        userName: 'TestUser',
        service: 'Repair',
        serviceDetails: 'Engine is making strange noise, needs diagnosis',
        bikeBrand: 'Honda',
        phone: '+380501234567',
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      expect(routerSpy).toHaveBeenCalledWith(['/orders/create'], {
        queryParams: jasmine.objectContaining({
          description: 'Engine is making strange noise, needs diagnosis',
        }),
      });
    });

    it('should truncate title to 120 characters', () => {
      const longService = 'A'.repeat(150);
      const form: TelegramForm = {
        userId: 123,
        userName: 'TestUser',
        service: longService,
        serviceDetails: null,
        bikeBrand: 'Honda',
        phone: '+380501234567',
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      const call = routerSpy.calls.mostRecent();
      const title = call.args[1].queryParams.title as string;
      expect(title.length).toBeLessThanOrEqual(120);
    });
  });

  describe('Complete workflow', () => {
    it('should handle full flow: found client + found motorcycle + service data', () => {
      const form: TelegramForm = {
        userId: 123,
        userName: 'John Doe',
        service: 'Oil and filter change',
        serviceDetails: 'Regular maintenance appointment',
        bikeBrand: 'Honda CB650R',
        phone: '+380501234567',
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      const call = routerSpy.calls.mostRecent();
      const params = call.args[1].queryParams;

      expect(params).toEqual(jasmine.objectContaining({
        clientId: 'client-1',
        clientMode: 'select',
        motorcycleId: 'moto-1',
        motoMode: 'select',
        title: 'Oil and filter change',
        description: 'Regular maintenance appointment',
      }));
    });

    it('should handle fallback: not found client + not found motorcycle', () => {
      const form: TelegramForm = {
        userId: 999,
        userName: 'NewCustomer',
        service: 'Full inspection',
        serviceDetails: 'First time customer, needs complete diagnostic',
        bikeBrand: 'Custom Built Motorcycle',
        phone: '+380991234567', // Non-existent
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      const call = routerSpy.calls.mostRecent();
      const params = call.args[1].queryParams;

      expect(params).toEqual(jasmine.objectContaining({
        clientMode: 'manual',
        motoMode: 'manual',
        bikeBrand: 'Custom Built Motorcycle',
        title: 'Full inspection',
        description: 'First time customer, needs complete diagnostic',
      }));
    });

    it('should navigate to /orders/create after processing', () => {
      const form: TelegramForm = {
        userId: 123,
        userName: 'TestUser',
        service: 'Service',
        serviceDetails: null,
        bikeBrand: 'Honda',
        phone: '+380501234567',
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      expect(routerSpy).toHaveBeenCalledWith(
        ['/orders/create'],
        jasmine.any(Object)
      );
    });
  });

  describe('Cyrillic transliteration', () => {
    it('should transliterate Ukrainian/Russian text', () => {
      // Test with private method through processForm
      const form: TelegramForm = {
        userId: 123,
        userName: 'TestUser',
        service: 'Service',
        serviceDetails: null,
        bikeBrand: 'ямаха', // Ukrainian for Yamaha
        phone: '380502223333', // Client 2 has Yamaha
        submittedAt: new Date().toISOString(),
      };

      service.processForm(form);

      expect(routerSpy).toHaveBeenCalledWith(['/orders/create'], {
        queryParams: jasmine.objectContaining({
          motorcycleId: 'moto-2',
          motoMode: 'select',
        }),
      });
    });
  });
});
