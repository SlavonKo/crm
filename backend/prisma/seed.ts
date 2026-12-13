import { PrismaClient } from '@prisma/client';
import CryptoJS from 'crypto-js';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Password hash (SHA256 of 'CRM_2026!')
  const passwordHash = CryptoJS.SHA256('CRM_2026!').toString();

  // ─────────────────────────────────────────────────────────────────────────
  // CRM Users
  // ─────────────────────────────────────────────────────────────────────────

  const adminUser = await prisma.crmUser.upsert({
    where: { email: 'kozyrewjacheslav@gmail.com' },
    update: {},
    create: {
      email: 'kozyrewjacheslav@gmail.com',
      displayName: 'Вячеслав К.',
      phoneNumber: '+380671234567',
      passwordHash: passwordHash,
      role: 'admin',
      avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=admin',
      totpConfigured: false,
      isActive: true,
      createdAt: new Date('2024-01-01'),
      lastLoginAt: null,
    },
  });

  const techUser = await prisma.crmUser.upsert({
    where: { email: 'tech@motoworkshop.ua' },
    update: {},
    create: {
      email: 'tech@motoworkshop.ua',
      displayName: 'Петро Технік',
      phoneNumber: '+380672345678',
      passwordHash: passwordHash,
      role: 'technician',
      avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=tech',
      totpConfigured: false,
      isActive: true,
      createdAt: new Date('2024-01-15'),
      lastLoginAt: null,
    },
  });

  console.log('✅ CRM Users created:', { 
    admin: adminUser.email, 
    tech: techUser.email 
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Clients
  // ─────────────────────────────────────────────────────────────────────────

  const client1 = await prisma.client.upsert({
    where: { id: 'client-001' },
    update: {},
    create: {
      id: 'client-001',
      firstName: 'Іван',
      lastName: 'Іваненко',
      phone: '+380501234567',
      email: 'ivan@example.com',
      address: 'м. Київ, вул. Хрещатик, 1',
      notes: 'VIP клієнт, частий клієнт',
      createdAt: new Date('2024-01-10'),
    },
  });

  const client2 = await prisma.client.upsert({
    where: { id: 'client-002' },
    update: {},
    create: {
      id: 'client-002',
      firstName: 'Мар\'яна',
      lastName: 'Петренко',
      phone: '+380502345678',
      email: 'mariana@example.com',
      address: 'м. Львів, вул. Вулиця 1 Травня, 42',
      notes: 'Звичайний клієнт',
      createdAt: new Date('2024-01-15'),
    },
  });

  const client3 = await prisma.client.upsert({
    where: { id: 'client-003' },
    update: {},
    create: {
      id: 'client-003',
      firstName: 'Сергій',
      lastName: 'Коваленко',
      phone: '+380503456789',
      email: 'sergiy@example.com',
      address: 'м. Одеса, вул. Ланжеронівська, 15',
      notes: 'Нестійко сплачує',
      createdAt: new Date('2024-02-01'),
    },
  });

  console.log('✅ Clients created:', { client1: client1.id, client2: client2.id, client3: client3.id });

  // ─────────────────────────────────────────────────────────────────────────
  // Motorcycles
  // ─────────────────────────────────────────────────────────────────────────

  const moto1 = await prisma.motorcycle.upsert({
    where: { vin: 'WBSCK9C51CE012345' },
    update: {},
    create: {
      id: 'moto-001',
      clientId: client1.id,
      vin: 'WBSCK9C51CE012345',
      make: 'BMW',
      model: 'R 1250 GS Adventure',
      year: 2021,
      type: 'adventure',
      color: 'Kalamata',
      currentMileage: 48000,
      licensePlate: 'AA1234BB',
      isArchived: false,
      createdAt: new Date('2024-01-10'),
    },
  });

  const moto2 = await prisma.motorcycle.upsert({
    where: { vin: 'JYARN23E4CA000001' },
    update: {},
    create: {
      id: 'moto-002',
      clientId: client1.id,
      vin: 'JYARN23E4CA000001',
      make: 'Yamaha',
      model: 'MT-07',
      year: 2020,
      type: 'naked',
      color: 'Black',
      currentMileage: 35000,
      licensePlate: 'AA5678BB',
      isArchived: false,
      createdAt: new Date('2024-01-12'),
    },
  });

  const moto3 = await prisma.motorcycle.upsert({
    where: { vin: 'VF7EH240XM0300000' },
    update: {},
    create: {
      id: 'moto-003',
      clientId: client2.id,
      vin: 'VF7EH240XM0300000',
      make: 'Honda',
      model: 'CB500F',
      year: 2019,
      type: 'sport',
      color: 'Red',
      currentMileage: 42000,
      licensePlate: 'CC9999DD',
      isArchived: false,
      createdAt: new Date('2024-02-01'),
    },
  });

  console.log('✅ Motorcycles created:', { moto1: moto1.id, moto2: moto2.id, moto3: moto3.id });

  // ─────────────────────────────────────────────────────────────────────────
  // Inventory Items
  // ─────────────────────────────────────────────────────────────────────────

  const item1 = await prisma.inventoryItem.upsert({
    where: { sku: 'OIL-CASTROL-10W40' },
    update: {},
    create: {
      id: 'inv-001',
      name: 'Castrol POWER1 10W-40',
      sku: 'OIL-CASTROL-10W40',
      category: 'Масла',
      brand: 'Castrol',
      quantity: 25,
      minThreshold: 5,
      unitPrice: 450,
      location: 'Полиця A-1',
      supplierName: 'ТОВ Касторл Україна',
      supplierContact: '+380441234567',
      lastRestockedAt: new Date('2024-12-01'),
      createdAt: new Date('2024-01-01'),
    },
  });

  const item2 = await prisma.inventoryItem.upsert({
    where: { sku: 'BRAKE-PAD-BREMBO' },
    update: {},
    create: {
      id: 'inv-002',
      name: 'Brembo Brake Pads Set',
      sku: 'BRAKE-PAD-BREMBO',
      category: 'Гальма',
      brand: 'Brembo',
      quantity: 8,
      minThreshold: 3,
      unitPrice: 2500,
      location: 'Полиця B-2',
      supplierName: 'Brembo Europe',
      supplierContact: '+39 035 211111',
      lastRestockedAt: new Date('2024-11-15'),
      createdAt: new Date('2024-01-05'),
    },
  });

  const item3 = await prisma.inventoryItem.upsert({
    where: { sku: 'FILTER-AIR-STANDARD' },
    update: {},
    create: {
      id: 'inv-003',
      name: 'Air Filter Standard',
      sku: 'FILTER-AIR-STANDARD',
      category: 'Фільтри',
      brand: 'Generic',
      quantity: 2,
      minThreshold: 5,
      unitPrice: 350,
      location: 'Полиця C-1',
      supplierName: 'Поставщик 1',
      supplierContact: '+380501111111',
      lastRestockedAt: new Date('2024-10-20'),
      createdAt: new Date('2024-01-08'),
    },
  });

  console.log('✅ Inventory Items created:', { item1: item1.id, item2: item2.id, item3: item3.id });

  // ─────────────────────────────────────────────────────────────────────────
  // Work Orders
  // ─────────────────────────────────────────────────────────────────────────

  const order1 = await prisma.workOrder.upsert({
    where: { id: 'order-001' },
    update: {},
    create: {
      id: 'order-001',
      clientId: client1.id,
      motorcycleId: moto1.id,
      status: 'completed',
      title: 'Заміна масла та фільтра',
      description: 'Планова заміна масла, повітряного та масляного фільтрів',
      subtotalParts: 450,
      subtotalLabor: 1000,
      taxRate: 0.2,
      totalCost: 1740,
      assignedTechnicianId: techUser.id,
      scheduledDate: new Date('2024-12-05'),
      startedAt: new Date('2024-12-05T09:00:00Z'),
      estimatedCompletionDate: new Date('2024-12-05T10:00:00Z'),
      completedAt: new Date('2024-12-05T10:30:00Z'),
      createdAt: new Date('2024-12-04'),
    },
  });

  // Add parts to order1
  await prisma.partUsed.upsert({
    where: { id: 'part-001-01' },
    update: {},
    create: {
      workOrderId: order1.id,
      inventoryItemId: item1.id,
      sku: item1.sku,
      name: item1.name,
      quantity: 1,
      unitPrice: 450,
      total: 450,
    },
  });

  // Add labor to order1
  await prisma.laborItem.upsert({
    where: { id: 'labor-001-01' },
    update: {},
    create: {
      workOrderId: order1.id,
      description: 'Заміна масла',
      technicianName: 'Петро Технік',
      hours: 1,
      ratePerHour: 1000,
      total: 1000,
    },
  });

  const order2 = await prisma.workOrder.upsert({
    where: { id: 'order-002' },
    update: {},
    create: {
      id: 'order-002',
      clientId: client2.id,
      motorcycleId: moto3.id,
      status: 'in_progress',
      title: 'Заміна гальмівних колодок',
      description: 'Передні гальмівні колодки з повним діагностуванням',
      subtotalParts: 2500,
      subtotalLabor: 2000,
      taxRate: 0.2,
      totalCost: 5400,
      assignedTechnicianId: techUser.id,
      scheduledDate: new Date('2024-12-10'),
      startedAt: new Date('2024-12-10T10:00:00Z'),
      estimatedCompletionDate: new Date('2024-12-10T12:00:00Z'),
      createdAt: new Date('2024-12-09'),
    },
  });

  // Add parts to order2
  await prisma.partUsed.upsert({
    where: { id: 'part-002-01' },
    update: {},
    create: {
      workOrderId: order2.id,
      inventoryItemId: item2.id,
      sku: item2.sku,
      name: item2.name,
      quantity: 1,
      unitPrice: 2500,
      total: 2500,
    },
  });

  // Add labor to order2
  await prisma.laborItem.upsert({
    where: { id: 'labor-002-01' },
    update: {},
    create: {
      workOrderId: order2.id,
      description: 'Заміна гальмівних колодок',
      technicianName: 'Петро Технік',
      hours: 2,
      ratePerHour: 1000,
      total: 2000,
    },
  });

  console.log('✅ Work Orders created:', { order1: order1.id, order2: order2.id });

  // ─────────────────────────────────────────────────────────────────────────
  // Calendar Events
  // ─────────────────────────────────────────────────────────────────────────

  const event1 = await prisma.calendarEvent.upsert({
    where: { id: 'event-001' },
    update: {},
    create: {
      orderId: order1.id,
      clientId: client1.id,
      motorcycleId: moto1.id,
      technicianId: techUser.id,
      title: 'Заміна масла для Іванова',
      start: new Date('2024-12-05T09:00:00Z'),
      end: new Date('2024-12-05T10:30:00Z'),
      color: '#4f46e5',
      notes: 'Планова заміна масла',
    },
  });

  const event2 = await prisma.calendarEvent.upsert({
    where: { id: 'event-002' },
    update: {},
    create: {
      orderId: order2.id,
      clientId: client2.id,
      motorcycleId: moto3.id,
      technicianId: techUser.id,
      title: 'Заміна гальм для Петренко',
      start: new Date('2024-12-10T10:00:00Z'),
      end: new Date('2024-12-10T12:00:00Z'),
      color: '#f59e0b',
      notes: 'Гальмівні колодки',
    },
  });

  console.log('✅ Calendar Events created:', { event1: event1.id, event2: event2.id });

  // ─────────────────────────────────────────────────────────────────────────
  // Service History
  // ─────────────────────────────────────────────────────────────────────────

  await prisma.serviceHistoryEntry.upsert({
    where: { id: 'history-001' },
    update: {},
    create: {
      motorcycleId: moto1.id,
      orderId: order1.id,
      date: new Date('2024-12-05'),
      mileageAtService: 48000,
      description: 'Заміна масла та фільтра',
    },
  });

  console.log('✅ Service History created');

  console.log('🌱 Database seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
