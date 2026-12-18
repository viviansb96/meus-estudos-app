import { NextResponse } from 'next/server';
import { auth, clerkClient } from '@clerk/nextjs/server';
import connectDB from '@/lib/db';
import StudySession from '@/models/StudySession';
import UserProfile from '@/models/UserProfile';
import { isLocalMockEnabled, getAllMockSessionsAndPeers } from '@/lib/localMockStore';

function formatDayMonth(d: Date): string {
  const dateStr = d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [, month, day] = dateStr.split('-');
  return `${day}/${month}`;
}

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const useMock = isLocalMockEnabled();
    if (!useMock) {
      await connectDB();
    }

    const now = new Date();
    const dateInBrazil = now.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

    // 1. LIMITES DA SEMANA ATUAL (SEGUNDA 00:00:00 ATÉ DOMINGO 23:59:59 NO FUSO DO BRASIL GMT-3)
    const todayAnchor = new Date(`${dateInBrazil}T12:00:00-03:00`);
    const dayOfWeek = todayAnchor.getDay(); // 0 = Dom, 1 = Seg, ..., 6 = Sáb
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

    const mondayAnchor = new Date(todayAnchor.getTime());
    mondayAnchor.setDate(todayAnchor.getDate() + diffToMonday);
    const mondayStr = mondayAnchor.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

    const sundayAnchor = new Date(mondayAnchor.getTime());
    sundayAnchor.setDate(mondayAnchor.getDate() + 6);
    const sundayStr = sundayAnchor.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

    const startDate = new Date(`${mondayStr}T00:00:00-03:00`);
    const endDate = new Date(`${sundayStr}T23:59:59.999-03:00`);
    const label = `Semana de ${formatDayMonth(mondayAnchor)} a ${formatDayMonth(sundayAnchor)}`;

    const diffTime = endDate.getTime() - now.getTime();
    const daysLeft = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

    // 2. LIMITES DA SEMANA ANTERIOR (SEGUNDA A DOMINGO PASSADOS)
    const prevMondayAnchor = new Date(mondayAnchor.getTime());
    prevMondayAnchor.setDate(mondayAnchor.getDate() - 7);
    const prevMondayStr = prevMondayAnchor.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

    const prevSundayAnchor = new Date(mondayAnchor.getTime());
    prevSundayAnchor.setDate(mondayAnchor.getDate() - 1);
    const prevSundayStr = prevSundayAnchor.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

    const lastStartDate = new Date(`${prevMondayStr}T00:00:00-03:00`);
    const lastEndDate = new Date(`${prevSundayStr}T23:59:59.999-03:00`);
    const lastLabel = `Semana de ${formatDayMonth(prevMondayAnchor)} a ${formatDayMonth(prevSundayAnchor)}`;

    // 3. LIMITE DO DIA DE HOJE NO FUSO DO BRASIL (GMT-3)
    const startOfToday = new Date(`${dateInBrazil}T00:00:00-03:00`);

    // 4. BUSCA USUÁRIOS NO CLERK
    const client = await clerkClient();
    const clerkUsersResponse = await client.users.getUserList({ limit: 100 });
    const userMap = new Map<string, { name: string; image: string }>();

    clerkUsersResponse.data.forEach((u) => {
      const fullName = [u.firstName, u.lastName].filter(Boolean).join(' ');
      userMap.set(u.id, {
        name: fullName || (u.id === userId ? 'Você' : 'Especialista Anônimo'),
        image: u.imageUrl || '',
      });
    });

    // === MODO FICTÍCIO LOCAL ===
    if (useMock) {
      const { sessions: mockSessions, peers, profileSettings } = getAllMockSessionsAndPeers(userId);
      peers.forEach((p) => {
        userMap.set(p.id, { name: p.name, image: p.imageUrl });
      });

      const userDates = new Map<string, Set<string>>();
      const todaySecondsMap = new Map<string, number>();
      const weekSecondsMap = new Map<string, number>();
      const pastWeekSecondsMap = new Map<string, number>();

      mockSessions.forEach((s) => {
        const uId = s.userId;
        const created = new Date(s.createdAt);
        const dateStr = created.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
        if (!userDates.has(uId)) userDates.set(uId, new Set());
        userDates.get(uId)?.add(dateStr);

        if (created >= startOfToday) {
          todaySecondsMap.set(uId, (todaySecondsMap.get(uId) || 0) + s.durationInSeconds);
        }
        if (created >= startDate && created <= endDate) {
          weekSecondsMap.set(uId, (weekSecondsMap.get(uId) || 0) + s.durationInSeconds);
        }
        if (created >= lastStartDate && created <= lastEndDate) {
          pastWeekSecondsMap.set(uId, (pastWeekSecondsMap.get(uId) || 0) + s.durationInSeconds);
        }
      });

      const computeStreak = (dates?: Set<string>) => {
        if (!dates) return 0;
        let streak = 0;
        const checkDate = new Date(`${dateInBrazil}T12:00:00-03:00`);
        const todayStr = checkDate.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
        const yesterdayDate = new Date(checkDate.getTime());
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const yesterdayStr = yesterdayDate.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

        const hasToday = dates.has(todayStr);
        const hasYesterday = dates.has(yesterdayStr);

        if (hasToday || hasYesterday) {
          while (true) {
            const dStr = checkDate.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
            if (dates.has(dStr)) {
              streak++;
              checkDate.setDate(checkDate.getDate() - 1);
            } else if (dStr === todayStr && !hasToday) {
              checkDate.setDate(checkDate.getDate() - 1);
            } else {
              break;
            }
          }
        }
        return streak;
      };

      const participantIds = new Set<string>([
        userId,
        ...clerkUsersResponse.data.map((u) => u.id),
        ...peers.map((p) => p.id),
      ]);

      const leaderboard = Array.from(participantIds).map((id) => {
        const info = userMap.get(id) || { name: 'Membro do Time', image: '' };
        const totalSecs = weekSecondsMap.get(id) || 0;
        const todaySecs = todaySecondsMap.get(id) || 0;
        return {
          rank: 0,
          userId: id,
          isCurrentUser: id === userId,
          isPublic: Boolean(profileSettings[id]),
          name: info.name,
          imageUrl: info.image,
          hours: Number((totalSecs / 3600).toFixed(1)),
          hoursToday: Number((todaySecs / 3600).toFixed(1)),
          streak: computeStreak(userDates.get(id)),
        };
      });

      leaderboard.sort((a, b) => b.hours - a.hours);
      leaderboard.forEach((item, idx) => {
        item.rank = idx + 1;
      });

      const pastStandings = Array.from(pastWeekSecondsMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([id, secs], idx) => ({
          rank: idx + 1,
          userId: id,
          name: userMap.get(id)?.name || 'Membro do Time',
          hours: Number((secs / 3600).toFixed(1)),
        }));

      return NextResponse.json({
        currentUserId: userId,
        weekInfo: { label, daysLeft },
        leaderboard,
        lastWeekReport:
          pastStandings.length > 0
            ? { label: lastLabel, winner: pastStandings[0].name, standings: pastStandings }
            : null,
      });
    }

    // === MODO PRODUÇÃO REAL (MONGODB) ===
    const publicProfiles = await UserProfile.find({ isPublic: true }, 'userId isPublic').lean();
    const publicSet = new Set<string>(publicProfiles.map((p) => String(p.userId)));

    const allSessions = await StudySession.find({}, 'userId createdAt').lean();
    const userDates = new Map<string, Set<string>>();

    allSessions.forEach((session) => {
      const uId = session.userId.toString();
      const dateStr = new Date(session.createdAt).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
      if (!userDates.has(uId)) userDates.set(uId, new Set());
      userDates.get(uId)?.add(dateStr);
    });

    const userStreaks = new Map<string, number>();

    userDates.forEach((dates, uId) => {
      let streak = 0;
      const checkDate = new Date(`${dateInBrazil}T12:00:00-03:00`);
      const todayStr = checkDate.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

      const yesterdayDate = new Date(checkDate.getTime());
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterdayStr = yesterdayDate.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

      const hasToday = dates.has(todayStr);
      const hasYesterday = dates.has(yesterdayStr);

      if (hasToday || hasYesterday) {
        while (true) {
          const dStr = checkDate.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
          if (dates.has(dStr)) {
            streak++;
            checkDate.setDate(checkDate.getDate() - 1);
          } else if (dStr === todayStr && !hasToday) {
            checkDate.setDate(checkDate.getDate() - 1);
          } else {
            break;
          }
        }
      }
      userStreaks.set(uId, streak);
    });

    const todaySessionsAggregate = await StudySession.aggregate([
      { $match: { createdAt: { $gte: startOfToday } } },
      { $group: { _id: '$userId', totalSeconds: { $sum: '$durationInSeconds' } } },
    ]);

    const todayHoursMap = new Map<string, number>();
    todaySessionsAggregate.forEach((item) => {
      todayHoursMap.set(item._id, Number((item.totalSeconds / 3600).toFixed(1)));
    });

    const sessionsAggregate = await StudySession.aggregate([
      { $match: { createdAt: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: '$userId', totalSeconds: { $sum: '$durationInSeconds' } } },
      { $sort: { totalSeconds: -1 } },
    ]);

    const seenUserIds = new Set<string>();
    const leaderboard = sessionsAggregate.map((item, index) => {
      const idStr = String(item._id);
      seenUserIds.add(idStr);
      const userData = userMap.get(idStr) || { name: 'Membro do Time', image: '' };
      return {
        rank: index + 1,
        userId: idStr,
        isCurrentUser: idStr === userId,
        isPublic: publicSet.has(idStr),
        name: userData.name,
        imageUrl: userData.image,
        hours: Number((item.totalSeconds / 3600).toFixed(1)),
        hoursToday: todayHoursMap.get(idStr) || 0,
        streak: userStreaks.get(idStr) || 0,
      };
    });

    clerkUsersResponse.data.forEach((u) => {
      if (!seenUserIds.has(u.id)) {
        seenUserIds.add(u.id);
        const userData = userMap.get(u.id) || { name: 'Membro do Time', image: '' };
        leaderboard.push({
          rank: leaderboard.length + 1,
          userId: u.id,
          isCurrentUser: u.id === userId,
          isPublic: publicSet.has(u.id),
          name: userData.name,
          imageUrl: userData.image,
          hours: 0,
          hoursToday: todayHoursMap.get(u.id) || 0,
          streak: userStreaks.get(u.id) || 0,
        });
      }
    });

    leaderboard.sort((a, b) => b.hours - a.hours);
    leaderboard.forEach((item, index) => {
      item.rank = index + 1;
    });

    const pastSessionsAggregate = await StudySession.aggregate([
      { $match: { createdAt: { $gte: lastStartDate, $lte: lastEndDate } } },
      { $group: { _id: '$userId', totalSeconds: { $sum: '$durationInSeconds' } } },
      { $sort: { totalSeconds: -1 } },
    ]);

    const pastStandings = pastSessionsAggregate.map((item, index) => ({
      rank: index + 1,
      userId: String(item._id),
      name: userMap.get(item._id)?.name || 'Membro do Time',
      hours: Number((item.totalSeconds / 3600).toFixed(1)),
    }));

    return NextResponse.json({
      currentUserId: userId,
      weekInfo: { label, daysLeft },
      leaderboard,
      lastWeekReport:
        pastStandings.length > 0
          ? { label: lastLabel, winner: pastStandings[0].name, standings: pastStandings }
          : null,
    });
  } catch (error) {
    console.error('Erro no ranking:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
