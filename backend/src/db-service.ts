/**
 * Database Service
 * Handles all database operations for Telegram Bot
 */

import { prisma } from './db.js';
import type { TelegramUser, TelegramSession, TelegramForm, Service } from '@prisma/client';

// ─── Telegram User Operations ───────────────────────────────────────────────────

export async function createOrGetTelegramUser(
  userId: number,
  chatId: number,
  userName: string | null
): Promise<TelegramUser> {
  return prisma.telegramUser.upsert({
    where: { userId },
    update: { userName: userName || undefined },
    create: { userId, chatId, userName },
  });
}

export async function getTelegramUser(userId: number): Promise<TelegramUser | null> {
  return prisma.telegramUser.findUnique({
    where: { userId },
  });
}

// ─── Telegram Session Operations ────────────────────────────────────────────────

export async function createTelegramSession(
  userId: number,
  state: string = 'main_menu'
): Promise<TelegramSession> {
  const user = await createOrGetTelegramUser(userId, 0, null);
  return prisma.telegramSession.create({
    data: {
      userId: user.id,
      state,
    },
  });
}

export async function getTelegramSession(userId: number): Promise<TelegramSession | null> {
  const user = await getTelegramUser(userId);
  if (!user) return null;

  return prisma.telegramSession.findFirst({
    where: { userId: user.id },
    orderBy: { updatedAt: 'desc' },
  });
}

export async function updateTelegramSession(
  userId: number,
  data: Partial<Omit<TelegramSession, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
): Promise<TelegramSession | null> {
  const user = await getTelegramUser(userId);
  if (!user) return null;

  const session = await getTelegramSession(userId);
  if (!session) return null;

  return prisma.telegramSession.update({
    where: { id: session.id },
    data,
  });
}

export async function clearTelegramSession(userId: number): Promise<void> {
  const user = await getTelegramUser(userId);
  if (!user) return;

  await prisma.telegramSession.deleteMany({
    where: { userId: user.id },
  });
}

// ─── Telegram Form/Order Operations ──────────────────────────────────────────────

export async function submitTelegramForm(
  userId: number,
  formData: {
    service: string;
    serviceDetails?: string | null;
    bikeBrand?: string | null;
    phone: string;
  }
): Promise<TelegramForm> {
  const user = await createOrGetTelegramUser(userId, 0, null);

  const form = await prisma.telegramForm.create({
    data: {
      userId: user.id,
      service: formData.service,
      serviceDetails: formData.serviceDetails || null,
      bikeBrand: formData.bikeBrand || null,
      phone: formData.phone,
      status: 'submitted',
    },
  });

  // Clear session after form submission
  await clearTelegramSession(userId);

  return form;
}

export async function getAllTelegramForms(): Promise<TelegramForm[]> {
  return prisma.telegramForm.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      user: true,
    },
  });
}

export async function getTelegramFormsByStatus(status: string): Promise<TelegramForm[]> {
  return prisma.telegramForm.findMany({
    where: { status },
    orderBy: { createdAt: 'desc' },
    include: {
      user: true,
    },
  });
}

export async function updateTelegramFormStatus(
  formId: string,
  status: string
): Promise<TelegramForm> {
  return prisma.telegramForm.update({
    where: { id: formId },
    data: { status },
  });
}

// ─── Service Operations (shared with Bot) ─────────────────────────────────────

export async function getAllServices(): Promise<Service[]> {
  return prisma.service.findMany({
    orderBy: { name: 'asc' },
  });
}

export async function getService(id: string): Promise<Service | null> {
  return prisma.service.findUnique({
    where: { id },
  });
}
