import { NextResponse } from 'next/server';
import { auth, clerkClient } from '@clerk/nextjs/server';
import connectDB from '@/lib/db';
import Notification from '@/models/Notification';
import {
  isLocalMockEnabled,
  getMockUnreadNotifications,
  markMockNotificationsRead,
  createMockPoke,
} from '@/lib/localMockStore';

const FEATURE_ANNOUNCEMENT_TITLE = 'Novidades da Plataforma & Liga Semanal!';
const FEATURE_ANNOUNCEMENT_MESSAGE =
  'Agora você conta com Participação Opcional no Ranking Semanal, Perfil Público exibindo apenas certificações concluídas (com opção de privar individualmente), Estudo Livre, Lançamento Manual, Guia de Campos (i) e Cutucadas.';

// GET: lista notificações não lidas do usuário logado
export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    if (isLocalMockEnabled()) {
      const notifications = getMockUnreadNotifications(userId);
      return NextResponse.json({ notifications, unreadCount: notifications.length }, { status: 200 });
    }

    await connectDB();

    // Garante que a versão atual do comunicado de novidades apareça uma única vez (arquivando versões antigas)
    const existingFeatureNotif = await Notification.findOne({
      recipientId: userId,
      type: 'feature',
      title: FEATURE_ANNOUNCEMENT_TITLE,
    }).lean();

    if (!existingFeatureNotif) {
      await Notification.updateMany(
        { recipientId: userId, type: 'feature' },
        { $set: { read: true } }
      );
      await Notification.create({
        recipientId: userId,
        type: 'feature',
        title: FEATURE_ANNOUNCEMENT_TITLE,
        message: FEATURE_ANNOUNCEMENT_MESSAGE,
        read: false,
      });
    }

    const notifications = await Notification.find({ recipientId: userId, read: false })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return NextResponse.json({ notifications, unreadCount: notifications.length }, { status: 200 });
  } catch (error) {
    console.error('Erro ao buscar notificações:', error);
    return NextResponse.json({ error: 'Erro interno ao buscar notificações' }, { status: 500 });
  }
}

// POST: envia uma cutucada motivacional para um colega no Ranking
export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const body = await request.json();
    const { recipientId, pokeTone, message } = body;

    if (!recipientId || !message || !String(message).trim()) {
      return NextResponse.json({ error: 'Destinatário e mensagem são obrigatórios.' }, { status: 400 });
    }

    if (recipientId === userId) {
      return NextResponse.json({ error: 'Você não pode cutucar a si mesmo.' }, { status: 400 });
    }

    const client = await clerkClient();
    let senderName = 'Um colega da Liga';
    let senderImage = '';
    try {
      const sender = await client.users.getUser(userId);
      const fullName = [sender.firstName, sender.lastName].filter(Boolean).join(' ');
      if (fullName) senderName = fullName;
      senderImage = sender.imageUrl || '';
    } catch {
      // Mantém nome padrão caso falhe lookup
    }

    const tone: 'praise' | 'nudge' | 'fire' =
      pokeTone === 'nudge' || pokeTone === 'fire' ? pokeTone : 'praise';
    const cleanMessage = String(message).trim().slice(0, 180);

    if (isLocalMockEnabled()) {
      const created = createMockPoke({
        senderId: userId,
        senderName,
        senderImage,
        recipientId: String(recipientId),
        pokeTone: tone,
        message: cleanMessage,
      });
      return NextResponse.json({ success: true, notification: created }, { status: 201 });
    }

    await connectDB();

    const created = await Notification.create({
      recipientId: String(recipientId),
      senderId: userId,
      senderName,
      senderImage,
      type: 'poke',
      pokeTone: tone,
      title: `${senderName} cutucou você!`,
      message: cleanMessage,
      read: false,
    });

    return NextResponse.json({ success: true, notification: created }, { status: 201 });
  } catch (error) {
    console.error('Erro ao enviar cutucada:', error);
    return NextResponse.json({ error: 'Erro interno ao enviar cutucada' }, { status: 500 });
  }
}

// PATCH: marca uma notificação específica (ou todas) como lida para sumir da lista
export async function PATCH(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const body = await request.json();
    const { id } = body; // string | 'all'

    if (isLocalMockEnabled()) {
      const updatedCount = markMockNotificationsRead(userId, id || 'all');
      return NextResponse.json({ success: true, updatedCount }, { status: 200 });
    }

    await connectDB();

    if (!id || id === 'all') {
      await Notification.updateMany({ recipientId: userId, read: false }, { $set: { read: true } });
    } else {
      await Notification.findOneAndUpdate(
        { _id: id, recipientId: userId },
        { $set: { read: true } }
      );
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Erro ao marcar notificação como lida:', error);
    return NextResponse.json({ error: 'Erro interno ao atualizar notificação' }, { status: 500 });
  }
}
