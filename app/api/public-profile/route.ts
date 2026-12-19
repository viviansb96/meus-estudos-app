import { NextResponse } from 'next/server';
import { auth, clerkClient } from '@clerk/nextjs/server';
import connectDB from '@/lib/db';
import UserProfile from '@/models/UserProfile';
import Category from '@/models/Category';
import Content from '@/models/Content';
import StudySession from '@/models/StudySession';
import {
  isLocalMockEnabled,
  getMockUserSettings,
  updateMockUserSettings,
  getMockUserContentsAndSessions,
  getAllMockSessionsAndPeers,
} from '@/lib/localMockStore';

function computePublicMetrics(sessions: Array<{ durationInSeconds: number; createdAt: string | Date }>) {
  const now = new Date();
  const todayBrazilStr = now.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [yearStr, monthStr] = todayBrazilStr.split('-');
  const currentYear = Number(yearStr);
  const currentMonth = Number(monthStr) - 1;

  const anchorToday = new Date(`${todayBrazilStr}T12:00:00-03:00`);
  const dayOfWeek = anchorToday.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekDateStrings = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(anchorToday.getTime());
    d.setDate(anchorToday.getDate() + mondayOffset + i);
    weekDateStrings.add(d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }));
  }

  let dailySeconds = 0;
  let weeklySeconds = 0;
  let monthlySeconds = 0;
  const uniqueDates = new Set<string>();

  sessions.forEach((s) => {
    if (!s?.createdAt) return;
    const created = new Date(s.createdAt);
    if (Number.isNaN(created.getTime())) return;
    const dStr = created.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    uniqueDates.add(dStr);

    if (dStr === todayBrazilStr) {
      dailySeconds += s.durationInSeconds;
    }
    if (weekDateStrings.has(dStr)) {
      weeklySeconds += s.durationInSeconds;
    }

    const [sYear, sMonth] = dStr.split('-').map(Number);
    if (sYear === currentYear && sMonth - 1 === currentMonth) {
      monthlySeconds += s.durationInSeconds;
    }
  });

  let streak = 0;
  const checkDate = new Date(`${todayBrazilStr}T12:00:00-03:00`);
  const yesterdayDate = new Date(checkDate.getTime());
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayStr = yesterdayDate.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

  const hasToday = uniqueDates.has(todayBrazilStr);
  const hasYesterday = uniqueDates.has(yesterdayStr);

  if (hasToday || hasYesterday) {
    while (true) {
      const dStr = checkDate.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
      if (uniqueDates.has(dStr)) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else if (dStr === todayBrazilStr && !hasToday) {
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
  }

  const toHM = (secs: number) => ({
    hours: Math.floor(secs / 3600),
    minutes: Math.floor((secs % 3600) / 60),
  });

  return {
    streak,
    daily: toHM(dailySeconds),
    weekly: toHM(weeklySeconds),
    monthly: toHM(monthlySeconds),
  };
}

// GET: consulta as próprias configurações (isPublic, participateInRanking) OU os dados públicos de um usuário
export async function GET(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const url = new URL(request.url);
    const targetUserId = url.searchParams.get('userId');

    // Sem ?userId => retorna configurações de privacidade e participação no ranking do usuário logado
    if (!targetUserId) {
      if (isLocalMockEnabled()) {
        const settings = getMockUserSettings(userId);
        return NextResponse.json(settings, { status: 200 });
      }
      await connectDB();
      const setting = await UserProfile.findOne({ userId }).lean();
      return NextResponse.json(
        {
          isPublic: Boolean(setting?.isPublic),
          participateInRanking: Boolean(setting?.participateInRanking),
        },
        { status: 200 }
      );
    }

    // Com ?userId => retorna SOMENTE certificações CONCLUÍDAS não privadas + ofensiva + horas (diária/semanal/mensal)
    let displayName = 'Especialista da Liga';
    let imageUrl = '';

    if (isLocalMockEnabled()) {
      const { peers } = getAllMockSessionsAndPeers(userId);
      const mockPeer = peers.find((p) => p.id === targetUserId);
      if (mockPeer) {
        displayName = mockPeer.name;
        imageUrl = mockPeer.imageUrl;
      } else {
        try {
          const client = await clerkClient();
          const u = await client.users.getUser(targetUserId);
          displayName = [u.firstName, u.lastName].filter(Boolean).join(' ') || 'Você';
          imageUrl = u.imageUrl || '';
        } catch {
          displayName = targetUserId === userId ? 'Você' : 'Membro do Time';
        }
      }

      const data = getMockUserContentsAndSessions(userId, targetUserId);
      if (!data.isPublic && targetUserId !== userId) {
        return NextResponse.json(
          { error: 'Este usuário optou por manter o perfil de estudos privado.', isPublic: false },
          { status: 403 }
        );
      }

      const metrics = computePublicMetrics(data.sessions);
      return NextResponse.json(
        {
          profile: {
            userId: targetUserId,
            name: displayName,
            imageUrl,
            isPublic: data.isPublic,
            completedCertifications: data.completedCertifications,
            streak: metrics.streak,
            daily: metrics.daily,
            weekly: metrics.weekly,
            monthly: metrics.monthly,
          },
        },
        { status: 200 }
      );
    }

    // Modo Produção (MongoDB) — garante que o schema Category esteja registrado em cold-starts serverless antes do populate
    void Category;
    await connectDB();
    const setting = await UserProfile.findOne({ userId: targetUserId }).lean();
    const isPublic = Boolean(setting?.isPublic);

    if (!isPublic && targetUserId !== userId) {
      return NextResponse.json(
        { error: 'Este usuário optou por manter o perfil de estudos privado.', isPublic: false },
        { status: 403 }
      );
    }

    try {
      const client = await clerkClient();
      const u = await client.users.getUser(targetUserId);
      displayName = [u.firstName, u.lastName].filter(Boolean).join(' ') || 'Especialista da Liga';
      imageUrl = u.imageUrl || '';
    } catch {
      // fallback seguro
    }

    // WHITELIST ESTRITA NO BANCO: SOMENTE status 'Concluída' e isPrivateOnProfile !== true (apenas 'name' e 'categoryId')
    const rawContents = await Content.find(
      {
        userId: targetUserId,
        status: 'Concluída',
        isPrivateOnProfile: { $ne: true },
      },
      'name categoryId'
    )
      .populate('categoryId', 'name')
      .lean();

    const completedCertifications = rawContents.map((c) => {
      const catObj = c.categoryId as { name?: string } | undefined;
      return {
        name: String(c.name),
        categoryName: catObj?.name || 'Certificação',
      };
    });

    const rawSessions = await StudySession.find(
      { userId: targetUserId },
      'durationInSeconds createdAt'
    ).lean();

    const metrics = computePublicMetrics(
      rawSessions.map((s) => ({
        durationInSeconds: Number(s.durationInSeconds) || 0,
        createdAt: s.createdAt,
      }))
    );

    return NextResponse.json(
      {
        profile: {
          userId: targetUserId,
          name: displayName,
          imageUrl,
          isPublic,
          completedCertifications,
          streak: metrics.streak,
          daily: metrics.daily,
          weekly: metrics.weekly,
          monthly: metrics.monthly,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Erro no perfil público:', error);
    return NextResponse.json({ error: 'Erro interno ao carregar perfil público' }, { status: 500 });
  }
}

// PUT: atualiza isPublic e/ou participateInRanking do próprio usuário
export async function PUT(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const body = await request.json();
    const patch: { isPublic?: boolean; participateInRanking?: boolean } = {};

    if (body.isPublic !== undefined) {
      patch.isPublic = Boolean(body.isPublic);
    }
    if (body.participateInRanking !== undefined) {
      patch.participateInRanking = Boolean(body.participateInRanking);
    }

    if (isLocalMockEnabled()) {
      const saved = updateMockUserSettings(userId, patch);
      return NextResponse.json({ success: true, ...saved }, { status: 200 });
    }

    await connectDB();
    const updated = await UserProfile.findOneAndUpdate(
      { userId },
      { $set: patch },
      { upsert: true, new: true }
    ).lean();

    return NextResponse.json(
      {
        success: true,
        isPublic: Boolean(updated?.isPublic),
        participateInRanking: Boolean(updated?.participateInRanking),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Erro ao salvar configurações do perfil:', error);
    return NextResponse.json({ error: 'Erro interno ao atualizar configurações' }, { status: 500 });
  }
}
