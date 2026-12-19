import { NextResponse } from 'next/server';
import { auth, clerkClient } from '@clerk/nextjs/server';
import connectDB from '@/lib/db';
import StudySession from '@/models/StudySession';
import UserProfile from '@/models/UserProfile';
import { isLocalMockEnabled, getAllMockSessionsAndPeers } from '@/lib/localMockStore';

function formatDateBR(d: Date): string {
  const dateStr = d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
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
    const dayOfWeek = todayAnchor.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

    const mondayAnchor = new Date(todayAnchor.getTime());
    mondayAnchor.setDate(todayAnchor.getDate() + diffToMonday);
    const mondayStr = mondayAnchor.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

    const sundayAnchor = new Date(mondayAnchor.getTime());
    sundayAnchor.setDate(mondayAnchor.getDate() + 6);
    const sundayStr = sundayAnchor.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

    const startDate = new Date(`${mondayStr}T00:00:00-03:00`);
    const endDate = new Date(`${sundayStr}T23:59:59.999-03:00`);
    const label = `${formatDateBR(mondayAnchor)} a ${formatDateBR(sundayAnchor)}`;

    const diffTime = endDate.getTime() - now.getTime();
    const daysLeft = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

    // 2. LIMITES DA SEMANA ANTERIOR
    const prevMondayAnchor = new Date(mondayAnchor.getTime());
    prevMondayAnchor.setDate(mondayAnchor.getDate() - 7);
    const prevMondayStr = prevMondayAnchor.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

    const prevSundayAnchor = new Date(mondayAnchor.getTime());
    prevSundayAnchor.setDate(mondayAnchor.getDate() - 1);
    const prevSundayStr = prevSundayAnchor.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

    const lastStartDate = new Date(`${prevMondayStr}T00:00:00-03:00`);
    const lastEndDate = new Date(`${prevSundayStr}T23:59:59.999-03:00`);
    const lastLabel = `${formatDateBR(prevMondayAnchor)} a ${formatDateBR(prevSundayAnchor)}`;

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
      const { sessions: mockSessions, peers, userSettings } = getAllMockSessionsAndPeers(userId);
      peers.forEach((p) => {
        userMap.set(p.id, { name: p.name, image: p.imageUrl });
      });

      const mySettings = userSettings[userId] || { isPublic: false, participateInRanking: false };

      // Filtra ESTRITAMENTE quem aceitou participar do Ranking
      const participatingIds = new Set<string>(
        Object.entries(userSettings)
          .filter(([, s]) => Boolean(s?.participateInRanking))
          .map(([id]) => id)
      );

      const userDates = new Map<string, Set<string>>();
      const todaySecondsMap = new Map<string, number>();
      const weekSecondsMap = new Map<string, number>();
      const pastWeekSecondsMap = new Map<string, number>();

      mockSessions.forEach((s) => {
        const uId = s.userId;
        if (!participatingIds.has(uId)) return;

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

      const leaderboard = Array.from(participatingIds).map((id) => {
        const info = userMap.get(id) || { name: 'Membro do Time', image: '' };
        const totalSecs = weekSecondsMap.get(id) || 0;
        const todaySecs = todaySecondsMap.get(id) || 0;
        return {
          rank: 0,
          userId: id,
          isCurrentUser: id === userId,
          isPublic: Boolean(userSettings[id]?.isPublic),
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
        mySettings,
        weekInfo: { label, daysLeft },
        leaderboard,
        lastWeekReport:
          pastStandings.length > 0
            ? { label: lastLabel, winner: pastStandings[0].name, standings: pastStandings }
            : null,
      });
    }

    // === MODO PRODUÇÃO REAL (MONGODB) ===
    const allProfiles = await UserProfile.find({}, 'userId isPublic participateInRanking').lean();
    const publicSet = new Set<string>();
    const participatingIds = new Set<string>();
    let mySettings = { isPublic: false, participateInRanking: false };

    allProfiles.forEach((p) => {
      const uid = String(p.userId);
      if (p.isPublic) publicSet.add(uid);
      if (p.participateInRanking) participatingIds.add(uid);
      if (uid === userId) {
        mySettings = {
          isPublic: Boolean(p.isPublic),
          participateInRanking: Boolean(p.participateInRanking),
        };
      }
    });

    const participatingList = Array.from(participatingIds);

    if (participatingList.length === 0) {
      return NextResponse.json({
        currentUserId: userId,
        mySettings,
        weekInfo: { label, daysLeft },
        leaderboard: [],
        lastWeekReport: null,
      });
    }

    const allSessions = await StudySession.find(
      { userId: { $in: participatingList } },
      'userId createdAt'
    ).lean();
    const userDates = new Map<string, Set<string>>();

    allSessions.forEach((session) => {
      if (!session?.createdAt) return;
      const created = new Date(session.createdAt);
      if (Number.isNaN(created.getTime())) return;
      const uId = session.userId.toString();
      const dateStr = created.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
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
      { $match: { userId: { $in: participatingList }, createdAt: { $gte: startOfToday } } },
      { $group: { _id: '$userId', totalSeconds: { $sum: '$durationInSeconds' } } },
    ]);

    const todayHoursMap = new Map<string, number>();
    todaySessionsAggregate.forEach((item) => {
      todayHoursMap.set(String(item._id), Number((item.totalSeconds / 3600).toFixed(1)));
    });

    const sessionsAggregate = await StudySession.aggregate([
      { $match: { userId: { $in: participatingList }, createdAt: { $gte: startDate, $lte: endDate } } },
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

    // Inclui também participantes optantes que ainda estão com 0h nesta semana
    participatingList.forEach((uid) => {
      if (!seenUserIds.has(uid)) {
        seenUserIds.add(uid);
        const userData = userMap.get(uid) || { name: 'Membro do Time', image: '' };
        leaderboard.push({
          rank: leaderboard.length + 1,
          userId: uid,
          isCurrentUser: uid === userId,
          isPublic: publicSet.has(uid),
          name: userData.name,
          imageUrl: userData.image,
          hours: 0,
          hoursToday: todayHoursMap.get(uid) || 0,
          streak: userStreaks.get(uid) || 0,
        });
      }
    });

    leaderboard.sort((a, b) => b.hours - a.hours);
    leaderboard.forEach((item, index) => {
      item.rank = index + 1;
    });

    const pastSessionsAggregate = await StudySession.aggregate([
      { $match: { userId: { $in: participatingList }, createdAt: { $gte: lastStartDate, $lte: lastEndDate } } },
      { $group: { _id: '$userId', totalSeconds: { $sum: '$durationInSeconds' } } },
      { $sort: { totalSeconds: -1 } },
    ]);

    const pastStandings = pastSessionsAggregate.map((item, index) => ({
      rank: index + 1,
      userId: String(item._id),
      name: userMap.get(String(item._id))?.name || 'Membro do Time',
      hours: Number((item.totalSeconds / 3600).toFixed(1)),
    }));

    return NextResponse.json({
      currentUserId: userId,
      mySettings,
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
