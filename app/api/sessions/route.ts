import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import connectDB from '@/lib/db';
import Category from '@/models/Category';
import Content from '@/models/Content';
import StudySession from '@/models/StudySession';
import { GENERIC_STUDY_TASK_NAME } from '@/lib/categories';
import { isLocalMockEnabled, getMockSessions, createMockSession } from '@/lib/localMockStore';

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && (error.name === 'MongooseServerSelectionError' || error.message.includes('ECONNREFUSED') || error.message.includes('MONGODB_URI'))) {
    return 'Banco de dados indisponível. Verifique a variável MONGODB_URI no .env.local.';
  }
  return fallback;
}

// === 1. MÉTODO POST (SALVAR SESSÃO DO TIMER, REGISTRO MANUAL OU ESTUDO LIVRE SEM CERTIFICAÇÃO) ===
export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const { taskName, durationInSeconds, date, isGeneric } = body;

    const parsedSeconds = Math.round(Number(durationInSeconds));
    if (!Number.isFinite(parsedSeconds) || parsedSeconds <= 0) {
      return NextResponse.json({ error: 'A duração da sessão deve ser maior que zero.' }, { status: 400 });
    }

    const isUnselectedOrGeneric =
      Boolean(isGeneric) ||
      !taskName ||
      String(taskName).trim() === '' ||
      taskName === 'Selecione uma tarefa...' ||
      taskName === GENERIC_STUDY_TASK_NAME;

    const resolvedTaskName = isUnselectedOrGeneric
      ? String(taskName && taskName !== 'Selecione uma tarefa...' ? taskName : GENERIC_STUDY_TASK_NAME).trim()
      : String(taskName).trim();

    // Permite registrar tempo manual em uma data específica (ex: YYYY-MM-DD) sem erro de fuso horário
    const todayBrazil = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    let sessionDate = new Date();
    if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && date !== todayBrazil) {
      const parsedDate = new Date(`${date}T12:00:00-03:00`);
      if (!Number.isNaN(parsedDate.getTime())) {
        sessionDate = parsedDate;
      }
    }

    if (isLocalMockEnabled()) {
      const session = createMockSession(userId, resolvedTaskName, parsedSeconds, sessionDate, isUnselectedOrGeneric);
      return NextResponse.json({ success: true, session }, { status: 201 });
    }

    await connectDB();

    // ENTRADA GENÉRICA: salva a sessão para métricas/ofensiva/ranking SEM criar ou vincular uma certificação
    if (isUnselectedOrGeneric) {
      const genericSession = await StudySession.create({
        userId,
        contentId: null,
        taskLabel: resolvedTaskName,
        isGeneric: true,
        durationInSeconds: parsedSeconds,
        createdAt: sessionDate,
        updatedAt: sessionDate,
      });
      return NextResponse.json({ success: true, session: genericSession }, { status: 201 });
    }

    // Busca ou cria a categoria padrão caso o estudo vinculado seja novo
    let category = await Category.findOne({ name: 'Estudo Livre & Geral', userId });
    if (!category) {
      category = await Category.create({ name: 'Estudo Livre & Geral', userId });
    }

    let content = await Content.findOne({ name: resolvedTaskName, userId });
    if (!content) {
      content = await Content.create({
        name: resolvedTaskName,
        categoryId: category._id,
        userId,
        startDate: new Date(),
        status: 'Em Andamento',
      });
    }

    const session = await StudySession.create({
      userId,
      contentId: content._id,
      taskLabel: content.name,
      isGeneric: false,
      durationInSeconds: parsedSeconds,
      createdAt: sessionDate,
      updatedAt: sessionDate,
    });

    const hoursToAdd = parsedSeconds / 3600;
    await Content.findByIdAndUpdate(content._id, {
      $inc: { manualHours: hoursToAdd },
    });

    return NextResponse.json({ success: true, session }, { status: 201 });
  } catch (error) {
    console.error('Erro ao salvar sessão:', error);
    return NextResponse.json({ error: getErrorMessage(error, 'Erro interno no servidor') }, { status: 500 });
  }
}

// === 2. MÉTODO GET (CARREGAR NO DASHBOARD) ===
export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    if (isLocalMockEnabled()) {
      const sessions = getMockSessions(userId);
      return NextResponse.json({ sessions }, { status: 200 });
    }

    void Content;
    void Category;
    await connectDB();

    const sessions = await StudySession.find({ userId })
      .populate('contentId', 'name')
      .sort({ createdAt: -1 });

    return NextResponse.json({ sessions }, { status: 200 });
  } catch (error) {
    console.error('Erro ao buscar sessões:', error);
    return NextResponse.json({ error: getErrorMessage(error, 'Erro interno no servidor') }, { status: 500 });
  }
}
